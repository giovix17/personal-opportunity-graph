import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const MAX_QUERY_LENGTH = 120;
const RESULT_LIMIT = 8;
const privateHeaders = { "Cache-Control": "private, no-store, max-age=0" };

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    if (q.length > MAX_QUERY_LENGTH) {
      return NextResponse.json(
        { error: `La ricerca può contenere al massimo ${MAX_QUERY_LENGTH} caratteri.`, items: [], nodes: [], projects: [], notes: [] },
        { status: 400, headers: privateHeaders },
      );
    }
    if (q.length < 2) {
      return NextResponse.json({ items: [], nodes: [], projects: [], notes: [] }, { headers: privateHeaders });
    }

    // The command palette needs labels and destinations only. Never serialize
    // complete note bodies or unrelated database fields into search responses.
    const [nodes, projects, notes] = await Promise.all([
      db.graphNode.findMany({
        where: {
          label: { contains: q, mode: "insensitive" },
          confidence: { not: "REJECTED" },
          NOT: { AND: [{ source: { startsWith: "chatgpt-archive:" } }, { type: "KNOWLEDGE" }] },
        },
        select: { id: true, label: true, type: true },
        take: RESULT_LIMIT,
        orderBy: { updatedAt: "desc" },
      }),
      db.project.findMany({
        where: { name: { contains: q, mode: "insensitive" } },
        select: { id: true, name: true },
        take: RESULT_LIMIT,
        orderBy: { updatedAt: "desc" },
      }),
      db.note.findMany({
        where: { OR: [{ title: { contains: q, mode: "insensitive" } }, { content: { contains: q, mode: "insensitive" } }] },
        select: { id: true, title: true },
        take: RESULT_LIMIT,
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const items = [
      ...nodes.map(node => ({ id: node.id, label: node.label, type: node.type, section: "graph", kind: "node" })),
      ...projects.map(project => ({ id: project.id, label: project.name, section: "work", kind: "project" })),
      ...notes.map(note => ({ id: note.id, label: note.title, section: "knowledge", kind: "note" })),
    ];
    return NextResponse.json({ items, nodes, projects, notes }, { headers: privateHeaders });
  } catch {
    return NextResponse.json(
      { error: "Ricerca temporaneamente non disponibile", items: [], nodes: [], projects: [], notes: [] },
      { status: 500, headers: privateHeaders },
    );
  }
}
