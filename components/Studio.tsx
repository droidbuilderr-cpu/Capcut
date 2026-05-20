"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CopyButton } from "./CopyButton";
import { ScoreBars } from "./ScoreBars";
import { CaptionPreview, type WordTick } from "./CaptionPreview";
import type { Fact, ScoreMetrics } from "@/lib/types";
import { VOICE_POOL } from "@/lib/types";

interface Proposal {
  script: string;
  title: string;
  description: string;
  hashtags: string[];
  factId: string;
  patternIds: string[];
  voice: string;
  source: "llm" | "template";
  score: number;
  metrics: ScoreMetrics;
  llmMode: boolean;
}

interface TtsResult {
  mime: string;
  audioBase64: string;
  words: WordTick[];
  durationS: number;
  voice: string;
}

const HISTORY_KEY = "vs.history.v1";
const MAX_HISTORY = 12;

function base64ToBlobUrl(b64: string, mime: string): string {
  const bytes = atob(b64);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return URL.createObjectURL(new Blob([arr], { type: mime }));
}

function downloadBlob(content: BlobPart, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function Studio() {
  const [facts, setFacts] = useState<Fact[]>([]);
  const [factId, setFactId] = useState<string>("");
  const [voice, setVoice] = useState<string>(VOICE_POOL[0].id);
  const [handle, setHandle] = useState<string>("@HumanFactsDaily");

  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [tts, setTts] = useState<TtsResult | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<"idle" | "generating" | "synth">("idle");
  const [error, setError] = useState<string | null>(null);

  const [history, setHistory] = useState<Proposal[]>([]);

  // load facts + history once
  useEffect(() => {
    fetch("/api/facts")
      .then((r) => r.json())
      .then((d: { facts: Fact[] }) => setFacts(d.facts))
      .catch(() => setError("Failed to load facts"));

    try {
      const raw = sessionStorage.getItem(HISTORY_KEY);
      if (raw) setHistory(JSON.parse(raw) as Proposal[]);
    } catch {
      /* ignore */
    }
  }, []);

  // revoke old object URL when audioUrl changes
  const lastUrlRef = useRef<string | null>(null);
  useEffect(() => {
    if (lastUrlRef.current && lastUrlRef.current !== audioUrl) {
      URL.revokeObjectURL(lastUrlRef.current);
    }
    lastUrlRef.current = audioUrl;
  }, [audioUrl]);

  const priorScripts = useMemo(() => history.map((h) => h.script), [history]);

  const onGenerate = async () => {
    setBusy("generating");
    setError(null);
    setTts(null);
    setAudioUrl(null);
    try {
      const r = await fetch("/api/researcher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          factId: factId || undefined,
          voice,
          priorScripts,
        }),
      });
      if (!r.ok) throw new Error(`/api/researcher ${r.status}`);
      const next = (await r.json()) as Proposal;
      setProposal(next);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy("idle");
    }
  };

  const onSynth = async () => {
    if (!proposal) return;
    setBusy("synth");
    setError(null);
    try {
      const r = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: proposal.script, voice: proposal.voice }),
      });
      if (!r.ok) {
        const txt = await r.text().catch(() => "");
        throw new Error(`/api/tts ${r.status} ${txt.slice(0, 200)}`);
      }
      const data = (await r.json()) as TtsResult;
      const url = base64ToBlobUrl(data.audioBase64, data.mime);
      setTts(data);
      setAudioUrl(url);

      // re-score with the real duration
      try {
        const sr = await fetch("/api/score", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            script: proposal.script,
            durationSeconds: data.durationS,
            priorScripts,
          }),
        });
        if (sr.ok) {
          const { score, metrics } = (await sr.json()) as {
            score: number;
            metrics: ScoreMetrics;
          };
          setProposal({ ...proposal, score, metrics });
        }
      } catch {
        /* keep estimated metrics if rescore fails */
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy("idle");
    }
  };

  const onSave = () => {
    if (!proposal) return;
    const next = [proposal, ...history.filter((h) => h.script !== proposal.script)].slice(
      0,
      MAX_HISTORY,
    );
    setHistory(next);
    try {
      sessionStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      /* sessionStorage may be disabled */
    }
  };

  const buildMetadataJson = (p: Proposal) =>
    JSON.stringify(
      {
        title: p.title,
        description: p.description,
        hashtags: p.hashtags,
        tags: ["shorts", "humanbody", "humanfacts", "didyouknow", "facts", "biology"],
        category: "Education",
        voice: p.voice,
        durationS: tts?.durationS ?? null,
        score: p.score,
        metrics: p.metrics,
        handle,
        source: p.source,
      },
      null,
      2,
    );

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 lg:py-12">
      {/* HEADER */}
      <header className="mb-10 flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-accent">
            Viral Shorts Evolve
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-white lg:text-4xl">
            Studio
          </h1>
          <p className="mt-2 max-w-xl text-sm text-ink-400">
            ASI-Evolve&ndash;style autonomous loop for YouTube Shorts about human facts.
            Generate a script, hear it spoken with a free Edge TTS voice, copy the
            metadata, and post it.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              proposal?.llmMode
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-ink-700 bg-ink-800 text-ink-400"
            }`}
          >
            {proposal?.llmMode ? "LLM mode" : "Template mode"}
          </span>
          {proposal?.source === "llm" && (
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
              LLM-authored
            </span>
          )}
        </div>
      </header>

      {/* ERRORS */}
      {error && (
        <div className="mb-6 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* TOP GRID */}
      <div className="grid gap-6 lg:grid-cols-[320px,1fr]">
        {/* CONTROLS */}
        <section className="space-y-4 rounded-2xl border border-ink-700 bg-ink-900/60 p-5">
          <div>
            <label className="text-xs font-medium uppercase tracking-wider text-ink-400">
              Voice
            </label>
            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950 px-3 py-2 text-sm text-ink-50 focus:border-accent focus:outline-none"
            >
              {VOICE_POOL.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium uppercase tracking-wider text-ink-400">
              Fact (optional)
            </label>
            <select
              value={factId}
              onChange={(e) => setFactId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950 px-3 py-2 text-sm text-ink-50 focus:border-accent focus:outline-none"
            >
              <option value="">Random (Researcher chooses)</option>
              {facts.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium uppercase tracking-wider text-ink-400">
              Channel handle
            </label>
            <input
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-ink-700 bg-ink-950 px-3 py-2 text-sm text-ink-50 focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={onGenerate}
              disabled={busy !== "idle"}
              className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-black transition hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === "generating" ? "Generating…" : "Generate Short"}
            </button>
            <button
              type="button"
              onClick={onSynth}
              disabled={!proposal || busy !== "idle"}
              className="w-full rounded-lg border border-ink-700 bg-ink-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-ink-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy === "synth" ? "Synthesizing voice…" : "Synthesize voice"}
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={!proposal}
              className="w-full rounded-lg border border-ink-700 px-4 py-2 text-xs font-medium text-ink-100 transition hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Save to history
            </button>
          </div>
        </section>

        {/* RESULT */}
        <section className="rounded-2xl border border-ink-700 bg-ink-900/60 p-5">
          {!proposal ? (
            <EmptyState />
          ) : (
            <ResultCard
              proposal={proposal}
              tts={tts}
              audioUrl={audioUrl}
              handle={handle}
              metadataJson={buildMetadataJson(proposal)}
              onDownloadScript={() =>
                downloadBlob(proposal.script, "script.txt", "text/plain")
              }
              onDownloadAudio={() => {
                if (!tts) return;
                const bytes = atob(tts.audioBase64);
                const arr = new Uint8Array(bytes.length);
                for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
                downloadBlob(arr, "voice.mp3", "audio/mpeg");
              }}
              onDownloadMetadata={() =>
                downloadBlob(buildMetadataJson(proposal), "metadata.json", "application/json")
              }
            />
          )}
        </section>
      </div>

      {/* HISTORY */}
      {history.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-ink-400">
            History · {history.length} saved
          </h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {history.map((h, i) => (
              <li
                key={i}
                className="rounded-lg border border-ink-700 bg-ink-900/40 p-3 text-sm"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="line-clamp-1 font-semibold text-white">
                    {h.title}
                  </span>
                  <span className="rounded-md bg-ink-800 px-2 py-0.5 font-mono text-xs text-accent">
                    {h.score.toFixed(1)}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-ink-400">{h.script}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* FOOTER */}
      <footer className="mt-12 border-t border-ink-800 pt-6 text-xs text-ink-400">
        Renders MP4 in Pass 2 (FFmpeg.wasm + Vercel KV cognition store).{" "}
        <a
          className="text-accent hover:underline"
          href="https://github.com/GAIR-NLP/ASI-Evolve"
          target="_blank"
          rel="noreferrer"
        >
          ASI-Evolve
        </a>{" "}
        loop adapted to viral shorts.
      </footer>
    </main>
  );
}

function EmptyState() {
  return (
    <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-2 text-center">
      <p className="text-2xl font-bold text-white">Nothing generated yet</p>
      <p className="max-w-sm text-sm text-ink-400">
        Pick a voice and hit <span className="text-accent">Generate Short</span>. The
        Researcher will design a 25–50 second script, score its hook, pacing, novelty,
        and CTA, and hand it back here ready to listen and post.
      </p>
    </div>
  );
}

interface ResultProps {
  proposal: Proposal;
  tts: TtsResult | null;
  audioUrl: string | null;
  handle: string;
  metadataJson: string;
  onDownloadScript: () => void;
  onDownloadAudio: () => void;
  onDownloadMetadata: () => void;
}

function ResultCard({
  proposal,
  tts,
  audioUrl,
  handle,
  metadataJson,
  onDownloadScript,
  onDownloadAudio,
  onDownloadMetadata,
}: ResultProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,320px]">
      <div className="space-y-5">
        {/* Script + Score */}
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xs font-medium uppercase tracking-wider text-ink-400">
              Script
            </h2>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-xs text-ink-400">
                est. {proposal.metrics.duration_s.toFixed(1)}s · {proposal.metrics.wps.toFixed(2)} wps
              </span>
              <span className="rounded-md bg-ink-800 px-2 py-1 font-mono text-sm font-bold text-accent">
                {proposal.score.toFixed(1)}
              </span>
            </div>
          </div>
          <p className="mt-2 whitespace-pre-line rounded-lg border border-ink-800 bg-ink-950/70 p-4 text-base leading-relaxed text-ink-50">
            {proposal.script}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <CopyButton value={proposal.script} label="Copy script" />
            <button
              type="button"
              onClick={onDownloadScript}
              className="rounded-md border border-ink-700 bg-ink-800/60 px-2.5 py-1 text-xs font-medium text-ink-100 hover:bg-ink-700/60 hover:text-white transition"
            >
              Download .txt
            </button>
            {tts && (
              <button
                type="button"
                onClick={onDownloadAudio}
                className="rounded-md border border-ink-700 bg-ink-800/60 px-2.5 py-1 text-xs font-medium text-ink-100 hover:bg-ink-700/60 hover:text-white transition"
              >
                Download voice.mp3
              </button>
            )}
          </div>
        </div>

        {/* Score breakdown */}
        <div>
          <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-400">
            Score breakdown
          </h2>
          <ScoreBars metrics={proposal.metrics} />
        </div>

        {/* Metadata */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium uppercase tracking-wider text-ink-400">
                Title
              </h3>
              <CopyButton value={proposal.title} />
            </div>
            <p className="mt-1 rounded-md border border-ink-800 bg-ink-950/70 px-3 py-2 text-sm text-ink-50">
              {proposal.title}
            </p>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium uppercase tracking-wider text-ink-400">
                Hashtags
              </h3>
              <CopyButton value={proposal.hashtags.join(" ")} />
            </div>
            <p className="mt-1 rounded-md border border-ink-800 bg-ink-950/70 px-3 py-2 text-sm font-mono text-accent">
              {proposal.hashtags.join(" ")}
            </p>
          </div>
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium uppercase tracking-wider text-ink-400">
                Description
              </h3>
              <div className="flex gap-2">
                <CopyButton value={proposal.description} />
                <button
                  type="button"
                  onClick={onDownloadMetadata}
                  className="rounded-md border border-ink-700 bg-ink-800/60 px-2.5 py-1 text-xs font-medium text-ink-100 hover:bg-ink-700/60 hover:text-white transition"
                >
                  Download metadata.json
                </button>
              </div>
            </div>
            <p className="mt-1 whitespace-pre-line rounded-md border border-ink-800 bg-ink-950/70 px-3 py-2 text-sm text-ink-100">
              {proposal.description}
            </p>
          </div>
        </div>

        {/* metadata.json preview (collapsed) */}
        <details className="rounded-md border border-ink-800 bg-ink-950/70 p-3 text-xs">
          <summary className="cursor-pointer text-ink-400">
            metadata.json (paste into uploader / use with YouTube Data API)
          </summary>
          <pre className="mt-2 overflow-auto whitespace-pre-wrap text-[11px] text-ink-100">
            {metadataJson}
          </pre>
        </details>
      </div>

      {/* PREVIEW PANEL */}
      <aside>
        <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-400">
          9:16 preview
        </h2>
        <CaptionPreview
          audioUrl={audioUrl}
          words={tts?.words ?? []}
          handle={handle}
        />
        {!tts && (
          <p className="mt-3 text-center text-xs text-ink-400">
            Click <span className="text-accent">Synthesize voice</span> to enable playback.
          </p>
        )}
      </aside>
    </div>
  );
}
