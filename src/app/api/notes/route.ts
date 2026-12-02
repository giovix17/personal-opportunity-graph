import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { getEmbedding } from "@/lib/embeddings";
import { withRetry } from "@/lib/retry";

const noteSchema = z.object({
  title: z.string().trim().min(1).max(180),
  content: z.string().trim().min(1).max(20000),
});

export async function GET() {
  try {
    const notes = await db.note.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
    return NextResponse.json({ items: notes });
  } catch (error) {
    console.error("Notes load failed:", error);
    return NextResponse.json({ error: "Note temporaneamente non disponibili.", items: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const parsed = noteSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Titolo e contenuto sono obbligatori. Il contenuto può contenere fino a 20.000 caratteri." }, { status: 400 });
    const { title, content } = parsed.data;

    let tags = "#non-classificata";
    try {
      const tagCompletion = await withRetry(() => openai.chat.completions.create({
        model: "automatic",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Genera 3 tag brevi e specifici per questa nota. Restituisci SOLO JSON: {\"tags\":[\"#tag1\",\"#tag2\",\"#tag3\"]}. Niente spazi nei tag." },
          { role: "user", content: `${title}: ${content}` },
        ],
      }));
      const raw = JSON.parse(tagCompletion.choices?.[0]?.message?.content || "{}");
      if (Array.isArray(raw.tags)) tags = raw.tags.slice(0, 3).map((tag: unknown) => String(tag).replace(/[^\p{L}\p{N}_#-]/gu, "").slice(0, 32)).filter(Boolean).join(" ") || tags;
    } catch (error) {
      console.warn("Automatic note tagging unavailable; saving without AI tags.");
    }

    // Create exactly once: an embedding failure must never create a duplicate note.
    const note = await db.note.create({ data: { title, content, tags } });
    try {
      const embedding = await getEmbedding(`${title}\n${content}`);
      const vectorString = `[${embedding.join(",")}]`;
      await db.$executeRaw`
        UPDATE "Note" SET "embedding" = ${vectorString}::vector WHERE id = ${note.id}
      `;
    } catch (error) {
      console.warn("Note saved without semantic embedding; it remains available in keyword search.", error);
    }
    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    console.error("Note create failed:", error);
    return NextResponse.json({ error: "Non è stato possibile salvare la nota." }, { status: 500 });
  }
}
