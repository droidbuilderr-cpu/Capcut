import { NextRequest, NextResponse } from "next/server";
import { propose } from "@/lib/researcher";
import { llmAvailable } from "@/lib/llm";
import { estimateDurationSeconds, scoreScript } from "@/lib/scoring";

export const runtime = "nodejs";
// Researcher may call an external LLM; give Vercel functions a bit more room.
export const maxDuration = 30;

interface ResearcherRequest {
  factId?: string;
  excludeFactIds?: string[];
  voice?: string;
  priorScripts?: string[];
}

export async function POST(req: NextRequest) {
  let body: ResearcherRequest = {};
  try {
    body = (await req.json()) as ResearcherRequest;
  } catch {
    // empty body is fine — the Researcher picks a fact at random
  }

  const proposal = await propose({
    factId: body.factId,
    excludeFactIds: body.excludeFactIds,
    voice: body.voice,
    priorScripts: body.priorScripts ?? [],
  });

  // Estimate duration from word count (no TTS yet) so the UI can preview a score.
  const estDuration = estimateDurationSeconds(proposal.script);
  const metrics = scoreScript(proposal.script, estDuration, body.priorScripts ?? []);

  return NextResponse.json({
    ...proposal,
    score: metrics.total,
    metrics,
    llmMode: llmAvailable(),
  });
}
