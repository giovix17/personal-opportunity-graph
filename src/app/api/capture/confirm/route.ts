import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  const { items } = await req.json();
  if (!Array.isArray(items)) return NextResponse.json({ error: "items required" }, { status: 400 });
  for (const it of items) {
    await db.graphNode.create({
      data: {
        type: it.type, label: it.label, description: it.description || null,
        confidence: it.confidence || "HYPOTHESIS", source: "ai:capture",
      },
    });
  }
  return NextResponse.json({ ok: true, count: items.length });
}
