import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const itemsSchema = z.object({
  items: z.array(z.object({
    type: z.enum(["INTEREST", "SKILL", "KNOWLEDGE", "PROBLEM", "PROJECT", "GOAL", "CURIOSITY"]),
    label: z.string().trim().min(2).max(160),
    description: z.string().trim().max(600).optional().default(""),
    confidence: z.enum(["HYPOTHESIS", "DECLARED"]).optional().default("HYPOTHESIS"),
  })).min(1).max(10),
});

export async function POST(req: Request) {
  try {
    const parsed = itemsSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "La selezione contiene elementi non validi." }, { status: 400 });
    const existing = await db.graphNode.findMany({ select: { label: true } });
    const labels = new Set(existing.map(n => n.label.toLowerCase()));
    const unique = parsed.data.items.filter(item => {
      const key = item.label.toLowerCase();
      if (labels.has(key)) return false;
      labels.add(key);
      return true;
    });
    const created = await db.graphNode.createMany({
      data: unique.map(item => ({
        type: item.type, label: item.label, description: item.description || null,
        confidence: item.confidence, source: "ai:capture",
      })),
    });
    return NextResponse.json({ ok: true, count: created.count, skippedDuplicates: parsed.data.items.length - unique.length });
  } catch (error) {
    console.error("Capture confirmation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile importare gli elementi selezionati." }, { status: 500 });
  }
}
