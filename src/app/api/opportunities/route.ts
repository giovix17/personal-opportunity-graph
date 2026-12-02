import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";

const WEIGHTS: Record<string, number> = { interest: 0.20, fun: 0.20, utility: 0.15, originality: 0.15, feasibility: 0.10, learning: 0.10, commercial: 0.10 };

export async function GET() {
  const items = await db.opportunity.findMany({ orderBy: { weightedScore: "desc" } });
  return NextResponse.json({ items });
}

export async function POST() {
  try {
    const nodes = await db.graphNode.findMany({ take: 20 });
    if (nodes.length < 2) return NextResponse.json({ error: "Aggiungi prima nodi al grafo" });
    const ctx = nodes.map(n => `[${n.id}] (${n.type}) ${n.label}: ${n.description || ""}`).join("\n");
    
    const prompt = `Sei un Product Strategist. Genera 3 opportunita concrete. 
Rispondi ESCLUSIVAMENTE con un oggetto JSON valido con questa struttura esatta:
{
  "opportunities": [
    {
      "name": "string",
      "description": "string",
      "problem": "string",
      "target": "string",
      "solution": "string",
      "mvpFeatures": ["string"],
      "difficulty": 3,
      "mvpTimeWeeks": 4,
      "scores": { "interest": 4, "fun": 4, "utility": 4, "originality": 4, "feasibility": 4, "learning": 4, "commercial": 4 },
      "linkedNodeIds": ["string"]
    }
  ]
}
Punteggi onesti, non gonfiare.`;

    const completion = await openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      response_format: { type: "json_object" },
      messages: [ { role: "system", content: prompt }, { role: "user", content: ctx } ],
    });
    const parsed = JSON.parse(completion.choices[0].message.content || "{}");
    const opps = parsed.opportunities || [];
    const saved = [];
    for (const o of opps) {
      const s = o.scores || {};
      const weighted = Object.entries(WEIGHTS).reduce((acc, [k, w]) => acc + (Number(s[k] || 3) * w), 0);
      const rec = await db.opportunity.create({
        data: {
          name: o.name, description: o.description, problem: o.problem, target: o.target, solution: o.solution,
          mvpFeatures: JSON.stringify(o.mvpFeatures || []), difficulty: o.difficulty || 3, mvpTimeWeeks: o.mvpTimeWeeks || null,
          scores: JSON.stringify(s), weightedScore: weighted, linkedNodeIds: JSON.stringify(o.linkedNodeIds || []),
        },
      });
      saved.push(rec);
    }
    return NextResponse.json({ items: saved });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
