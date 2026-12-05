import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    if (q.length < 2) return NextResponse.json({ items: [], nodes: [], projects: [], notes: [] });

    const [nodes, projects, notes] = await Promise.all([
      db.graphNode.findMany({ where: { label: { contains: q, mode: "insensitive" } }, take: 8, orderBy: { updatedAt: "desc" } }),
      db.project.findMany({ where: { name: { contains: q, mode: "insensitive" } }, take: 8, orderBy: { updatedAt: "desc" } }),
      db.note.findMany({ where: { OR: [{ title: { contains: q, mode: "insensitive" } }, { content: { contains: q, mode: "insensitive" } }] }, take: 8, orderBy: { createdAt: "desc" } }),
    ]);

    const items = [
      ...nodes.map(node => ({ id: node.id, label: node.label, type: node.type, section: "graph", kind: "Conoscenza" })),
      ...projects.map(project => ({ id: project.id, label: project.name, section: "projects", kind: "Progetto" })),
      ...notes.map(note => ({ id: note.id, label: note.title, section: "knowledge", kind: "Nota" })),
    ];
    return NextResponse.json({ items, nodes, projects, notes });
  } catch {
    return NextResponse.json({ error: "Ricerca temporaneamente non disponibile", items: [], nodes: [], projects: [], notes: [] }, { status: 500 });
  }
}
