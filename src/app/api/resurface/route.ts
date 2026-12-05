import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    // Trova un nodo vecchio o un'idea dimenticata
    const oldNodes = await db.graphNode.findMany({ where: { createdAt: { lt: thirtyDaysAgo }, confidence: { in: ["DECLARED", "VERIFIED", "MANUAL"] } }, take: 10 });
    const oldIdeas = await db.idea.findMany({ where: { createdAt: { lt: thirtyDaysAgo } }, take: 10 });
    
    const pool = [...oldNodes.map(n => n.label), ...oldIdeas.map(i => i.content)];
    if (pool.length === 0) return NextResponse.json({ resurface: null });
    
    const randomItem = pool[Math.floor(Math.random() * pool.length)];
    
    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      messages: [{ role: "system", content: `L'utente aveva annotato questo tempo fa: "${randomItem}". Fagli una domanda stimolante e breve per capire se l'idea è ancora valida o se può essere sviluppata oggi. Sii incoraggiante e conciso.` }],
    }));
    
    return NextResponse.json({ resurface: { item: randomItem, question: completion.choices[0].message.content } });
  } catch (e) { return NextResponse.json({ resurface: null }); }
}
