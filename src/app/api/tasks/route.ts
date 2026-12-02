import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  if (!projectId) return NextResponse.json({ items: [] });
  const tasks = await db.task.findMany({ where: { projectId }, orderBy: { createdAt: "asc" } });
  return NextResponse.json({ items: tasks });
}

export async function POST(req: Request) {
  const { projectId, title } = await req.json();
  const task = await db.task.create({ data: { projectId, title } });
  return NextResponse.json({ task });
}

export async function PUT(req: Request) {
  const { id, completed } = await req.json();
  await db.task.update({ where: { id }, data: { completed } });
  return NextResponse.json({ ok: true });
}