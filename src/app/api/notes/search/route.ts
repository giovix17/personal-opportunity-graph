import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getEmbedding } from "@/lib/embeddings";

export async function POST(req: Request) {
  try {
    const { query } = await req.json();
    if (!query) return NextResponse.json({ results: [] });

    const queryEmbedding = await getEmbedding(query);
    const vectorString = `[${queryEmbedding.join(",")}]`;

    // Query nativa Postgres per similarità del coseno (<=>)
    const results = await db.$queryRaw`
      SELECT id, title, content, tags, 
             1 - (embedding <=> ${vectorString}::vector) as score
      FROM "Note"
      WHERE embedding IS NOT NULL
      ORDER BY embedding <=> ${vectorString}::vector
      LIMIT 5;
    `;

    return NextResponse.json({ results });
  } catch (e: any) { 
    console.error("Vector Search Error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 }); 
  }
}