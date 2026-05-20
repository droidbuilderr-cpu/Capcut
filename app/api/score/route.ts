import { NextRequest, NextResponse } from "next/server";
import { estimateDurationSeconds, scoreScript } from "@/lib/scoring";

export const runtime = "nodejs";

interface ScoreRequest {
  script?: string;
  durationSeconds?: number;
  priorScripts?: string[];
}

export async function POST(req: NextRequest) {
  let body: ScoreRequest;
  try {
    body = (await req.json()) as ScoreRequest;
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const script = (body.script ?? "").trim();
  if (!script) {
    return NextResponse.json({ error: "field 'script' is required" }, { status: 400 });
  }

  const duration =
    typeof body.durationSeconds === "number" && body.durationSeconds > 0
      ? body.durationSeconds
      : estimateDurationSeconds(script);

  const metrics = scoreScript(script, duration, body.priorScripts ?? []);

  return NextResponse.json({
    score: metrics.total,
    metrics,
    estimated: typeof body.durationSeconds !== "number",
  });
}
