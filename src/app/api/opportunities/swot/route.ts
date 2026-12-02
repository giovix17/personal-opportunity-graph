import { NextResponse } from "next/server";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

export async function POST(req: Request) {
  try {
    const { idea } = await req.json();
    const prompt = `Analizza questa idea imprenditoriale con una matrice SWOT: "${idea}".
Rispondi ESCLUSIVAMENTE in JSON:
{
  "strengths": ["Punto 1", "Punto 2"],
  "weaknesses": ["Punto 1"],
  "opportunities": ["Punto 1"],
  "threats": ["Punto 1"]
}`;
    const completion = await withRetry(() => openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }],
    }));
    return NextResponse.json({ swot: JSON.parse(completion.choices[0].message.content || "{}") });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}