import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const snapshots = await db.snapshot.findMany({ orderBy: { createdAt: "asc" } });
  return NextResponse.json({ snapshots });
}

export async function POST() {
  const nodes = await db.graphNode.count();
  const projects = await db.project.count();
  const opportunities = await db.opportunity.count();
  await db.snapshot.create({ data: { nodes, projects, opportunities } });
  return NextResponse.json({ ok: true });
}
