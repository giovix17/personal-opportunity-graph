import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { getEmbedding } from "@/lib/embeddings";

export const runtime = "nodejs";
export const maxDuration = 60;

const pendingWhere = { AND: [{ tags: { contains: "#chatgpt-archive" } }, { tags: { not: { contains: "#chatgpt-analyzed" } } }, { title: { not: { contains: "Indice allegati" } } }, { title: { not: { contains: "Riepiloghi memoria" } } }, { title: { not: { contains: "Manifest archivio" } } }] };

export async function GET() {
  try {
    const [total, pending, extracted] = await Promise.all([
      db.note.count({ where: { tags: { contains: "#chatgpt-archive" } } }),
      db.note.count({ where: pendingWhere }),
      db.note.count({ where: { tags: { contains: "#chatgpt-insight" } } }),
    ]);
    return NextResponse.json({ total, pending, extracted });
  } catch { return NextResponse.json({ error: "Stato analisi non disponibile." }, { status: 500 }); }
}

export async function POST() {
  try {
    const sources = await db.note.findMany({ where: pendingWhere, orderBy: { createdAt: "asc" }, take: 3 });
    if (!sources.length) return NextResponse.json({ processed: 0, extracted: 0, pending: 0, done: true });
    const sourcePayload = sources.map((source, index) => ({ source_index: index, title: source.title, transcript: source.content.slice(0, 10000) }));
    const completion = await openai.chat.completions.create({
      model: "automatic", response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Sei un archivista personale rigoroso. Estrai solo informazioni utili e sostenute dai messaggi [USER]. Ignora consigli, supposizioni e affermazioni scritte dall assistente, a meno che l utente le abbia esplicitamente confermate. Non trasformare domande ipotetiche in fatti personali. Distingui informazioni stabili, obiettivi, interessi, competenze, preferenze, decisioni, progetti, idee e questioni aperte. Le informazioni possono essere datate o superate: non dedurre che siano ancora attuali. Restituisci JSON valido nella forma {\"sources\":[{\"source_index\":0,\"insights\":[{\"category\":\"profile|interest|skill|goal|project|idea|preference|decision|knowledge|open_loop\",\"statement\":\"...\",\"confidence\":\"high|medium|low\",\"evidence\":\"breve citazione fedele del messaggio USER\"}]}]}. Massimo 6 insight per fonte. Se non emerge nulla di affidabile, restituisci un array vuoto. Non inventare." },
        { role: "user", content: JSON.stringify(sourcePayload) },
      ],
    });
    const raw = completion.choices?.[0]?.message?.content;
    if (typeof raw !== "string") throw new Error("Risposta AI vuota.");
    const parsed = JSON.parse(raw);
    const byIndex = new Map<number, any[]>(Array.isArray(parsed.sources) ? parsed.sources.map((item: any) => [Number(item.source_index), Array.isArray(item.insights) ? item.insights : []] as [number, any[]]) : []);
    let extracted = 0;
    for (let index = 0; index < sources.length; index++) {
      const source = sources[index];
      const insights = (byIndex.get(index) || []).filter((item: any) => typeof item.statement === "string" && item.statement.trim() && ["profile","interest","skill","goal","project","idea","preference","decision","knowledge","open_loop"].includes(item.category)).slice(0, 6);
      if (insights.length) {
        const content = ["Informazioni estratte dall archivio ChatGPT. Sono contenuti derivati dall AI, non fatti certificati.", "Fonte originale: " + source.title, "ID nota fonte: " + source.id, "", ...insights.map((item: any, i: number) => [(i + 1) + ". [" + item.category + " · confidenza " + (["high","medium","low"].includes(item.confidence) ? item.confidence : "non specificata") + "] " + item.statement.trim(), "Evidenza USER: " + String(item.evidence || "non fornita").slice(0, 400)].join("\n"))].join("\n");
        const tag = "#chatgpt-insight #derived #source-" + source.id;
        const existing = await db.note.findFirst({ where: { tags: { contains: "#source-" + source.id } }, select: { id: true } });
        if (!existing) {
          const note = await db.note.create({ data: { title: "[Analisi AI] " + source.title.replace("[ChatGPT] ", "").slice(0, 140), content, tags: tag } });
          try { const embedding = await getEmbedding(content); const vectorString = "[" + embedding.join(",") + "]"; await db.$executeRawUnsafe('UPDATE "Note" SET embedding = $1::vector WHERE id = $2', vectorString, note.id); }
          catch { console.warn("Derived archive insight saved without embedding."); }
          extracted += insights.length;
        }
      }
      await db.note.update({ where: { id: source.id }, data: { tags: source.tags + " #chatgpt-analyzed" } });
    }
    const pending = await db.note.count({ where: pendingWhere });
    return NextResponse.json({ processed: sources.length, extracted, pending, done: pending === 0 });
  } catch (error) { console.error("ChatGPT archive analysis failed:", error); return NextResponse.json({ error: "Analisi non riuscita. Le fonti originali restano intatte." }, { status: 500 }); }
}
