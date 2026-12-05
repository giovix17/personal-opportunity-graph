import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const createSchema = z.object({
  projectId: z.string().trim().min(1).max(128),
  title: z.string().trim().min(1).max(240),
});
const updateSchema = z.object({
  id: z.string().trim().min(1).max(128),
  completed: z.boolean(),
});

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId")?.trim();
    if (!projectId) return NextResponse.json({ items: [] });
    if (projectId.length > 128) return NextResponse.json({ error: "Progetto non valido." }, { status: 400 });

    const project = await db.project.findUnique({ where: { id: projectId }, select: { id: true } });
    if (!project) return NextResponse.json({ error: "Progetto non trovato.", items: [] }, { status: 404 });

    const tasks = await db.task.findMany({ where: { projectId }, orderBy: [{ completed: "asc" }, { createdAt: "asc" }] });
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

    const project = await db.project.findUnique({ where: { id: parsed.data.projectId }, select: { id: true, status: true } });
    if (!project) return NextResponse.json({ error: "Il progetto selezionato non esiste." }, { status: 404 });
    if (project.status === "COMPLETED") return NextResponse.json({ error: "Non puoi aggiungere attività a un progetto completato. Riattivalo prima." }, { status: 409 });

    const task = await db.task.create({ data: parsed.data });
    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error("Task create failed:", error);
    return NextResponse.json({ error: "Non è stato possibile creare l’attività." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const parsed = updateSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Aggiornamento attività non valido." }, { status: 400 });

    const result = await db.task.updateMany({ where: { id: parsed.data.id }, data: { completed: parsed.data.completed } });
    if (result.count === 0) return NextResponse.json({ error: "Attività non trovata." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Task update failed:", error);
    return NextResponse.json({ error: "Non è stato possibile aggiornare l’attività." }, { status: 500 });
  }
}
