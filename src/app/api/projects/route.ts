import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const updateSchema = z.object({
  id: z.string().trim().min(1).max(128),
  status: z.enum(["IDEA", "RESEARCH", "DEVELOPMENT", "COMPLETED"]),
});

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const projects = await db.project.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json({ items: projects });
  } catch (error) {
    console.error("Projects load failed:", error);
    return NextResponse.json({ error: "Progetti temporaneamente non disponibili.", items: [] }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const parsed = updateSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Stato o progetto non valido." }, { status: 400 });

    const project = await db.project.findUnique({ where: { id: parsed.data.id }, select: { id: true, status: true } });
    if (!project) return NextResponse.json({ error: "Progetto non trovato." }, { status: 404 });

    if (parsed.data.status === "COMPLETED" && project.status !== "COMPLETED") {
      const openTasks = await db.task.count({ where: { projectId: project.id, completed: false } });
      if (openTasks > 0) {
        return NextResponse.json({
          error: `Completa prima le ${openTasks} attività ancora aperte oppure riaprile e poi completa il progetto.`,
          openTasks,
        }, { status: 409 });
      }
    }

    const result = await db.project.updateMany({ where: { id: project.id }, data: { status: parsed.data.status } });
    if (result.count === 0) return NextResponse.json({ error: "Progetto non trovato." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Project update failed:", error);
    return NextResponse.json({ error: "Non è stato possibile aggiornare il progetto." }, { status: 500 });
  }
}
