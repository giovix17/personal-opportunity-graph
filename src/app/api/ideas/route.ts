import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const createSchema = z.object({ content: z.string().trim().min(1).max(5000) });
const deleteSchema = z.object({ id: z.string().min(1) });

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ideas = await db.idea.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
    return NextResponse.json({ ideas });
  } catch (error) {
    console.error("Ideas load failed:", error);
    return NextResponse.json({ error: "Idee temporaneamente non disponibili.", ideas: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "L'idea deve contenere da 1 a 5.000 caratteri." }, { status: 400 });
    const idea = await db.idea.create({ data: parsed.data });
    return NextResponse.json({ idea }, { status: 201 });
  } catch (error) {
    console.error("Idea create failed:", error);
    return NextResponse.json({ error: "Non è stato possibile salvare l'idea." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const parsed = deleteSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Idea non valida." }, { status: 400 });
    await db.idea.delete({ where: { id: parsed.data.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Idea delete failed:", error);
    return NextResponse.json({ error: "Non è stato possibile eliminare l'idea." }, { status: 500 });
  }
}
