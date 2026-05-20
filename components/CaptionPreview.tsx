"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export interface WordTick {
  word: string;
  offsetMs: number;
  durationMs: number;
}

interface Phrase {
  text: string;
  startMs: number;
  endMs: number;
}

function groupPhrases(words: WordTick[], maxWords = 3): Phrase[] {
  const out: Phrase[] = [];
  for (let i = 0; i < words.length; i += maxWords) {
    const chunk = words.slice(i, i + maxWords);
    if (!chunk.length) break;
    const text = chunk.map((w) => w.word).join(" ").replace(/\s+/g, " ").trim();
    out.push({
      text,
      startMs: chunk[0].offsetMs,
      endMs: chunk[chunk.length - 1].offsetMs + chunk[chunk.length - 1].durationMs,
    });
  }
  return out;
}

interface Props {
  audioUrl: string | null;
  words: WordTick[];
  handle?: string;
}

/**
 * 9:16 preview of the kinetic-caption format. The user can press play and
 * see/hear what a final Short would feel like before committing to a render.
 */
export function CaptionPreview({ audioUrl, words, handle = "@HumanFactsDaily" }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [tMs, setTMs] = useState(0);
  const [playing, setPlaying] = useState(false);

  const phrases = useMemo(() => groupPhrases(words, 3), [words]);
  const total = phrases.length
    ? phrases[phrases.length - 1].endMs
    : 1;

  // animation loop: poll audio currentTime while playing
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const a = audioRef.current;
      if (a) setTMs(a.currentTime * 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const currentPhrase =
    phrases.find((p) => tMs >= p.startMs && tMs <= p.endMs) ?? phrases[0];

  const progress = Math.max(0, Math.min(1, tMs / total));

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="relative aspect-[9/16] w-full max-w-[280px] overflow-hidden rounded-2xl border border-ink-700 shadow-2xl"
        style={{
          background:
            "linear-gradient(180deg, #0b0b16 0%, #1d0a2e 50%, #2a0d3a 100%)",
        }}
      >
        <div className="absolute inset-0 flex items-center justify-center px-6 text-center">
          {currentPhrase ? (
            <span
              key={currentPhrase.text + currentPhrase.startMs}
              className="kinetic-caption text-3xl font-black uppercase leading-tight text-accent animate-[fadeIn_0.18s_ease-out]"
            >
              {currentPhrase.text}
            </span>
          ) : (
            <span className="text-ink-400 text-sm">Press play to preview</span>
          )}
        </div>

        {/* handle */}
        <div className="absolute bottom-7 left-0 right-0 text-center text-xs font-semibold tracking-wide text-white/90">
          {handle}
        </div>

        {/* progress bar */}
        <div className="absolute bottom-3 left-6 right-6 h-1 rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>

      {audioUrl ? (
        <audio
          ref={audioRef}
          src={audioUrl}
          controls
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          className="w-full max-w-[280px]"
        />
      ) : (
        <div className="text-xs text-ink-400">Generate audio to enable playback</div>
      )}
      <style>{`@keyframes fadeIn { from { opacity:0; transform: translateY(8px) scale(0.96);} to { opacity:1; transform:none; } }`}</style>
    </div>
  );
}
