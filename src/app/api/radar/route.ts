import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const recentNodes = await db.graphNode.findMany({ where: { confidence: { in: ["DECLARED", "VERIFIED", "MANUAL"] } }, take: 10, orderBy: { updatedAt: "desc" } });
    if (recentNodes.length < 3) return NextResponse.json({ radar: null });

    const nodeList = recentNodes.map(n => `- [${n.type}] ${n.label}`).join("\n");
    const prompt = `Sei un agente di Opportunity Radar. Usa esclusivamente elementi personali dichiarati o confermati dall'utente; non trattare inferenze AI non revisionate come fatti. Basandoti su questi elementi del profilo dell'utente:\n${nodeList}\n\nIdentifica 1 trend di mercato o opportunità emergente che si sposa bene con queste competenze/interessi. Rispondi in JSON: {"title": "Titolo breve", "description": "Spiegazione di 2 frasi", "action": "Primo passo concreto"}`;

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }],
    }));
    
    return NextResponse.json({ radar: JSON.parse(completion.choices[0].message.content || "{}") });
  } catch (e) { return NextResponse.json({ radar: null }); }
}
