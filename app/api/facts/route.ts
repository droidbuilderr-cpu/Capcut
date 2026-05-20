import { NextResponse } from "next/server";
import { HUMAN_FACTS, VIRAL_PATTERNS } from "@/lib/seeds";

export const dynamic = "force-static";
export const revalidate = false;

export async function GET() {
  return NextResponse.json({
    facts: HUMAN_FACTS,
    patterns: VIRAL_PATTERNS,
  });
}
