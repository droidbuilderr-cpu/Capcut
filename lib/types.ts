// Shared types for the studio.

export interface Pattern {
  id: string;
  title: string;
  content: string;
  tags: string[];
}

export interface Fact {
  id: string;
  title: string;
  content: string;
  tags: string[];
}

export interface ScoreMetrics {
  hook: number;
  pacing: number;
  wps: number;
  length: number;
  duration_s: number;
  pattern_interrupts: number;
  cta: number;
  emotion: number;
  novelty: number;
  concrete: number;
  total: number;
}

export interface Proposal {
  script: string;
  title: string;
  description: string;
  hashtags: string[];
  factId: string;
  patternIds: string[];
  voice: string;
  source: "llm" | "template";
}

export interface ResearcherResponse extends Proposal {
  score: number;
  metrics: ScoreMetrics;
}

/** Edge TTS voices we consider for fact-channel narration. */
export const VOICE_POOL = [
  { id: "en-US-GuyNeural",         label: "Guy — confident male (US)" },
  { id: "en-US-AriaNeural",        label: "Aria — warm female (US)" },
  { id: "en-US-ChristopherNeural", label: "Christopher — narrator (US)" },
  { id: "en-GB-RyanNeural",        label: "Ryan — British male" },
  { id: "en-US-JennyNeural",       label: "Jenny — crisp female (US)" },
] as const;

export type VoiceId = (typeof VOICE_POOL)[number]["id"];
