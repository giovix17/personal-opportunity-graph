import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const WEIGHTS: Record<string, number> = { interest: 0.20, fun: 0.20, utility: 0.15, originality: 0.15, feasibility: 0.10, learning: 0.10, commercial: 0.10 };
const scoreSchema = z.object({
  interest: z.number().min(1).max(5), fun: z.number().min(1).max(5),
  utility: z.number().min(1).max(5), originality: z.number().min(1).max(5),
  feasibility: z.number().min(1).max(5), learning: z.number().min(1).max(5),
  commercial: z.number().min(1).max(5),
});
const responseSchema = z.object({
  opportunities: z.array(z.object({
    name: z.string().trim().min(3).max(120),
    description: z.string().trim().min(20).max(1200),
    problem: z.string().trim().max(600).default(""),
    target: z.string().trim().max(300).default(""),
    solution: z.string().trim().max(800).default(""),
    mvpFeatures: z.array(z.string().trim().min(2).max(160)).max(8).default([]),
    difficulty: z.number().int().min(1).max(5).default(3),
    mvpTimeWeeks: z.number().int().min(1).max(52).nullable().default(null),
    scores: scoreSchema,
    linkedNodeIds: z.array(z.string()).max(12).default([]),
  })).max(3),
});

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const items = await db.opportunity.findMany({ orderBy: [{ weightedScore: "desc" }, { updatedAt: "desc" }] });
    const linkedIds = [...new Set(items.flatMap(item => {
      try {
        const ids = JSON.parse(item.linkedNodeIds || "[]");
        return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
      } catch {
        return [];
      }
    }))];
    const trustedNodes = linkedIds.length ? await db.graphNode.findMany({
      where: { id: { in: linkedIds }, confidence: { in: ["DECLARED", "VERIFIED", "MANUAL"] } },
      select: { id: true, label: true, type: true, confidence: true },
    }) : [];
    const nodesById = new Map(trustedNodes.map(node => [node.id, node]));
    const enrichedItems = items.map(item => {
      let ids: string[] = [];
      try {
        const parsed = JSON.parse(item.linkedNodeIds || "[]");
        ids = Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
      } catch {
        ids = [];
      }
      return { ...item, linkedSignals: ids.map(id => nodesById.get(id)).filter(Boolean) };
    });
    return NextResponse.json({ items: enrichedItems });
  } catch (error) {
    console.error("Opportunities load failed:", error);
    return NextResponse.json({ error: "Opportunità temporaneamente non disponibili.", items: [] }, { status: 500 });
  }
}

export async function POST() {
  try {
    // Only use user-confirmed or explicitly declared profile signals. AI hypotheses
    // must pass Memory Review before they can influence opportunity generation.
    const trustedConfidence = ["DECLARED", "VERIFIED", "MANUAL"];
    const nodes = await db.graphNode.findMany({
      where: {
        confidence: { in: trustedConfidence },
        type: { in: ["INTEREST", "SKILL", "GOAL", "PROJECT", "OPPORTUNITY", "PROBLEM", "CURIOSITY"] },
      },
      take: 40,
      orderBy: { updatedAt: "desc" },
    });
    if (nodes.length < 2) {
      return NextResponse.json({
        error: "Per generare opportunità servono almeno due segnali personali confermati. Apri la revisione della memoria e conferma le informazioni corrette, oppure aggiungi elementi dichiarati nel grafo.",
        requiresConfirmedProfile: true,
      }, { status: 400 });
    }
    const [edges, existing] = await Promise.all([
      db.graphEdge.findMany({
        where: {
          approved: true,
          source: { confidence: { in: trustedConfidence } },
          target: { confidence: { in: trustedConfidence } },
        },
        include: { source: true, target: true },
        take: 60,
      }),
      db.opportunity.findMany({ select: { name: true, description: true }, take: 50 }),
    ]);
    const context = `PROFILO:\n${nodes.map(n => `[${n.id}] ${n.type}: ${n.label} — ${n.description || "descrizione assente"}`).join("\n")}
\nRELAZIONI:\n${edges.map(e => `${e.source.label} → ${e.target.label}: ${e.motivation || e.type}`).join("\n")}
\nOPPORTUNITÀ GIÀ PRESENTI (non duplicare):\n${existing.map(o => `${o.name}: ${o.description.slice(0, 180)}`).join("\n")}`;
    const prompt = `Agisci come venture/product strategist. Il contesto contiene esclusivamente segnali personali esplicitamente dichiarati o confermati dall'utente; le relazioni incluse sono state approvate dall'utente. Non trattare ipotesi AI non revisionate, appunti o conoscenze universitarie come fatti personali. Non dedurre competenze da semplici interessi. Se le evidenze sono insufficienti, genera zero opportunità invece di inventare. Individua massimo 3 opportunità realmente distinte e coerenti con il profilo. Non proporre idee generiche o già presenti. Ogni opportunità deve indicare un problema concreto, un target specifico, una soluzione testabile e un MVP piccolo. Distingui interesse personale, utilità, fattibilità e potenziale commerciale; non gonfiare i punteggi. Valuta ogni dimensione da 1 a 5. difficulty è 1-5, mvpTimeWeeks è una stima prudente. Usa solo gli ID dei nodi forniti. Restituisci SOLO JSON: {"opportunities":[{"name":"...","description":"...","problem":"...","target":"...","solution":"...","mvpFeatures":["..."],"difficulty":3,"mvpTimeWeeks":4,"scores":{"interest":4,"fun":3,"utility":4,"originality":3,"feasibility":4,"learning":5,"commercial":3},"linkedNodeIds":["ID"]}]}.`;
    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }, { role: "user", content: context }],
    }));
    const parsed = responseSchema.safeParse(JSON.parse(completion.choices?.[0]?.message?.content || "{}"));
    if (!parsed.success) throw new Error("Le opportunità generate non rispettano il formato richiesto.");
    const nodeIds = new Set(nodes.map(n => n.id));
    const valid = parsed.data.opportunities.filter(o => !existing.some(e => e.name.toLowerCase() === o.name.toLowerCase()));
    const saved = await db.$transaction(valid.map(o => {
      const scores = o.scores;
      const weightedScore = Number(Object.entries(WEIGHTS).reduce((sum, [key, weight]) => sum + scores[key as keyof typeof scores] * weight, 0).toFixed(2));
      return db.opportunity.create({
        data: {
          name: o.name, description: o.description, problem: o.problem || null, target: o.target || null,
          solution: o.solution || null, mvpFeatures: JSON.stringify(o.mvpFeatures), difficulty: o.difficulty,
          mvpTimeWeeks: o.mvpTimeWeeks, scores: JSON.stringify(scores), weightedScore,
          linkedNodeIds: JSON.stringify(o.linkedNodeIds.filter(id => nodeIds.has(id))),
        },
      });
    }));
    return NextResponse.json({ items: saved, message: saved.length ? "Opportunità create e ordinate per punteggio." : "Non sono emerse nuove opportunità distinte da quelle già presenti." });
  } catch (error) {
    console.error("Opportunity generation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile generare opportunità valide. Riprova tra poco." }, { status: 500 });
  }
}
