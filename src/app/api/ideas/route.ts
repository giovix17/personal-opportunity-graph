import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const ideas = await db.idea.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ ideas });
}

export async function POST(req: Request) {
  const { content } = await req.json();
  const idea = await db.idea.create({ data: { content } });
  return NextResponse.json({ idea });
}

export async function DELETE(req: Request) {
  const { id } = await req.json();
  await db.idea.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}