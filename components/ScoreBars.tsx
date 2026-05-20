"use client";

import type { ScoreMetrics } from "@/lib/types";

interface Row {
  key: keyof ScoreMetrics;
  label: string;
  max: number;
}

const ROWS: Row[] = [
  { key: "hook", label: "Hook (first 12 words)", max: 25 },
  { key: "pacing", label: "Pacing (~2.8 wps)", max: 15 },
  { key: "length", label: "Length (25–50s)", max: 15 },
  { key: "pattern_interrupts", label: "Pattern interrupts", max: 10 },
  { key: "cta", label: "Comment-bait CTA", max: 10 },
  { key: "emotion", label: "Emotion words", max: 10 },
  { key: "novelty", label: "Novelty vs prior", max: 10 },
  { key: "concrete", label: "Concrete numbers", max: 5 },
];

function color(pct: number): string {
  if (pct >= 0.8) return "bg-accent";
  if (pct >= 0.5) return "bg-amber-400";
  if (pct >= 0.3) return "bg-orange-500";
  return "bg-rose-500";
}

export function ScoreBars({ metrics }: { metrics: ScoreMetrics }) {
  return (
    <div className="space-y-2">
      {ROWS.map((row) => {
        const value = Number(metrics[row.key] ?? 0);
        const pct = Math.max(0, Math.min(1, value / row.max));
        return (
          <div key={row.key}>
            <div className="flex justify-between text-xs text-ink-400">
              <span>{row.label}</span>
              <span className="tabular-nums text-ink-100">
                {value.toFixed(1)}
                <span className="text-ink-400"> / {row.max}</span>
              </span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-ink-800 overflow-hidden">
              <div
                className={`h-full transition-all ${color(pct)}`}
                style={{ width: `${pct * 100}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
