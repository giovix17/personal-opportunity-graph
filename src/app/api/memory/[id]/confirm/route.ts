import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { confirmedFactPatch, supersededFactPatch } from "@/lib/memory-facts";

export const runtime = "nodejs";

const schema = z.object({
  validFrom: z.string().datetime().optional(),
  contradictionId: z.string().optional(),
  supersedesFactId: z.string().optional(),
});

export async function POST(request: Request, context: { params: { id: string } }) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Dati di conferma non validi." }, { status: 400 });
    const { id } = context.params;
    const fact = await db.memoryFact.findUnique({ where: { id } });
    if (!fact) return NextResponse.json({ error: "Fatto non trovato." }, { status: 404 });
    if (fact.archivedAt || fact.status === "ARCHIVED" || fact.status === "SUPERSEDED") {
      return NextResponse.json({ error: "Un fatto archiviato o superato non può essere riconfermato." }, { status: 409 });
    }

    const now = new Date();
    const requestedValidFrom = parsed.data.validFrom ? new Date(parsed.data.validFrom) : undefined;
    if (requestedValidFrom && requestedValidFrom.getTime() > now.getTime()) {
      return NextResponse.json({ error: "La data di validità non può essere nel futuro." }, { status: 400 });
    }

    if (parsed.data.contradictionId || parsed.data.supersedesFactId) {
      if (!parsed.data.contradictionId || !parsed.data.supersedesFactId || parsed.data.supersedesFactId === id) {
        return NextResponse.json({ error: "Per risolvere una contraddizione seleziona il fatto precedente e la contraddizione." }, { status: 400 });
      }
      const previous = await db.memoryFact.findUnique({ where: { id: parsed.data.supersedesFactId } });
      if (!previous) return NextResponse.json({ error: "Il fatto precedente non esiste." }, { status: 404 });
      const contradiction = await db.contradiction.findFirst({
        where: {
          id: parsed.data.contradictionId, status: "OPEN",
          OR: [
            { factAId: id, factBId: previous.id },
            { factAId: previous.id, factBId: id },
          ],
        },
      });
      if (!contradiction) return NextResponse.json({ error: "La contraddizione non è aperta o non collega i due fatti selezionati." }, { status: 409 });
      if (previous.validTo || previous.archivedAt) return NextResponse.json({ error: "Il fatto precedente non è più attivo." }, { status: 409 });

      const result = await db.$transaction(async tx => {
        const updated = await tx.memoryFact.update({
          where: { id },
          data: {
            ...confirmedFactPatch(now, requestedValidFrom ?? fact.validFrom, fact.confirmedAt),
            supersededById: null,
          },
        });
        const superseded = await tx.memoryFact.update({
          where: { id: previous.id },
          data: supersededFactPatch(now, id),
        });
        await tx.contradiction.update({
          where: { id: contradiction.id },
          data: { status: "RESOLVED", resolution: "MANUAL_CONFIRMATION", resolvedAt: now },
        });
        await tx.memoryEvent.create({
          data: {
            factId: id, eventType: "confirmed", actor: "USER",
            previousState: { status: fact.status, validFrom: fact.validFrom, validTo: fact.validTo },
            nextState: { status: "CONFIRMED", validFrom: requestedValidFrom || now, confirmedAt: now, lastVerifiedAt: now },
            metadata: { contradictionId: contradiction.id, supersedesFactId: previous.id },
          },
        });
        await tx.memoryEvent.create({
          data: {
            factId: previous.id, eventType: "contradicted", actor: "USER",
            previousState: { status: previous.status, validFrom: previous.validFrom, validTo: previous.validTo },
            nextState: { status: "SUPERSEDED", validTo: now, supersededById: id },
            metadata: { contradictionId: contradiction.id, confirmedFactId: id },
          },
        });
        return { fact: updated, superseded, contradictionId: contradiction.id };
      });
      return NextResponse.json({ ok: true, ...result });
    }

    const updated = await db.$transaction(async tx => {
      const result = await tx.memoryFact.update({
        where: { id },
        data: {
          ...confirmedFactPatch(now, requestedValidFrom ?? fact.validFrom, fact.confirmedAt),
          supersededById: null,
        },
      });
      await tx.memoryEvent.create({
        data: {
          factId: id, eventType: "confirmed", actor: "USER",
          previousState: { status: fact.status, validFrom: fact.validFrom, lastVerifiedAt: fact.lastVerifiedAt },
          nextState: { status: "CONFIRMED", validFrom: requestedValidFrom || fact.validFrom || now, confirmedAt: fact.confirmedAt || now, lastVerifiedAt: now },
          metadata: { action: fact.status === "CONFIRMED" ? "reconfirmed" : "confirmed" },
        },
      });
      return result;
    });
    return NextResponse.json({ ok: true, fact: updated });
  } catch (error) {
    console.error("Memory fact confirmation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile confermare il fatto." }, { status: 500 });
  }
}
