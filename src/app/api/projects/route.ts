import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const updateSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["IDEA", "RESEARCH", "DEVELOPMENT", "COMPLETED"]),
});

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
    await db.project.update({ where: { id: parsed.data.id }, data: { status: parsed.data.status } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Project update failed:", error);
    return NextResponse.json({ error: "Non è stato possibile aggiornare il progetto." }, { status: 500 });
  }
}
