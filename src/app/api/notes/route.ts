import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { getEmbedding } from "@/lib/embeddings";
import { withRetry } from "@/lib/retry";

export const dynamic = "force-dynamic";
const noteSchema = z.object({
  title: z.string().trim().min(1).max(180),
  content: z.string().trim().min(1).max(20000),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const noteId = searchParams.get("id");
    if (noteId) {
      if (noteId.length > 128) return NextResponse.json({ error: "Identificativo nota non valido.", items: [] }, { status: 400 });
      const note = await db.note.findUnique({ where: { id: noteId } });
      if (!note) return NextResponse.json({ error: "Nota non trovata.", items: [] }, { status: 404 });
      return NextResponse.json(
        { items: [note], total: 1, hasMore: false, scope: "selected" },
        { headers: { "Cache-Control": "private, no-store, max-age=0" } },
      );
    }
    const scope = searchParams.get("scope") || "all";
    const offsetValue = Number(searchParams.get("offset") || 0);
    const offset = Number.isFinite(offsetValue) ? Math.max(0, Math.min(10000, Math.floor(offsetValue))) : 0;
    const take = 30;
    const where = scope === "archive" ? { tags: { contains: "#chatgpt-archive" } } : scope === "insights" ? { tags: { contains: "#chatgpt-insight" } } : scope === "personal" ? { AND: [{ tags: { not: { contains: "#chatgpt-archive" } } }, { tags: { not: { contains: "#chatgpt-insight" } } }] } : {};
    const [items, total] = await Promise.all([db.note.findMany({ where, orderBy: { createdAt: "desc" }, skip: offset, take }), db.note.count({ where })]);
    return NextResponse.json({ items, total, hasMore: offset + items.length < total, scope });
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
