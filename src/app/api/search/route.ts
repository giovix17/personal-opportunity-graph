import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.toLowerCase() || "";
  if (!q || q.length < 2) return NextResponse.json({ nodes: [], projects: [], notes: [] });

  const nodes = await db.graphNode.findMany({ where: { label: { contains: q } }, take: 5 });
  const projects = await db.project.findMany({ where: { name: { contains: q } }, take: 5 });
  const notes = await db.note.findMany({ where: { title: { contains: q } }, take: 5 });
  
  return NextResponse.json({ nodes, projects, notes });
}