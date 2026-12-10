import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { buildOpportunityCandidates } from "@/lib/opportunity-intelligence";
import { attachOpportunitySourceLineage } from "@/lib/opportunity-source-lineage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const inputSchema = z.object({ key: z.string().trim().min(3).max(300) });

const makeTasks = (experiment: string) => [
  {
    title: "Verifica il problema con persone reali",
    detail: "Parla con almeno 3 persone del target. Raccogli esempi concreti, frequenza del problema e soluzioni attuali.",
  },
  {
    title: "Definisci un test piccolo e falsificabile",
    detail: "Scrivi un'ipotesi, un criterio di successo e una soglia che ti farebbe interrompere o cambiare direzione.",
  },
  {
    title: "Realizza la prima prova",
    detail: experiment,
  },
  {
    title: "Valuta i risultati e decidi il passo successivo",
    detail: "Confronta i dati con i criteri iniziali. Registra cosa hai imparato e scegli se iterare, proseguire o archiviare.",
  },
];

export async function POST(request: Request) {
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Proposta non valida. Aggiorna il radar e riprova." }, { status: 400 });
  }

  try {
    const [nodes, edges, skills, existing] = await Promise.all([
      db.graphNode.findMany({
        where: { confidence: { in: ["DECLARED", "VERIFIED", "MANUAL"] } },
        select: { id: true, type: true, label: true, description: true, source: true, confidence: true },
        take: 100,
        orderBy: { updatedAt: "desc" },
      }),
      db.graphEdge.findMany({
        where: { approved: true },
        select: { sourceId: true, targetId: true, type: true, motivation: true, relevance: true, approved: true },
        take: 250,
      }),
      db.skill.findMany({ select: { name: true, category: true, currentLevel: true, targetLevel: true } }),
      db.opportunity.findMany({ select: { name: true, status: true }, take: 200 }),
    ]);

    const candidate = buildOpportunityCandidates(nodes, edges, skills, existing)
      .find(item => item.key === parsed.data.key);
    if (!candidate) {
      return NextResponse.json({ error: "La proposta non è più disponibile. Aggiorna il radar per ricalcolare le evidenze." }, { status: 409 });
    }

    const [enrichedCandidate] = await attachOpportunitySourceLineage([candidate], nodes);
    const tasks = makeTasks(candidate.experiment);
    const result = await db.$transaction(async tx => {
      const duplicate = await tx.opportunity.findFirst({ where: { name: candidate.title } });
      if (duplicate) return null;

      const opportunity = await tx.opportunity.create({
        data: {
          name: candidate.title,
          description: candidate.rationale + "\n\nPrimo esperimento: " + candidate.experiment,
          problem: candidate.evidence.map(signal => signal.label).join(" × "),
          target: "Da validare con un piccolo esperimento",
          solution: candidate.experiment,
          mvpFeatures: JSON.stringify(tasks.map(task => task.title)),
          difficulty: 2,
          mvpTimeWeeks: 2,
          scores: JSON.stringify({
            evidenceScore: candidate.score,
            explanation: candidate.scoreExplanation,
            evidenceStrength: candidate.evidenceStrength,
            connection: candidate.connection,
            connections: candidate.connections,
            evidence: enrichedCandidate.evidence,
          }),
          weightedScore: candidate.score / 20,
          status: "NEW",
          linkedNodeIds: JSON.stringify(candidate.evidence.map(signal => signal.id)),
        },
      });

      const blueprint = {
        kind: "OPPORTUNITY_VALIDATION_EXPERIMENT",
        sourceOpportunityId: opportunity.id,
        sourceOpportunityTitle: opportunity.name,
        evidence: enrichedCandidate.evidence,
        connections: candidate.connections,
        evidenceStrength: candidate.evidenceStrength,
        scoreExplanation: candidate.scoreExplanation,
        durationDays: 14,
        milestones: tasks.map(task => task.title),
        risks: ["Il problema potrebbe non essere abbastanza frequente o urgente.", "Il primo test potrebbe non rappresentare l'intero target."],
        successCriteria: "Almeno 3 conversazioni con persone del target, un criterio di successo definito prima del test e una decisione documentata.",
      };

      const project = await tx.project.create({
        data: {
          name: "Validazione · " + candidate.title,
          description: "Esperimento di 14 giorni generato da un'opportunità emersa dai tuoi segnali personali. " + candidate.rationale,
          status: "RESEARCH",
          blueprint: JSON.stringify(blueprint),
        },
      });

      await tx.task.createMany({
        data: tasks.map(task => ({ projectId: project.id, title: task.title })),
      });

      await tx.opportunity.update({
        where: { id: opportunity.id },
        data: { status: "CONVERTED_TO_PROJECT" },
      });

      return { opportunity, project, tasksCreated: tasks.length };
    }, { isolationLevel: "Serializable" });

    if (!result) {
      return NextResponse.json({ error: "Questa opportunità è già stata salvata. Apri il portafoglio per continuare." }, { status: 409 });
    }

    return NextResponse.json(result, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2034") {
      return NextResponse.json({ error: "La proposta è stata avviata da un'altra richiesta. Aggiorna il radar." }, { status: 409 });
    }
    console.error("Opportunity experiment activation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile avviare l'esperimento. Nessun progetto parziale è stato creato." }, { status: 500 });
  }
}
