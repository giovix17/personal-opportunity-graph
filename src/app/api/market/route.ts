import { NextResponse } from "next/server";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

export async function POST(req: Request) {
  try {
    const { idea } = await req.json();
    if (!idea) return NextResponse.json({ error: "Idea richiesta" }, { status: 400 });

    // 1. Cerca sul web reale (se la chiave è presente)
    let webContext = "";
    if (process.env.TAVILY_API_KEY) {
      const searchRes = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: process.env.TAVILY_API_KEY, query: idea, search_depth: "basic", max_results: 3 })
      });
      const searchData = await searchRes.json();
      if (searchData.results) {
        webContext = searchData.results.map((r: any) => `- ${r.title}: ${r.content}`).join("\n");
      }
    }

    const prompt = `Sei un analista di mercato. Analizza questa idea: "${idea}".
${webContext ? `Usa queste informazioni reali dal web:\n${webContext}\n` : ""}
Rispondi in JSON:
{
  "summary": "Sintesi",
  "target": "Target",
  "competitors": ["Competitor 1", "Competitor 2"],
  "risks": ["Rischio 1"],
  "opportunities": ["Opportunità 1"]
}`;

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: prompt }],
    }));
    return NextResponse.json({ analysis: JSON.parse(completion.choices[0].message.content || "{}") });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}