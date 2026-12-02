import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const nodes = await db.graphNode.findMany({ orderBy: { createdAt: "desc" } });
  const edges = await db.graphEdge.findMany();
  return NextResponse.json({ nodes, edges });
}

export async function POST(req: Request) {
  const body = await req.json();
  const node = await db.graphNode.create({
    data: {
      type: body.type || "INTEREST",
      label: body.label,
      description: body.description || null,
      source: "manual",
      confidence: "DECLARED",
    },
  });
  return NextResponse.json({ node });
}

export async function PUT(req: Request) {
  const { id, x, y } = await req.json();
  await db.graphNode.update({ where: { id }, data: { x, y } });
  return NextResponse.json({ ok: true });
}