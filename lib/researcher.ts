// Port of viral_shorts/pipeline/researcher.py — DESIGN step.
// Two modes: LLM (if VS_LLM_API_KEY is set) or zero-API template.

import { HUMAN_FACTS, VIRAL_PATTERNS, factById } from "./seeds";
import type { Fact, Pattern, Proposal } from "./types";
import { VOICE_POOL } from "./types";
import { chat, llmAvailable } from "./llm";

const HOOK_TEMPLATES = [
  "Did you know {teaser}?",
  "Here's something nobody tells you: {teaser}.",
  "{teaser}. And it gets weirder.",
  "Your body just did something insane: {teaser}.",
  "This will sound fake, but {teaser}.",
  "{teaser} — and that's only the beginning.",
];

const AMPLIFIERS = [
  "But here's the wild part:",
  "And that's not even the strange bit.",
  "It gets weirder.",
  "Now think about what that means:",
  "Here's where it breaks your brain:",
];

const CTA_TEMPLATES = [
  "Did you know that? Tell me below.",
  "Which fact about your body shocked you most?",
  "Follow for one weird fact about you, every day.",
  "Comment 'mind blown' if this is new to you.",
  "What other body fact should I cover next?",
];

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function capitalize(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
}

function pickFact(excludeIds: string[] = []): Fact {
  const exclude = new Set(excludeIds);
  const pool = HUMAN_FACTS.filter((f) => !exclude.has(f.id));
  return pick(pool.length ? pool : HUMAN_FACTS);
}

function patternsForFact(fact: Fact, count = 5): Pattern[] {
  const wantedTags = new Set(["hook", "structure", "cta", "pacing", ...fact.tags]);
  const scored = VIRAL_PATTERNS.map((p) => {
    const overlap = p.tags.filter((t) => wantedTags.has(t)).length;
    return { p, overlap: overlap + Math.random() * 0.1 };
  });
  scored.sort((a, b) => b.overlap - a.overlap);
  return scored.slice(0, count).map((x) => x.p);
}

function templateProposal(fact: Fact, patterns: Pattern[]): Proposal {
  const teaserBase = fact.title.toLowerCase().replace(/[.]+$/g, "");
  const teaser = capitalize(teaserBase);

  const hook = pick(HOOK_TEMPLATES).replace("{teaser}", teaser);
  const amp = pick(AMPLIFIERS);
  const detailSentences = fact.content.split(/(?<=[.!?])\s+/);
  const detail = detailSentences.slice(0, 2).join(" ");
  const cta = pick(CTA_TEMPLATES);

  const script = `${hook} ${amp} ${detail} ${cta}`;

  const titleCore = fact.title;
  const title = titleCore.length > 56 ? titleCore.slice(0, 55) + "…" : titleCore;

  const description =
    `${fact.title}. ${fact.content}\n\n` +
    `Follow for one wild fact about the human body every day.\n\n` +
    `#shorts #humanbody #facts #didyouknow`;

  const baseTags = ["#shorts", "#humanbody", "#facts", "#didyouknow"];
  const extra = fact.tags.includes("brain")
    ? ["#brain"]
    : fact.tags.includes("biology")
    ? ["#biology"]
    : [];

  return {
    script,
    title,
    description,
    hashtags: [...baseTags, ...extra],
    factId: fact.id,
    patternIds: patterns.map((p) => p.id),
    voice: pick(VOICE_POOL).id,
    source: "template",
  };
}

const SYSTEM_PROMPT = [
  "You are the Researcher in an autonomous evolutionary system that writes",
  "viral 25-50 second YouTube Shorts about fascinating facts of the human body and mind.",
  "Every script must:",
  "- Start with a hook in the first 8-12 words (ideally a number or a contradiction).",
  "- Use one tight fact per Short, with one amplifying detail.",
  "- End on a low-stakes question to bait comments.",
  "- Read aloud in 25-50 seconds at ~2.8 words per second.",
  "- Use concrete, sensory language.",
  'Output strictly as JSON with keys: script, title, description, hashtags (list).',
].join("\n");

function buildUserPrompt(fact: Fact, patterns: Pattern[], priorScripts: string[]): string {
  const patBlock = patterns.map((p) => `- ${p.title}: ${p.content}`).join("\n");
  const parentBlock =
    priorScripts.length === 0
      ? "  (no prior trials yet)"
      : priorScripts
          .slice(0, 3)
          .map((s, i) => `  [#${i + 1}] :: ${s.slice(0, 120)}...`)
          .join("\n");
  return [
    `FACT TO USE (anchor the Short on this):`,
    `  Title: ${fact.title}`,
    `  Detail: ${fact.content}`,
    "",
    `PATTERNS TO APPLY:`,
    patBlock,
    "",
    `PRIOR TRIALS (do NOT copy phrasing; vary):`,
    parentBlock,
    "",
    `Now write the next Short. Respond ONLY with JSON: ` +
      `{"script":"...","title":"...","description":"...","hashtags":["#shorts","#..."]}`,
  ].join("\n");
}

function parseJsonSafely(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  const stripped = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  const m = stripped.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]);
  } catch {
    return null;
  }
}

export interface ProposeOptions {
  factId?: string;          // pin a specific fact
  excludeFactIds?: string[]; // bias away from these
  voice?: string;
  priorScripts?: string[];   // for novelty + LLM context
}

export async function propose(opts: ProposeOptions = {}): Promise<Proposal> {
  const fact = opts.factId
    ? factById(opts.factId) ?? pickFact(opts.excludeFactIds ?? [])
    : pickFact(opts.excludeFactIds ?? []);

  const patterns = patternsForFact(fact, 5);

  if (llmAvailable()) {
    const raw = await chat({
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(fact, patterns, opts.priorScripts ?? []) },
      ],
      temperature: 0.95,
      maxTokens: 600,
    });
    const parsed = parseJsonSafely(raw);
    if (parsed && typeof parsed.script === "string" && parsed.script.trim().length > 30) {
      return {
        script: String(parsed.script).trim(),
        title: String(parsed.title ?? fact.title).slice(0, 80),
        description: String(parsed.description ?? fact.title),
        hashtags: Array.isArray(parsed.hashtags)
          ? parsed.hashtags.map(String).slice(0, 5)
          : ["#shorts", "#humanbody", "#facts"],
        factId: fact.id,
        patternIds: patterns.map((p) => p.id),
        voice: opts.voice ?? pickVoice(),
        source: "llm",
      };
    }
  }

  const tpl = templateProposal(fact, patterns);
  if (opts.voice) tpl.voice = opts.voice;
  return tpl;
}

function pickVoice(): string {
  return pick(VOICE_POOL).id;
}
