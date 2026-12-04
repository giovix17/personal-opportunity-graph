import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function staleAfterDays() {
  const value = Number(process.env.MEMORY_STALE_AFTER_DAYS || 180);
  return Number.isFinite(value) ? Math.max(30, Math.min(3650, Math.floor(value))) : 180;
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const cutoff = new Date(now.getTime() - staleAfterDays() * 86400000);
    const stale = await db.memoryFact.findMany({
      where: { status: "CONFIRMED", archivedAt: null, validTo: null, lastVerifiedAt: { lt: cutoff } },
      select: { id: true, sourceType: true, sourceId: true, lastVerifiedAt: true },
      take: 500,
    });
    let recorded = 0;
    for (const fact of stale) {
      const recent = await db.memoryEvent.findFirst({
        where: { factId: fact.id, eventType: "stale_detected", occurredAt: { gte: new Date(now.getTime() - 30 * 86400000) } },
        select: { id: true },
      });
      if (recent) continue;
      await db.memoryEvent.create({
        data: {
          factId: fact.id, eventType: "stale_detected", actor: "CRON",
          sourceType: fact.sourceType, sourceId: fact.sourceId,
          metadata: { staleAfterDays: staleAfterDays(), lastVerifiedAt: fact.lastVerifiedAt },
        },
      });
      recorded++;
    }
    return NextResponse.json({ scanned: stale.length, staleEventsRecorded: recorded, staleAfterDays: staleAfterDays(), generatedAt: now.toISOString() });
  } catch (error) {
    console.error("Daily stale-memory job failed:", error);
    return NextResponse.json({ error: "Stale-memory job unavailable." }, { status: 503 });
  }
}
