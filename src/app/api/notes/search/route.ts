import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getEmbedding } from "@/lib/embeddings";

const querySchema = z.object({ query: z.string().trim().min(2).max(500), scope: z.enum(["all", "personal", "archive", "insights"]).default("all") });

export async function POST(req: Request) {
  try {
    const parsed = querySchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ results: [] });
    const query = parsed.data.query;
    const scope = parsed.data.scope;
    let embedding: number[] | null = null;
    try {
      embedding = await getEmbedding(query);
    } catch {
      // Consent may be disabled or the free embedding provider unavailable.
      // Keep keyword search fully usable without sending the query externally.
    }

    if (embedding) {
      const vectorString = `[${embedding.join(",")}]`;
      const results = await db.$queryRaw<Array<{id:string;title:string;content:string;tags:string;score:number}>>`
        SELECT id, title, content, tags,
               1 - (embedding <=> ${vectorString}::vector) as score
        FROM "Note"
        WHERE embedding IS NOT NULL
          AND (
            ${scope} = 'all' OR
            (${scope} = 'archive' AND tags LIKE '%#chatgpt-archive%') OR
            (${scope} = 'insights' AND tags LIKE '%#chatgpt-insight%') OR
            (${scope} = 'personal' AND tags NOT LIKE '%#chatgpt-archive%' AND tags NOT LIKE '%#chatgpt-insight%')
          )
        ORDER BY embedding <=> ${vectorString}::vector
        LIMIT 8;
      `;
      if (results.length) return NextResponse.json({ results, mode: "semantic" });
    }

    // Existing notes without embeddings remain discoverable.
    const keywordResults = await db.note.findMany({
      where: { AND: [scope === "archive" ? { tags: { contains: "#chatgpt-archive" } } : scope === "insights" ? { tags: { contains: "#chatgpt-insight" } } : scope === "personal" ? { AND: [{ tags: { not: { contains: "#chatgpt-archive" } } }, { tags: { not: { contains: "#chatgpt-insight" } } }] } : {}, { OR: [
        { title: { contains: query, mode: "insensitive" } },
        { content: { contains: query, mode: "insensitive" } },
        { tags: { contains: query, mode: "insensitive" } },
      ] }] },
      orderBy: { createdAt: "desc" },
      take: 8,
    });
    return NextResponse.json({ results: keywordResults, mode: "keyword" });
  } catch (error) {
    console.error("Note search failed:", error);
    return NextResponse.json({ error: "Ricerca temporaneamente non disponibile.", results: [] }, { status: 500 });
  }
}
