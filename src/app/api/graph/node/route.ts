import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const updateSchema = z.object({
  id: z.string().trim().min(1).max(128),
  label: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).optional().default(""),
});
const deleteSchema = z.object({ id: z.string().trim().min(1).max(128) });

export async function PUT(req: Request) {
  try {
    const parsed = updateSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Dati del nodo non validi." }, { status: 400 });
    const { id, label, description } = parsed.data;
    const result = await db.graphNode.updateMany({ where: { id }, data: { label, description: description || null } });
    if (result.count === 0) return NextResponse.json({ error: "Nodo non trovato." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Graph node update failed:", error);
    return NextResponse.json({ error: "Non è stato possibile aggiornare il nodo." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const parsed = deleteSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Nodo non valido." }, { status: 400 });
    const result = await db.graphNode.deleteMany({ where: { id: parsed.data.id } });
    if (result.count === 0) return NextResponse.json({ error: "Nodo non trovato." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Graph node delete failed:", error);
    return NextResponse.json({ error: "Non è stato possibile eliminare il nodo." }, { status: 500 });
  }
}
