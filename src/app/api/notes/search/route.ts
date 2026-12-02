import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getEmbedding, cosineSimilarity } from "@/lib/embeddings";

export async function POST(req: Request) {
  try {
    const { query } = await req.json();
    if (!query) return NextResponse.json({ results: [] });

    const queryEmbedding = await getEmbedding(query);
    const notes = await db.note.findMany();

    const scoredNotes = notes.map(note => {
      if (!note.embedding) return { ...note, score: 0 };
      const noteEmbedding = JSON.parse(note.embedding);
      const score = cosineSimilarity(queryEmbedding, noteEmbedding);
      return { ...note, score };
    });

    const results = scoredNotes.filter(n => n.score > 0.3).sort((a, b) => b.score - a.score).slice(0, 5);
    return NextResponse.json({ results });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}