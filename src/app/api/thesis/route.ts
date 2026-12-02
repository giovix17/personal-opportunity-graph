import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const sections = await db.thesisSection.findMany({ orderBy: { order: "asc" } });
  return NextResponse.json({ items: sections });
}

export async function POST(req: Request) {
  const { title, order } = await req.json();
  const section = await db.thesisSection.create({ data: { title, order } });
  return NextResponse.json({ section });
}

export async function PUT(req: Request) {
  const { id, content } = await req.json();
  await db.thesisSection.update({ where: { id }, data: { content } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { id } = await req.json();
  await db.thesisSection.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}