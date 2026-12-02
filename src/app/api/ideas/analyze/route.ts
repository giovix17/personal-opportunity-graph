import { NextResponse } from "next/server";
import { z } from "zod";
import { openai } from "@/lib/openai";
import { db } from "@/lib/db";
import { withRetry } from "@/lib/retry";

const inputSchema = z.object({ content: z.string().trim().min(10).max(5000) });
const resultSchema = z.object({
  summary: z.string().min(10).max(500),
  problem: z.string().min(10).max(500),
  potentialUsers: z.string().min(5).max(300),
  assumptions: z.array(z.string().min(3).max(220)).max(4),
  nextExperiment: z.string().min(5).max(400),
  verdict: z.enum(["EXPLORE", "REFINE", "PARK"]),
});

export async function POST(req: Request) {
  try {
    const input = inputSchema.safeParse(await req.json());
    if (!input.success) return NextResponse.json({ error: "Scrivi un'idea di almeno 10 caratteri (massimo 5.000)." }, { status: 400 });
    const [nodes, skills, projects] = await Promise.all([
      db.graphNode.findMany({ take: 20, orderBy: { updatedAt: "desc" } }),
      db.skill.findMany({ take: 12, orderBy: { currentLevel: "asc" } }),
      db.project.findMany({ where: { status: { not: "COMPLETED" } }, take: 8, orderBy: { updatedAt: "desc" } }),
    ]);
    const profileContext = [
      "Interessi e conoscenze: " + nodes.map(n => n.type + ": " + n.label).join("; "),
      "Competenze: " + skills.map(s => s.name + " (" + s.currentLevel + "/5)").join("; "),
      "Progetti attivi: " + projects.map(p => p.name + " [" + p.status + "]").join("; "),
    ].join("\n");
    const completion = await withRetry(() => openai.chat.completions.create({
      model: "automatic",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Sei un venture designer pragmatico. Aiuta a trasformare pensieri grezzi in ipotesi verificabili. Non inventare dati di mercato. Se mancano elementi, esplicita le assunzioni. Restituisci SOLO JSON: {summary,problem,potentialUsers,assumptions,nextExperiment,verdict}, dove verdict è EXPLORE, REFINE o PARK." },
        { role: "user", content: "IDEA:\n" + input.data.content + "\n\nPROFILO PERSONALE:\n" + (profileContext || "Non ancora definito") },
      ],
    }));
    const result = resultSchema.safeParse(JSON.parse(completion.choices?.[0]?.message?.content || "{}"));
    if (!result.success) throw new Error("Risultato AI non valido.");
    return NextResponse.json({ analysis: result.data });
  } catch (error) {
    console.error("Idea analysis failed:", error);
    return NextResponse.json({ error: "Non è stato possibile analizzare l'idea. Riprova tra poco." }, { status: 500 });
  }
}
