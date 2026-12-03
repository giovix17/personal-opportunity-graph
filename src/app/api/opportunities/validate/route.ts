import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { withRetry } from "@/lib/retry";

const inputSchema = z.object({ opportunityId: z.string().min(1) });
const resultSchema = z.object({
  verdict: z.enum(["PROMISING", "NEEDS_VALIDATION", "WEAK_SIGNAL"]),
  executiveSummary: z.string().min(20).max(900),
  assumptions: z.array(z.object({ statement: z.string().min(8).max(300), risk: z.enum(["HIGH", "MEDIUM", "LOW"]), test: z.string().min(10).max(400) })).min(2).max(5),
  experiments: z.array(z.object({ name: z.string().min(3).max(120), method: z.string().min(15).max(500), successMetric: z.string().min(5).max(200), estimatedDays: z.number().int().min(1).max(60) })).min(2).max(4),
  competitorSignals: z.array(z.string().min(8).max(300)).max(5),
  nextStep: z.string().min(10).max(300),
});

export async function POST(req: Request) {
  try {
    const input = inputSchema.safeParse(await req.json());
    if (!input.success) return NextResponse.json({ error: "Seleziona un'opportunità valida." }, { status: 400 });
    const opportunity = await db.opportunity.findUnique({ where: { id: input.data.opportunityId } });
    if (!opportunity) return NextResponse.json({ error: "Opportunità non trovata." }, { status: 404 });

    let evidence: Array<{ title: string; url: string; content: string }> = [];
    let evidenceStatus: "LIVE_WEB" | "NOT_CONFIGURED" | "SEARCH_FAILED" = "NOT_CONFIGURED";
    if (process.env.TAVILY_API_KEY) {
      try {
        const response = await fetch("https://api.tavily.com/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(12000),
          body: JSON.stringify({
            api_key: process.env.TAVILY_API_KEY,
            query: [opportunity.name, opportunity.problem, opportunity.target, "market competitors customer demand"].filter(Boolean).join(" "),
            search_depth: "advanced",
            max_results: 5,
            include_answer: false,
          }),
        });
        if (response.ok) {
          const data = await response.json();
          evidence = (data.results || []).slice(0, 5).map((item: any) => ({
            title: String(item.title || "Fonte").slice(0, 180),
            url: String(item.url || ""),
            content: String(item.content || "").slice(0, 900),
          })).filter((item: any) => item.url && item.content);
          evidenceStatus = "LIVE_WEB";
        } else evidenceStatus = "SEARCH_FAILED";
      } catch { evidenceStatus = "SEARCH_FAILED"; }
    }

    const context = {
      opportunity: {
        name: opportunity.name, description: opportunity.description, problem: opportunity.problem,
        target: opportunity.target, solution: opportunity.solution, mvpFeatures: opportunity.mvpFeatures,
        difficulty: opportunity.difficulty, mvpTimeWeeks: opportunity.mvpTimeWeeks,
      },
      evidence,
      evidenceInstruction: evidence.length
        ? "Distingui chiaramente ciò che le fonti supportano da ipotesi e interpretazioni. Non dichiarare dimensioni di mercato o domanda se le fonti non le dimostrano."
        : "Nessuna fonte web verificata disponibile. Non inventare competitor, dati, domanda o segnali di mercato. Indica esplicitamente che la valutazione è preliminare e formula esperimenti per raccogliere prove.",
    };

    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Sei un venture analyst scettico e metodico. Valuta una singola opportunità per un fondatore early-stage. Non confondere plausibilità con prova di domanda. Un verdetto PROMISING richiede segnali positivi nelle fonti fornite; senza fonti il verdetto deve essere NEEDS_VALIDATION o WEAK_SIGNAL. Elenca assunzioni falsificabili e test economici, rapidi, misurabili. Non inventare citazioni o fatti. Rispondi in italiano con JSON: {\"verdict\":\"NEEDS_VALIDATION\",\"executiveSummary\":\"...\",\"assumptions\":[{\"statement\":\"...\",\"risk\":\"HIGH\",\"test\":\"...\"}],\"experiments\":[{\"name\":\"...\",\"method\":\"...\",\"successMetric\":\"...\",\"estimatedDays\":7}],\"competitorSignals\":[\"...\"],\"nextStep\":\"...\"}" },
        { role: "user", content: JSON.stringify(context) },
      ],
    }));
    const parsed = resultSchema.safeParse(JSON.parse(completion.choices?.[0]?.message?.content || "{}"));
    if (!parsed.success) return NextResponse.json({ error: "L'analisi non ha superato i controlli di qualità. Riprova." }, { status: 502 });
    const result = {
      ...parsed.data,
      evidenceStatus,
      sources: evidence.map(({ title, url }) => ({ title, url })),
      caveat: evidence.length ? "Le fonti sono segnali preliminari, non una validazione della domanda o una ricerca di mercato completa." : "Analisi preliminare basata sulla descrizione: nessuna fonte web è stata verificata. Non trattare le ipotesi come fatti.",
    };
    return NextResponse.json({ validation: result });
  } catch (error) {
    console.error("Opportunity validation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile completare la validazione. Riprova." }, { status: 500 });
  }
}
