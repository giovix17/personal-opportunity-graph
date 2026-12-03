import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const decisionSchema = z.object({
  nodeId: z.string().min(1),
  decision: z.enum(["confirm", "reject"]),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const offsetValue = Number(searchParams.get("offset") || 0);
    const offset = Number.isFinite(offsetValue) ? Math.max(0, Math.min(1000, Math.floor(offsetValue))) : 0;
    const [items, total] = await Promise.all([
      db.graphNode.findMany({
        where: { confidence: "HYPOTHESIS", NOT: { AND: [{ source: { startsWith: "chatgpt-archive:" } }, { type: "KNOWLEDGE" }] } },
        orderBy: { updatedAt: "desc" },
        skip: offset,
        take: 6,
        select: { id: true, type: true, label: true, description: true, source: true, confidence: true, createdAt: true, updatedAt: true },
      }),
      db.graphNode.count({ where: { confidence: "HYPOTHESIS", NOT: { AND: [{ source: { startsWith: "chatgpt-archive:" } }, { type: "KNOWLEDGE" }] } } }),
    ]);
    return NextResponse.json({ items, total, hasMore: total > items.length });
  } catch (error) {
    console.error("Memory review load failed:", error);
    return NextResponse.json({ error: "La revisione della memoria non è al momento disponibile." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const parsed = decisionSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Decisione o elemento non validi." }, { status: 400 });
    const { nodeId, decision } = parsed.data;
    const existing = await db.graphNode.findUnique({ where: { id: nodeId }, select: { id: true, confidence: true, description: true } });
    if (!existing) return NextResponse.json({ error: "Elemento non trovato." }, { status: 404 });
    if (existing.confidence !== "HYPOTHESIS") return NextResponse.json({ error: "Questo elemento è già stato revisionato." }, { status: 409 });

    const marker = decision === "confirm"
      ? "Confermato dall'utente durante la revisione della memoria."
      : "Respinto dall'utente durante la revisione della memoria.";
    const updated = await db.graphNode.update({
      where: { id: nodeId },
      data: {
        confidence: decision === "confirm" ? "DECLARED" : "REJECTED",
        description: [existing.description, marker].filter(Boolean).join("\n\n").slice(0, 2000),
      },
      select: { id: true, confidence: true },
    });
    return NextResponse.json({ ok: true, item: updated });
  } catch (error) {
    console.error("Memory review decision failed:", error);
    return NextResponse.json({ error: "Non è stato possibile salvare la decisione." }, { status: 500 });
  }
}
