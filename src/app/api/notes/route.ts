import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { getEmbedding } from "@/lib/embeddings";
import { withRetry } from "@/lib/retry";

export async function GET() {
  const notes = await db.note.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ items: notes });
}

export async function POST(req: Request) {
  const { title, content } = await req.json();
  try {
    // 1. Genera Tag automatici
    const tagCompletion = await withRetry(() => openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: `Genera 3 tag per questa nota. Rispondi in JSON: {"tags": ["#tag1", "#tag2", "#tag3"]}` }, { role: "user", content: `${title}: ${content}` }],
    }));
    const parsedTags = JSON.parse(tagCompletion.choices[0].message.content || '{"tags":[]}').tags.join(" ");

    // 2. Calcola Embedding
    const embeddingArr = await getEmbedding(`${title} ${content}`);
    const vectorString = `[${embeddingArr.join(",")}]`;

    // 3. Salva la nota senza il campo vettoriale (Prisma non lo permette in create)
    const note = await db.note.create({ 
      data: { 
        title, 
        content, 
        tags: parsedTags 
      } 
    });

    // 4. Aggiorna la colonna vettoriale con una query raw nativa
    await db.$executeRaw`
      UPDATE "Note" 
      SET "embedding" = ${vectorString}::vector 
      WHERE id = ${note.id}
    `;

    return NextResponse.json({ note });
  } catch (e) {
    const note = await db.note.create({ data: { title, content, tags: "#auto" } });
    return NextResponse.json({ note });
  }
}