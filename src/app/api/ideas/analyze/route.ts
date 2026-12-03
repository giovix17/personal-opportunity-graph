import { NextResponse } from "next/server";
import { z } from "zod";
import { openai } from "@/lib/openai";
import { db } from "@/lib/db";
import { withRetry } from "@/lib/retry";

export const runtime = "nodejs";
export const maxDuration = 60;

const inputSchema = z.object({ content: z.string().trim().min(10).max(5000) });
const resultSchema = z.object({
  summary: z.string().min(5).max(700),
  problem: z.string().min(5).max(700),
  potentialUsers: z.string().min(3).max(400),
  assumptions: z.array(z.string().min(2).max(300)).max(5).default([]),
  nextExperiment: z.string().min(3).max(500),
  verdict: z.enum(["EXPLORE", "REFINE", "PARK"]),
});

function parseModelJson(raw: string) {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try { return JSON.parse(cleaned); } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error("La risposta AI non contiene un JSON valido.");
  }
}

function isJsonModeUnsupported(error: unknown) {
  if (typeof error !== "object" || error === null || !("status" in error)) return false;
  const status = (error as { status?: unknown }).status;
  const message = error instanceof Error ? error.message : String(error);
  return status === 400 && /response[_ ]format|json[_ ]object|structured output|json mode|does not support.*json|not support.*json/i.test(message);
}

export async function POST(req: Request) {
  try {
    let body: unknown;
    try { body = await req.json(); } catch {
      return NextResponse.json({ error: "Richiesta non valida. Riprova ad analizzare l'idea." }, { status: 400 });
    }
    const input = inputSchema.safeParse(body);
    if (!input.success) return NextResponse.json({ error: "L'idea deve contenere almeno 10 caratteri e non superare 5.000 caratteri." }, { status: 400 });

    // The analysis must still work if the optional personal profile cannot be loaded.
    const [nodes, skills, projects] = await Promise.all([
      db.graphNode.findMany({ where: { confidence: { in: ["DECLARED", "VERIFIED", "MANUAL"] } }, take: 20, orderBy: { updatedAt: "desc" } }).catch(() => []),
      db.skill.findMany({ take: 12, orderBy: { currentLevel: "asc" } }).catch(() => []),
      db.project.findMany({ where: { status: { not: "COMPLETED" } }, take: 8, orderBy: { updatedAt: "desc" } }).catch(() => []),
    ]);
    const profileContext = [
      "Interessi e conoscenze: " + nodes.map(n => n.type + ": " + n.label).join("; "),
      "Competenze: " + skills.map(s => s.name + " (" + s.currentLevel + "/5)").join("; "),
      "Progetti attivi: " + projects.map(p => p.name + " [" + p.status + "]").join("; "),
    ].join("\n");

    const systemPrompt = "Agisci come un consulente esperto di product discovery e problem solving. L'idea può essere anche un problema personale, un'abitudine o una difficoltà quotidiana: non forzarla a diventare una startup o un prodotto commerciale. Comprendi prima il bisogno, distingui fatti e ipotesi, evita giudizi e non inventare dati. Proponi un esperimento piccolo e realistico. Rispondi esclusivamente con un oggetto JSON con queste chiavi: summary (stringa), problem (stringa), potentialUsers (stringa), assumptions (array di massimo 5 stringhe), nextExperiment (stringa), verdict (EXPLORE, REFINE o PARK).";
    const userPrompt = "IDEA DA VALUTARE:\n" + input.data.content + "\n\nCONTESTO PERSONALE (facoltativo):\n" + (profileContext || "Non disponibile");

    let raw = "";
    try {
      const completion = await withRetry(() => openai.chat.completions.create({
        model: "automatic",
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }],
        temperature: 0.4,
        max_tokens: 1200,
      }));
      raw = completion.choices?.[0]?.message?.content || "";
    } catch (firstError) {
      // Only retry without structured output when the provider explicitly rejects
      // JSON mode. Rate limits, outages and auth errors must not trigger duplicate
      // full provider-chain calls or consume additional free quota.
      if (!isJsonModeUnsupported(firstError)) throw firstError;
      console.warn("Idea analysis provider does not support JSON mode; retrying once without response_format.");
      const completion = await withRetry(() => openai.chat.completions.create({
        model: "automatic",
        messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }],
        temperature: 0.4,
        max_tokens: 1200,
      }));
      raw = completion.choices?.[0]?.message?.content || "";
    }

    if (!raw.trim()) throw new Error("Il modello AI ha restituito una risposta vuota.");
    let parsed: unknown;
    try { parsed = parseModelJson(raw); } catch {
      const retry = await withRetry(() => openai.chat.completions.create({
        model: "automatic",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt + " Controlla che tutte le chiavi siano presenti e che il JSON sia valido." },
          { role: "user", content: userPrompt },
          { role: "assistant", content: raw },
          { role: "user", content: "Restituisci ora soltanto il JSON valido richiesto." },
        ],
        temperature: 0.2,
        max_tokens: 1200,
      }));
      parsed = parseModelJson(retry.choices?.[0]?.message?.content || "");
    }
    const result = resultSchema.safeParse(parsed);
    if (!result.success) {
      console.error("Idea analysis returned invalid fields:", result.error.flatten());
      return NextResponse.json({ error: "L'AI ha prodotto una valutazione incompleta. Premi di nuovo Valuta: riproverò con un formato più semplice." }, { status: 502 });
    }
    return NextResponse.json({ analysis: result.data });
  } catch (error) {
    console.error("Idea analysis failed:", error);
    const message = error instanceof Error ? error.message : "";
    if (message.includes("Nessun provider AI configurato")) {
      return NextResponse.json({ error: "Il servizio AI non è configurato sul server. Controlla che GEMINI_API_KEY, GROQ_API_KEY o OPENROUTER_API_KEY siano presenti nelle variabili di Vercel." }, { status: 503 });
    }
    return NextResponse.json({ error: "Il servizio AI non è riuscito a completare l'analisi. Riprova tra qualche secondo; se continua, controlla i log della funzione su Vercel." }, { status: 502 });
  }
}