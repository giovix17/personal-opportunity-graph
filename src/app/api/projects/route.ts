import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const projects = await db.project.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json({ items: projects });
}

export async function PUT(req: Request) {
  try {
    const { id, status } = await req.json();
    await db.project.update({ where: { id }, data: { status } });
    return NextResponse.json({ ok: true });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}