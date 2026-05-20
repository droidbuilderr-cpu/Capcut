// Port of viral_shorts/scoring/virality.py — heuristic virality scorer.
// Kept identical so a script that scores 79.4 in the CLI scores 79.4 in the web studio.

import type { ScoreMetrics } from "./types";

const EMOTION_WORDS = new Set([
  "insane", "wild", "shocking", "unbelievable", "weird", "strange",
  "incredible", "mind-blowing", "blew", "stunning", "bizarre", "creepy",
  "horrifying", "amazing", "fascinating", "obsessed", "secret", "hidden",
  "mysterious", "terrifying", "gross", "disgusting", "beautiful", "wow",
  "ridiculous", "absurd", "impossible", "freaky", "spectacular",
]);

const HOOK_STARTERS = new Set([
  "did", "you", "your", "here's", "heres", "this", "what", "why",
  "imagine", "watch", "listen", "ever", "look",
]);

const BLAND = new Set(["hey", "today", "guys", "everyone"]);

const NUM_RE = /\b\d[\d,.]*\b/g;
const NUM_FULL_RE = /^\d[\d,.]*$/;

function tokens(text: string): string[] {
  return Array.from(text.toLowerCase().matchAll(/[a-z']+|\d[\d,.]*/g)).map((m) => m[0]);
}

function ngrams(toks: string[], n: number): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + n <= toks.length; i++) {
    out.add(toks.slice(i, i + n).join(" "));
  }
  return out;
}

export function scoreScript(
  script: string,
  durationSeconds: number,
  priorScripts: string[] = [],
): ScoreMetrics {
  const s = script.trim();
  const toks = tokens(s);
  const nWords = toks.length;

  // ---- hook (0-25)
  const first12 = toks.slice(0, 12);
  let hook = 0;
  if (first12.length && HOOK_STARTERS.has(first12[0])) hook += 8;
  if (first12.some((t) => NUM_FULL_RE.test(t))) hook += 8;
  if (first12.some((t) => ["but", "however", "actually", "no", "not"].includes(t))) hook += 4;
  if (first12.length && BLAND.has(first12[0])) hook -= 5;
  hook = Math.max(0, Math.min(25, hook + 5)); // +5 baseline

  // ---- pacing (0-15)
  const wps = nWords / Math.max(0.5, durationSeconds);
  const pacing = 15 * Math.max(0, 1 - Math.abs(wps - 2.8) / 1.5);

  // ---- length (0-15)
  let length: number;
  if (durationSeconds >= 25 && durationSeconds <= 50) length = 15;
  else if (durationSeconds >= 18 && durationSeconds < 25) length = 9;
  else if (durationSeconds > 50 && durationSeconds <= 58) length = 9;
  else length = 3;

  // ---- pattern interrupts (0-10)
  const lower = s.toLowerCase();
  let interrupts = 0;
  for (const p of ["but here", "and that's", "wait", "now ", "imagine", "but "]) {
    let idx = lower.indexOf(p);
    while (idx !== -1) {
      interrupts += 1;
      idx = lower.indexOf(p, idx + p.length);
    }
  }
  interrupts += Math.floor((s.match(NUM_RE)?.length ?? 0) / 2);
  const pattern_interrupts = Math.min(10, interrupts * 2.5);

  // ---- CTA (0-10)
  let cta = 0;
  if (/[?]\s*$/.test(s)) cta += 6;
  if (["comment", "follow", "tell me", "what do you think", "shocked"].some((k) => lower.includes(k))) {
    cta += 5;
  }
  cta = Math.min(10, cta);

  // ---- emotion (0-10)
  const em = toks.filter((t) => EMOTION_WORDS.has(t)).length;
  const emotion = Math.min(10, em * 2.5);

  // ---- novelty (0-10) using 4-gram overlap with prior scripts
  let novelty = 10;
  const cur4 = ngrams(toks, 4);
  if (priorScripts.length && cur4.size) {
    let maxOverlap = 0;
    for (const prior of priorScripts) {
      const ptoks = tokens(prior);
      const p4 = ngrams(ptoks, 4);
      if (!p4.size) continue;
      let inter = 0;
      for (const g of cur4) if (p4.has(g)) inter++;
      const overlap = inter / Math.max(1, cur4.size);
      if (overlap > maxOverlap) maxOverlap = overlap;
    }
    novelty = Math.max(0, 10 * (1 - maxOverlap));
  }

  // ---- concreteness (0-5)
  let concrete = 0;
  const nums = s.match(NUM_RE) ?? [];
  if (nums.length) concrete += Math.min(3, nums.length);
  const units = ["ms", "kg", "lb", "%", "trillion", "billion", "million", "seconds", "minutes"];
  if (units.some((u) => lower.includes(u))) concrete += 2;
  concrete = Math.min(5, concrete);

  const total = hook + pacing + length + pattern_interrupts + cta + emotion + novelty + concrete;

  const round2 = (n: number) => Math.round(n * 100) / 100;

  return {
    hook: round2(hook),
    pacing: round2(pacing),
    wps: round2(wps),
    length: round2(length),
    duration_s: round2(durationSeconds),
    pattern_interrupts: round2(pattern_interrupts),
    cta: round2(cta),
    emotion: round2(emotion),
    novelty: round2(novelty),
    concrete: round2(concrete),
    total: round2(total),
  };
}

/** Estimate spoken duration when we don't yet have TTS — used as a preview score. */
export function estimateDurationSeconds(text: string, wps = 2.8): number {
  const wc = (text.trim().match(/\S+/g) ?? []).length;
  return wc / wps;
}
