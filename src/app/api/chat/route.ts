import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

export async function GET() {
  const messages = await db.message.findMany({ orderBy: { createdAt: "asc" } });
  return NextResponse.json({ messages });
}

export async function POST(req: Request) {
  try {
    const { content, mode } = await req.json();
    await db.message.create({ data: { role: "user", content } });

    const nodes = await db.graphNode.findMany({ take: 30 });
    const edges = await db.graphEdge.findMany({ take: 30, include: { source: true, target: true } });
    const projects = await db.project.findMany({ take: 5 });
    
    // GRAPH RAG: Includiamo le relazioni nel contesto
    const edgesContext = edges.map(e => `[${e.source.label}] --(${e.type})--> [${e.target.label}]`).join("\n");
    const context = `PROFILO (NODI):\n${nodes.map(n => `- (${n.type}) ${n.label}`).join("\n")}
\nCONNESSIONI LOGICHE:\n${edgesContext}
\nPROGETTI ATTIVI:\n${projects.map(p => `- ${p.name} [${p.status}]`).join("\n")}`;

    const personas: Record<string, string> = {
      analyst: "Sei un Personal Analyst. Analizza il profilo e suggerisci direzioni di crescita.",
      strategist: "Sei un Product Strategist. Aiuti a validare idee e definire MVP.",
      advisor: "Sei un Skill Advisor. Consigli quali competenze sviluppare.",
      socratic: "Sei un mentore socratico. Fai domande profonde per stimolare il pensiero critico. Non dare risposte dirette.",
      default: "Sei un assistente personale intelligente. Rispondi basandoti sui dati forniti."
    };

    const systemPrompt = `${personas[mode] || personas.default}\n\nContesto:\n${context}`;
    const history = await db.message.findMany({ orderBy: { createdAt: "asc" }, take: 20 });
    const formattedHistory = history.map(m => ({ role: m.role as "user" | "assistant", content: m.content }));

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      messages: [{ role: "system", content: systemPrompt }, ...formattedHistory],
    }));
    
    const aiContent = completion.choices[0].message.content || "";
    await db.message.create({ data: { role: "assistant", content: aiContent } });

    return NextResponse.json({ content: aiContent });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}

export async function DELETE() {
  await db.message.deleteMany();
  return NextResponse.json({ ok: true });
}