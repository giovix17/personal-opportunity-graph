import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const createSchema = z.object({
  title: z.string().trim().min(1).max(160),
  order: z.number().int().min(0).max(10000).default(0),
});
const updateSchema = z.object({
  id: z.string().min(1),
  content: z.string().max(200000),
});
const deleteSchema = z.object({ id: z.string().min(1) });

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sections = await db.thesisSection.findMany({ orderBy: { order: "asc" } });
    return NextResponse.json({ items: sections });
  } catch (error) {
    console.error("Thesis sections load failed:", error);
    return NextResponse.json({ error: "Sezioni tesi temporaneamente non disponibili.", items: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Titolo o ordine della sezione non valido." }, { status: 400 });
    const section = await db.thesisSection.create({ data: parsed.data });
    return NextResponse.json({ section }, { status: 201 });
  } catch (error) {
    console.error("Thesis section create failed:", error);
    return NextResponse.json({ error: "Non è stato possibile creare la sezione." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const parsed = updateSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Contenuto della sezione non valido." }, { status: 400 });
    const { id, content } = parsed.data;
    await db.thesisSection.update({ where: { id }, data: { content } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Thesis section update failed:", error);
    return NextResponse.json({ error: "Non è stato possibile salvare la sezione." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const parsed = deleteSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Sezione non valida." }, { status: 400 });
    await db.thesisSection.delete({ where: { id: parsed.data.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Thesis section delete failed:", error);
    return NextResponse.json({ error: "Non è stato possibile eliminare la sezione." }, { status: 500 });
  }
}
