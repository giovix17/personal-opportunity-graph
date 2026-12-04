import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildOpportunityCandidates } from "@/lib/opportunity-intelligence";
import { z } from "zod";

export const runtime = "nodejs";

export async function GET() {
  try {
    const [nodes, edges, skills, opportunities] = await Promise.all([
      db.graphNode.findMany({
        where: { confidence: { in: ["DECLARED", "VERIFIED", "MANUAL"] } },
        select: { id: true, type: true, label: true, description: true, confidence: true },
        take: 100,
        orderBy: { updatedAt: "desc" },
      }),
      db.graphEdge.findMany({
        where: { approved: true },
        select: { sourceId: true, targetId: true, type: true, motivation: true, relevance: true },
        take: 250,
      }),
      db.skill.findMany({ select: { name: true, category: true, currentLevel: true, targetLevel: true } }),
      db.opportunity.findMany({ select: { name: true, status: true }, take: 100 }),
    ]);
    const items = buildOpportunityCandidates(nodes, edges, skills, opportunities);
    return NextResponse.json({
      items,
      meta: {
        confirmedSignals: nodes.length,
        approvedConnections: edges.length,
        generatedAt: new Date().toISOString(),
        method: "deterministic-evidence-rules",
        persisted: false,
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Opportunity intelligence failed:", error);
    return NextResponse.json({ error: "Il radar delle opportunità non è temporaneamente disponibile.", items: [] }, { status: 503 });
  }
}

const saveSchema = z.object({ key: z.string().trim().min(3).max(300) });

export async function POST(request: Request) {
  try {
    const input = saveSchema.safeParse(await request.json());
    if (!input.success) return NextResponse.json({ error: "Proposta non valida." }, { status: 400 });

    const [nodes, edges, skills, existing] = await Promise.all([
      db.graphNode.findMany({
        where: { confidence: { in: ["DECLARED", "VERIFIED", "MANUAL"] } },
        select: { id: true, type: true, label: true, description: true, confidence: true },
        take: 100,
        orderBy: { updatedAt: "desc" },
      }),
      db.graphEdge.findMany({
        where: { approved: true },
        select: { sourceId: true, targetId: true, type: true, motivation: true, relevance: true },
        take: 250,
      }),
      db.skill.findMany({ select: { name: true, category: true, currentLevel: true, targetLevel: true } }),
      db.opportunity.findMany({ select: { name: true, status: true }, take: 200 }),
    ]);

    const candidate = buildOpportunityCandidates(nodes, edges, skills, existing)
      .find(item => item.key === input.data.key);
    if (!candidate) {
      return NextResponse.json({ error: "La proposta non è più disponibile o è già stata salvata. Aggiorna il radar." }, { status: 409 });
    }

    const item = await db.$transaction(async tx => {
      const duplicate = await tx.opportunity.findFirst({ where: { name: candidate.title } });
      if (duplicate) return null;
      return tx.opportunity.create({
        data: {
          name: candidate.title,
          description: candidate.rationale + "\\n\\nPrimo esperimento: " + candidate.experiment,
          problem: candidate.evidence.map(signal => signal.label).join(" × "),
          target: "Da validare con un piccolo esperimento",
          solution: candidate.experiment,
          scores: JSON.stringify({ evidenceScore: candidate.score, explanation: candidate.scoreExplanation, evidenceStrength: candidate.evidenceStrength }),
          weightedScore: candidate.score,
          status: "NEW",
          linkedNodeIds: JSON.stringify(candidate.evidence.map(signal => signal.id)),
        },
      });
    });

    if (!item) return NextResponse.json({ error: "Esiste già un'opportunità con questo titolo." }, { status: 409 });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    console.error("Opportunity candidate save failed:", error);
    return NextResponse.json({ error: "Non è stato possibile salvare la proposta." }, { status: 500 });
  }
}
