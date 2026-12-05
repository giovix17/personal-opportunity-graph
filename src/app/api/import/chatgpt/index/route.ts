import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getEmbedding } from "@/lib/embeddings";

export const runtime = "nodejs";
export const maxDuration = 60;

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [total, pending] = await Promise.all([
      db.note.count({ where: { tags: { contains: "#chatgpt-archive" } } }),
      db.$queryRaw<Array<{ count: bigint }>>`
        SELECT COUNT(*)::bigint AS count FROM "Note"
        WHERE tags LIKE '%#chatgpt-archive%' AND embedding IS NULL
      `,
    ]);
    return NextResponse.json({ total, indexed: total - Number(pending[0]?.count || 0), pending: Number(pending[0]?.count || 0) });
  } catch (error) {
    console.error("ChatGPT archive index status failed:", error);
    return NextResponse.json({ error: "Stato dell'indice non disponibile." }, { status: 500 });
  }
}

export async function POST() {
  try {
    const rows = await db.$queryRaw<Array<{ id: string; title: string; content: string }>>`
      SELECT id, title, content FROM "Note"
      WHERE tags LIKE '%#chatgpt-archive%' AND embedding IS NULL
      ORDER BY "createdAt" ASC
      LIMIT 10
    `;
    let indexed = 0;
    let failed = 0;
    for (const note of rows) {
      try {
        const embedding = await getEmbedding(`${note.title}\n${note.content}`);
        const vectorString = `[${embedding.join(",")}]`;
        await db.$executeRaw`
          UPDATE "Note" SET embedding = ${vectorString}::vector WHERE id = ${note.id} AND embedding IS NULL
        `;
        indexed++;
      } catch (error) {
        failed++;
        console.warn("Could not index imported ChatGPT note:", note.id);
      }
    }
    const pending = await db.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*)::bigint AS count FROM "Note"
      WHERE tags LIKE '%#chatgpt-archive%' AND embedding IS NULL
    `;
    const pendingCount = Number(pending[0]?.count || 0);
    if (pendingCount > 0 && indexed === 0) {
      return NextResponse.json({ error: failed > 0 ? "Nessun elemento indicizzato: il provider di embedding non è disponibile o ha raggiunto il limite gratuito. I dati sono conservati; riprova più tardi." : "Restano elementi da indicizzare ma il lotto non ne ha elaborati.", processed: rows.length, indexed, failed, pending: pendingCount, done: false }, { status: 503 });
    }
    return NextResponse.json({ processed: rows.length, indexed, failed, pending: pendingCount, done: pendingCount === 0 });
  } catch (error) {
    console.error("ChatGPT archive indexing failed:", error);
    return NextResponse.json({ error: "Indicizzazione non riuscita. Puoi riprovare senza duplicare i dati." }, { status: 500 });
  }
}
