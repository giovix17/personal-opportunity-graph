import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

export const runtime = "nodejs";

const querySchema = z.object({
  take: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).optional(),
});

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    take: searchParams.get("take") ?? undefined,
    cursor: searchParams.get("cursor") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Parametri della cronologia non validi." }, { status: 400 });
  }

  try {
    const { take, cursor } = parsed.data;
    const events = await db.memoryEvent.findMany({
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      take,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        fact: {
          select: { id: true, subjectKey: true, propertyKey: true, value: true, status: true },
        },
      },
    });
    return NextResponse.json({
      events,
      nextCursor: events.length === take ? events[events.length - 1]?.id ?? null : null,
      count: events.length,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Memory event history load failed:", error);
    return NextResponse.json({ error: "Cronologia della memoria non disponibile." }, { status: 503 });
  }
}
