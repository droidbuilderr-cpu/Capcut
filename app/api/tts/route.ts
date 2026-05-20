import { NextRequest, NextResponse } from "next/server";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

export const runtime = "nodejs";
// edge-tts on a 30s script usually finishes in 2-5s; give margin for cold starts.
export const maxDuration = 30;

interface TtsRequest {
  text?: string;
  voice?: string;
}

interface WordTick {
  word: string;
  offsetMs: number;
  durationMs: number;
}

interface MetadataEntry {
  Metadata?: Array<{
    Type: string;
    Data: {
      Offset: number;
      Duration: number;
      text?: { Text: string };
    };
  }>;
}

const VOICE_FALLBACK = "en-US-GuyNeural";
// Simple guard so the public endpoint can't be turned into a free TTS proxy at scale.
const MAX_TEXT_CHARS = 1500;

async function synthesize(text: string, voice: string): Promise<{
  audio: Buffer;
  words: WordTick[];
  durationS: number;
}> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, {
    wordBoundaryEnabled: true,
  });

  const { audioStream, metadataStream } = tts.toStream(text);

  const audioChunks: Buffer[] = [];
  const words: WordTick[] = [];

  audioStream.on("data", (c: Buffer) => audioChunks.push(c));

  metadataStream?.on("data", (c: Buffer) => {
    try {
      const parsed = JSON.parse(c.toString()) as MetadataEntry;
      for (const entry of parsed.Metadata ?? []) {
        if (entry.Type !== "WordBoundary") continue;
        words.push({
          word: entry.Data.text?.Text ?? "",
          offsetMs: Math.round(entry.Data.Offset / 10_000),
          durationMs: Math.round(entry.Data.Duration / 10_000),
        });
      }
    } catch {
      /* ignore malformed metadata frames */
    }
  });

  // Wait for the audio stream to flush. msedge-tts emits "close" when done.
  await new Promise<void>((resolve, reject) => {
    audioStream.once("close", () => resolve());
    audioStream.once("error", (err) => reject(err));
  });

  tts.close();

  const audio = Buffer.concat(audioChunks);
  const last = words[words.length - 1];
  const durationS = last ? (last.offsetMs + last.durationMs) / 1000 : 0;
  return { audio, words, durationS };
}

export async function POST(req: NextRequest) {
  let body: TtsRequest;
  try {
    body = (await req.json()) as TtsRequest;
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const text = (body.text ?? "").trim();
  if (!text) {
    return NextResponse.json({ error: "field 'text' is required" }, { status: 400 });
  }
  if (text.length > MAX_TEXT_CHARS) {
    return NextResponse.json(
      { error: `text exceeds ${MAX_TEXT_CHARS} chars` },
      { status: 413 },
    );
  }

  const voice = body.voice && body.voice.trim() ? body.voice.trim() : VOICE_FALLBACK;

  try {
    const { audio, words, durationS } = await synthesize(text, voice);
    if (!audio.length) {
      return NextResponse.json({ error: "TTS returned no audio" }, { status: 502 });
    }
    return NextResponse.json({
      mime: "audio/mpeg",
      audioBase64: audio.toString("base64"),
      words,
      durationS,
      voice,
    });
  } catch (err) {
    console.error("[/api/tts] synthesize failed:", err);
    return NextResponse.json(
      { error: "TTS upstream failed", detail: String(err) },
      { status: 502 },
    );
  }
}
