import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildDecisionLearning } from "@/lib/decision-learning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [decisions, total] = await Promise.all([
      db.decisionRecord.findMany({
        select: { status: true, confidence: true, reviewAt: true, reviewedAt: true, actualOutcome: true, learning: true },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
      db.decisionRecord.count(),
    ]);
    return NextResponse.json({
      ...buildDecisionLearning(decisions),
      coverage: { analyzed: decisions.length, total, truncated: total > decisions.length },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Decision learning analysis failed:", error);
    return NextResponse.json({ error: "Analisi del ciclo di apprendimento non disponibile." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
