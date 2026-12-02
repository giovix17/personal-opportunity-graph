import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const updateSchema = z.object({ id: z.string().min(1), approved: z.boolean() });
const deleteSchema = z.object({ id: z.string().min(1) });

export async function PUT(req: Request) {
  try {
    const parsed = updateSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Connessione non valida." }, { status: 400 });
    await db.graphEdge.update({ where: { id: parsed.data.id }, data: { approved: parsed.data.approved } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Graph edge update failed:", error);
    return NextResponse.json({ error: "Non è stato possibile aggiornare la connessione." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const parsed = deleteSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Connessione non valida." }, { status: 400 });
    await db.graphEdge.delete({ where: { id: parsed.data.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Graph edge delete failed:", error);
    return NextResponse.json({ error: "Non è stato possibile eliminare la connessione." }, { status: 500 });
  }
}
