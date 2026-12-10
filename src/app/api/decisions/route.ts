import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const createSchema = z.object({
  title: z.string().trim().min(3).max(160),
  context: z.string().trim().min(10).max(3000),
  options: z.array(z.string().trim().min(1).max(300)).min(2).max(6),
  chosenOption: z.string().trim().min(1).max(300),
  expectedOutcome: z.string().trim().min(5).max(1200),
  confidence: z.number().int().min(1).max(5).default(3),
  reviewAt: z.string().datetime().nullable().optional(),
}).refine(value => value.options.includes(value.chosenOption), {
  path: ["chosenOption"],
  message: "L'opzione scelta deve essere presente tra le alternative.",
});

const reviewSchema = z.object({
  id: z.string().min(1),
  actualOutcome: z.string().trim().min(3).max(2000),
  learning: z.string().trim().max(2000).optional().default(""),
});

export async function GET() {
  try {
    const items = await db.decisionRecord.findMany({
      orderBy: [{ status: "asc" }, { reviewAt: "asc" }, { updatedAt: "desc" }],
      take: 50,
    });
    return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Decision journal load failed:", error);
    return NextResponse.json({ error: "Diario decisionale temporaneamente non disponibile." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dati della decisione non validi.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  try {
    const value = parsed.data;
    const item = await db.decisionRecord.create({
      data: {
        title: value.title,
        context: value.context,
        options: value.options,
        chosenOption: value.chosenOption,
        expectedOutcome: value.expectedOutcome,
        confidence: value.confidence,
        reviewAt: value.reviewAt ? new Date(value.reviewAt) : null,
      },
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    console.error("Decision creation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile registrare la decisione." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dati della revisione non validi." }, { status: 400 });
  }

  try {
    const value = parsed.data;
    const result = await db.decisionRecord.updateMany({
      where: { id: value.id, status: "OPEN" },
      data: {
        actualOutcome: value.actualOutcome,
        learning: value.learning || null,
        status: "REVIEWED",
        reviewedAt: new Date(),
      },
    });
    if (result.count === 0) {
      const exists = await db.decisionRecord.findUnique({ where: { id: value.id }, select: { id: true } });
      return NextResponse.json(
        { error: exists ? "Questa decisione è già stata revisionata." : "Decisione non trovata." },
        { status: exists ? 409 : 404 },
      );
    }
    const item = await db.decisionRecord.findUnique({ where: { id: value.id } });
    return NextResponse.json({ item });
  } catch (error) {
    console.error("Decision review failed:", error);
    return NextResponse.json({ error: "Non è stato possibile salvare la revisione." }, { status: 500 });
  }
}
