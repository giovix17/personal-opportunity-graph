import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const nodeSchema = z.object({
  type: z.enum(["INTEREST", "SKILL", "KNOWLEDGE", "PROBLEM", "PROJECT", "OPPORTUNITY", "GOAL", "CURIOSITY"]),
  label: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).optional().default(""),
});
const positionSchema = z.object({
  id: z.string().trim().min(1).max(128),
  x: z.number().finite().min(-100000).max(100000),
  y: z.number().finite().min(-100000).max(100000),
});

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [nodes, edges] = await Promise.all([
      db.graphNode.findMany({ where: { confidence: { not: "REJECTED" }, NOT: { AND: [{ source: { startsWith: "chatgpt-archive:" } }, { type: "KNOWLEDGE" }] } }, orderBy: { updatedAt: "desc" } }),
      db.graphEdge.findMany({ where: { source: { confidence: { not: "REJECTED" }, NOT: { AND: [{ source: { startsWith: "chatgpt-archive:" } }, { type: "KNOWLEDGE" }] } }, target: { confidence: { not: "REJECTED" }, NOT: { AND: [{ source: { startsWith: "chatgpt-archive:" } }, { type: "KNOWLEDGE" }] } } }, orderBy: { createdAt: "desc" } }),
    ]);
    return NextResponse.json({ nodes, edges });
  } catch (error) {
    console.error("Graph load failed:", error);
    return NextResponse.json({ error: "Grafo temporaneamente non disponibile.", nodes: [], edges: [] }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const parsed = nodeSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Inserisci un nome valido e scegli una categoria." }, { status: 400 });
    const node = await db.graphNode.create({
      data: { ...parsed.data, description: parsed.data.description || null, source: "manual", confidence: "DECLARED" },
    });
    return NextResponse.json({ node }, { status: 201 });
  } catch (error) {
    console.error("Graph node create failed:", error);
    return NextResponse.json({ error: "Non è stato possibile aggiungere il nodo." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const parsed = positionSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Posizione del nodo non valida." }, { status: 400 });
    const { id, x, y } = parsed.data;
    const result = await db.graphNode.updateMany({ where: { id }, data: { x, y } });
    if (result.count === 0) return NextResponse.json({ error: "Nodo non trovato." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Graph node position update failed:", error);
    return NextResponse.json({ error: "Non è stato possibile salvare la posizione." }, { status: 500 });
  }
}
