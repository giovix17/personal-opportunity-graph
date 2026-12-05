import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const contradictions = await db.contradiction.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        factA: { select: { id:true,value:true,status:true,validFrom:true,validTo:true,sourceType:true,sourceId:true,sourceTitle:true,sourceAuthor:true,sourceMessageIndex:true,evidenceExcerpt:true,observedAt:true,contextKey:true } },
        factB: { select: { id:true,value:true,status:true,validFrom:true,validTo:true,sourceType:true,sourceId:true,sourceAuthor:true,sourceMessageIndex:true,evidenceExcerpt:true,observedAt:true,contextKey:true } },
      },
    });
    return NextResponse.json({ contradictions, total: contradictions.length }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Open memory contradictions load failed:", error);
    return NextResponse.json({ error: "Le contraddizioni non sono disponibili. Verifica la migrazione della memoria temporale." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
