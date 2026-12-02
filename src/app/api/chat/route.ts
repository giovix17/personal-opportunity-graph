import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const chatSchema = z.object({
  content: z.string().trim().min(1).max(6000),
  mode: z.enum(["default", "analyst", "strategist", "advisor", "socratic"]).default("default"),
});

export async function GET() {
  try {
    const messages = await db.message.findMany({ orderBy: { createdAt: "asc" }, take: 200 });
    return NextResponse.json({ messages });
  } catch (error) {
    console.error("Chat history load failed:", error);
    return NextResponse.json({ error: "Cronologia chat temporaneamente non disponibile.", messages: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const parsed = chatSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Messaggio non valido: inserisci un testo fino a 6.000 caratteri." }, { status: 400 });
    }
    const { content, mode } = parsed.data;
    await db.message.create({ data: { role: "user", content } });

    const [nodes, edges, projects, skills, opportunities, notes, openTasks, recentMessages] = await Promise.all([
      db.graphNode.findMany({ take: 40, orderBy: { updatedAt: "desc" } }),
      db.graphEdge.findMany({ take: 40, include: { source: true, target: true }, orderBy: { createdAt: "desc" } }),
      db.project.findMany({ take: 10, orderBy: { updatedAt: "desc" } }),
      db.skill.findMany({ take: 20, orderBy: [{ currentLevel: "asc" }, { name: "asc" }] }),
      db.opportunity.findMany({ where: { status: "NEW" }, take: 10, orderBy: { weightedScore: "desc" } }),
      db.note.findMany({ take: 12, orderBy: { createdAt: "desc" } }),
      db.task.findMany({ where: { completed: false }, take: 20, orderBy: { createdAt: "asc" } }),
      db.message.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    ]);

    const edgesContext = edges.map(e => "[" + e.source.label + "] --(" + e.type + (e.approved ? "" : ", proposta AI") + ")--> [" + e.target.label + "]: " + (e.motivation || "nessuna motivazione")).join("\n");
    const context = [
      "PROFILO (NODI):\n" + nodes.map(n => "- (" + n.type + ") " + n.label + ": " + (n.description || "senza descrizione")).join("\n"),
      "CONNESSIONI:\n" + (edgesContext || "Nessuna"),
      "PROGETTI:\n" + (projects.map(p => "- " + p.name + " [" + p.status + "]: " + p.description).join("\n") || "Nessuno"),
      "OPPORTUNITÀ:\n" + (opportunities.map(o => "- " + o.name + " (score " + (o.weightedScore ?? "n.d.") + "): " + o.description).join("\n") || "Nessuna"),
      "COMPETENZE:\n" + (skills.map(s => "- " + s.name + ": " + s.currentLevel + "/5, obiettivo " + s.targetLevel + "/5").join("\n") || "Nessuna"),
      "NOTE RECENTI:\n" + (notes.map(n => "- " + n.title + ": " + n.content.slice(0, 500)).join("\n") || "Nessuna"),
      "ATTIVITÀ APERTE:\n" + (openTasks.map(t => "- " + t.title).join("\n") || "Nessuna")
    ].join("\n\n");

    const personas: Record<string, string> = {
      analyst: "Sei un Personal Analyst. Analizza il profilo e suggerisci direzioni di crescita, distinguendo dati, ipotesi e raccomandazioni.",
      strategist: "Sei un Product Strategist. Aiuti a validare idee, identificare utenti e problemi reali e definire MVP misurabili.",
      advisor: "Sei uno Skill Advisor. Consigli competenze da sviluppare in base agli obiettivi e alle risorse disponibili.",
      socratic: "Sei un mentore socratico. Fai domande profonde per stimolare il pensiero critico, una alla volta, senza dare risposte premature.",
      default: "Sei l'assistente personale intelligente di questo spazio di lavoro. Rispondi in italiano, in modo concreto, chiaro e contestuale."
    };

    const systemPrompt = `${personas[mode]}\n\nUsa il contesto personale solo quando pertinente. Non inventare dati mancanti e non presentare ipotesi come fatti. Se utile, concludi con un prossimo passo concreto.\n\nContesto personale:\n${context}`;
    const formattedHistory = recentMessages.reverse().map(m => ({
      role: m.role === "assistant" ? "assistant" as const : "user" as const,
      content: m.content,
    }));

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      messages: [{ role: "system", content: systemPrompt }, ...formattedHistory],
    }));

    const aiContent = completion.choices?.[0]?.message?.content;
    if (typeof aiContent !== "string" || !aiContent.trim()) {
      throw new Error("Il servizio AI non ha restituito una risposta valida.");
    }
    await db.message.create({ data: { role: "assistant", content: aiContent } });
    return NextResponse.json({ content: aiContent });
  } catch (error) {
    console.error("Chat response failed:", error);
    return NextResponse.json({ error: "Non sono riuscito a generare la risposta. Riprova tra poco: il tuo messaggio resta nella cronologia." }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await db.message.deleteMany();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Chat clear failed:", error);
    return NextResponse.json({ error: "Non è stato possibile cancellare la cronologia." }, { status: 500 });
  }
}
