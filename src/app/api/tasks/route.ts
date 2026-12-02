import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const createSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(1).max(240),
});
const updateSchema = z.object({
  id: z.string().min(1),
  completed: z.boolean(),
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    if (!projectId) return NextResponse.json({ items: [] });
    const tasks = await db.task.findMany({ where: { projectId }, orderBy: { createdAt: "asc" } });
    return NextResponse.json({ items: tasks });
  } catch (error) {
    console.error("Tasks load failed:", error);
    return NextResponse.json({ error: "Attività temporaneamente non disponibili.", items: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Titolo o progetto non valido." }, { status: 400 });
    const task = await db.task.create({ data: parsed.data });
    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error("Task create failed:", error);
    return NextResponse.json({ error: "Non è stato possibile creare l'attività." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const parsed = updateSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Aggiornamento attività non valido." }, { status: 400 });
    await db.task.update({ where: { id: parsed.data.id }, data: { completed: parsed.data.completed } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Task update failed:", error);
    return NextResponse.json({ error: "Non è stato possibile aggiornare l'attività." }, { status: 500 });
  }
}
