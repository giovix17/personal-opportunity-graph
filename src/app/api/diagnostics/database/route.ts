import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { verifyAuthToken } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const expectedTables = [
  "Note", "GraphNode", "GraphEdge", "Opportunity", "Project", "Task", "Skill",
  "Message", "Idea", "Snapshot", "ThesisSection",
  "MemoryFact", "MemoryEvent", "MemoryRelation", "Contradiction", "DecisionRecord",
  "PrivacyPreference", "AuthRateLimit",
] as const;

const temporalTables = ["MemoryFact", "MemoryEvent", "MemoryRelation", "Contradiction", "DecisionRecord"] as const;

async function hasValidSession(request: Request, secret: string) {
  const cookie = (request.headers.get("cookie") || "")
    .split(";")
    .map(value => value.trim())
    .find(value => value.startsWith("pog_auth="));
  return verifyAuthToken(cookie ? cookie.slice("pog_auth=".length) : undefined, secret);
}

async function countTable(table: string) {
  const rows = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
    'SELECT COUNT(*)::bigint AS count FROM public."' + table + '"'
  );
  return Number(rows[0]?.count || 0);
}

export async function GET(request: Request) {
  const secret = process.env.APP_SECRET;
  if (!secret) return NextResponse.json({ error: "Autenticazione non configurata." }, { status: 503 });
  if (!(await hasValidSession(request, secret))) {
    return NextResponse.json({ error: "Sessione non valida." }, { status: 401 });
  }

  try {
    const tableRows = await db.$queryRawUnsafe<Array<{ table_name: string }>>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name"
    );
    const presentTables = new Set(tableRows.map(row => row.table_name));
    const missingTables = expectedTables.filter(table => !presentTables.has(table));
    const missingTemporalTables = temporalTables.filter(table => !presentTables.has(table));
    const migrationTracking = presentTables.has("_prisma_migrations");

    const tableCounts: Record<string, number> = {};
    for (const table of expectedTables) {
      if (presentTables.has(table)) tableCounts[table] = await countTable(table);
    }

    let archive: Record<string, number> | null = null;
    if (presentTables.has("Note")) {
      const sql = "SELECT " +
        "COUNT(*) FILTER (WHERE tags LIKE '%#chatgpt-archive%' AND title NOT ILIKE '%Indice allegati%' AND title NOT ILIKE '%Riepiloghi memoria%' AND title NOT ILIKE '%Manifest archivio%')::bigint AS conversation_chunks, " +
        "COUNT(*) FILTER (WHERE tags LIKE '%#chatgpt-archive%' AND tags NOT LIKE '%#chatgpt-analyzed%' AND title NOT ILIKE '%Indice allegati%' AND title NOT ILIKE '%Riepiloghi memoria%' AND title NOT ILIKE '%Manifest archivio%')::bigint AS pending_analysis, " +
        "COUNT(*) FILTER (WHERE tags LIKE '%#chatgpt-archive%' AND tags LIKE '%#chatgpt-analyzed%' AND title NOT ILIKE '%Indice allegati%' AND title NOT ILIKE '%Riepiloghi memoria%' AND title NOT ILIKE '%Manifest archivio%')::bigint AS analyzed_chunks, " +
        "COUNT(*) FILTER (WHERE tags LIKE '%#chatgpt-archive%' AND embedding IS NOT NULL AND title NOT ILIKE '%Indice allegati%' AND title NOT ILIKE '%Riepiloghi memoria%' AND title NOT ILIKE '%Manifest archivio%')::bigint AS embedded_chunks, " +
        "COUNT(*) FILTER (WHERE tags LIKE '%#chatgpt-archive%' AND embedding IS NULL AND title NOT ILIKE '%Indice allegati%' AND title NOT ILIKE '%Riepiloghi memoria%' AND title NOT ILIKE '%Manifest archivio%')::bigint AS pending_embeddings, " +
        "COUNT(*) FILTER (WHERE tags LIKE '%#chatgpt-insight%')::bigint AS insight_notes, " +
        "COALESCE(SUM(length(content)) FILTER (WHERE tags LIKE '%#chatgpt-archive%' AND title NOT ILIKE '%Indice allegati%' AND title NOT ILIKE '%Riepiloghi memoria%' AND title NOT ILIKE '%Manifest archivio%'), 0)::bigint AS archive_characters " +
        'FROM public."Note"';
      const rows = await db.$queryRawUnsafe<Array<Record<string, bigint>>>(sql);
      archive = Object.fromEntries(Object.entries(rows[0] || {}).map(([key, value]) => [key, Number(value || 0)]));
    }

    let graph: Record<string, number> | null = null;
    if (presentTables.has("GraphNode")) {
      const rows = await db.$queryRawUnsafe<Array<Record<string, bigint>>>(
        "SELECT COUNT(*)::bigint AS nodes, COUNT(*) FILTER (WHERE confidence IN ('DECLARED', 'VERIFIED', 'MANUAL'))::bigint AS trusted_nodes, COUNT(*) FILTER (WHERE confidence = 'HYPOTHESIS')::bigint AS hypotheses, COUNT(*) FILTER (WHERE confidence = 'REJECTED')::bigint AS rejected_nodes FROM public." + '"GraphNode"'
      );
      graph = Object.fromEntries(Object.entries(rows[0] || {}).map(([key, value]) => [key, Number(value || 0)]));
      if (presentTables.has("GraphEdge")) {
        const edges = await db.$queryRawUnsafe<Array<{ edges: bigint; approved_edges: bigint }>>(
          'SELECT COUNT(*)::bigint AS edges, COUNT(*) FILTER (WHERE approved = true)::bigint AS approved_edges FROM public."GraphEdge"'
        );
        graph.edges = Number(edges[0]?.edges || 0);
        graph.approved_edges = Number(edges[0]?.approved_edges || 0);
      }
    }

    const extensions = await db.$queryRawUnsafe<Array<{ extname: string }>>(
      "SELECT extname FROM pg_extension WHERE extname IN ('vector', 'pg_trgm') ORDER BY extname"
    );
    let target: { host: string; database: string; fingerprint: string } | null = null;
    try {
      const connection = new URL(process.env.DATABASE_URL || "");
      const identity = connection.host + connection.pathname;
      target = {
        host: connection.host,
        database: connection.pathname.startsWith("/") ? connection.pathname.slice(1) : connection.pathname,
        fingerprint: createHash("sha256").update(identity).digest("hex").slice(0, 12),
      };
    } catch { /* do not expose connection details or fail the diagnostic */ }

    return NextResponse.json({
      readOnly: true,
      checkedAt: new Date().toISOString(),
      deploymentContext: process.env.CONTEXT || process.env.VERCEL_ENV || process.env.NODE_ENV || "unknown",
      target,
      tables: { present: [...presentTables], missing: missingTables, missingTemporal: missingTemporalTables },
      migrationTracking,
      extensions: extensions.map(row => row.extname),
      counts: tableCounts,
      archive,
      graph,
      safety: {
        schemaMigrationRequired: missingTables.length > 0 || !migrationTracking,
        temporalMemoryAvailable: missingTemporalTables.length === 0,
        note: "Diagnostica esclusivamente in lettura: nessuna tabella, nota o informazione è stata modificata.",
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Read-only database diagnostic failed:", error);
    return NextResponse.json({ error: "Diagnostica database non disponibile. Nessun dato è stato modificato." }, { status: 500 });
  }
}
