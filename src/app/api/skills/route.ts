import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

export async function GET() {
  try {
    const skills = await db.skill.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] });
    return NextResponse.json({ items: skills });
  } catch (error) {
    console.error("Skills load failed:", error);
    return NextResponse.json({ error: "Competenze temporaneamente non disponibili.", items: [] }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const input = z.object({ id: z.string().min(1), currentLevel: z.number().int().min(1).max(5) }).safeParse(await req.json());
    if (!input.success) return NextResponse.json({ error: "Livello competenza non valido." }, { status: 400 });
    await db.skill.update({ where: { id: input.data.id }, data: { currentLevel: input.data.currentLevel } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Skill update failed:", error);
    return NextResponse.json({ error: "Non è stato possibile aggiornare la competenza." }, { status: 500 });
  }
}