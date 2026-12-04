import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

function staleAfterDays() {
  const value = Number(process.env.MEMORY_STALE_AFTER_DAYS || 180);
  return Number.isFinite(value) ? Math.max(30, Math.min(3650, Math.floor(value))) : 180;
}

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const days = staleAfterDays();
    const cutoff = new Date(Date.now() - days * 86400000);
    const facts = await db.memoryFact.findMany({
      where: {
        status: "CONFIRMED", archivedAt: null, validTo: null,
        lastVerifiedAt: { lt: cutoff },
      },
      orderBy: { lastVerifiedAt: "asc" },
      take: 200,
      select: {
        id: true, subjectKey: true, propertyKey: true, value: true, contextKey: true,
        validFrom: true, validTo: true, observedAt: true, confirmedAt: true,
        lastVerifiedAt: true, sourceType: true, sourceId: true, confidence: true,
      },
    });
    const now = Date.now();
    const stale = facts.map(fact => ({
      ...fact,
      ageDays: fact.lastVerifiedAt ? Math.max(0, Math.floor((now - fact.lastVerifiedAt.getTime()) / 86400000)) : null,
    }));
    return NextResponse.json({ items: stale, total: stale.length, staleAfterDays: days }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Stale memory load failed:", error);
    return NextResponse.json({ error: "Le informazioni da riconfermare non sono disponibili. Verifica la migrazione della memoria temporale." }, { status: 503 });
  }
}

const archiveSchema = z.object({ factId: z.string().min(1), reason: z.string().trim().max(500).optional() });

export async function POST(request: Request) {
  try {
    const parsed = archiveSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Richiesta di archiviazione non valida." }, { status: 400 });
    const fact = await db.memoryFact.findUnique({ where: { id: parsed.data.factId } });
    if (!fact) return NextResponse.json({ error: "Fatto non trovato." }, { status: 404 });
    if (fact.archivedAt || fact.status === "ARCHIVED") return NextResponse.json({ error: "Il fatto è già archiviato." }, { status: 409 });
    const now = new Date();
    const result = await db.$transaction(async tx => {
      const updated = await tx.memoryFact.update({
        where: { id: fact.id },
        data: { archivedAt: now, archivedReason: parsed.data.reason || "Archiviato manualmente dall'utente.", status: "ARCHIVED" },
      });
      await tx.memoryEvent.create({
        data: {
          factId: fact.id, eventType: "archived", actor: "USER",
          previousState: { status: fact.status, archivedAt: fact.archivedAt },
          nextState: { status: "ARCHIVED", archivedAt: now, reason: parsed.data.reason || null },
        },
      });
      return updated;
    });
    return NextResponse.json({ ok: true, fact: result });
  } catch (error) {
    console.error("Memory fact archive failed:", error);
    return NextResponse.json({ error: "Non è stato possibile archiviare il fatto." }, { status: 500 });
  }
}
