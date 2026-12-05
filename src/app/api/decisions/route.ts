import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().trim().min(3).max(140),
  context: z.string().trim().min(12).max(3000),
  options: z.array(z.string().trim().min(1).max(240)).min(2).max(6),
  chosenOption: z.string().trim().min(1).max(240),
  expectedOutcome: z.string().trim().min(8).max(1200),
  confidence: z.number().int().min(1).max(5).default(3),
  reviewAt: z.string().datetime().optional().nullable(),
}).superRefine((value, ctx) => {
  if (!value.options.includes(value.chosenOption)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["chosenOption"], message: "La scelta deve corrispondere a una delle opzioni." });
  }
  if (new Set(value.options.map(option => option.toLocaleLowerCase("it-IT"))).size !== value.options.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["options"], message: "Le opzioni devono essere univoche." });
  }
});

const reviewSchema = z.object({
  id: z.string().min(1),
  actualOutcome: z.string().trim().min(2).max(2000),
  learning: z.string().trim().min(2).max(2000),
});

export async function GET() {
  try {
    const items = await db.decisionRecord.findMany({
      orderBy: [{ status: "asc" }, { reviewAt: "asc" }, { createdAt: "desc" }],
      take: 100,
    });
    const now = Date.now();
    return NextResponse.json({
      items: items.map(item => ({
        ...item,
        reviewDue: item.status === "OPEN" && item.reviewAt !== null && item.reviewAt.getTime() <= now,
        options: Array.isArray(item.options) ? item.options : [],
      })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Decision records load failed:", error);
    return NextResponse.json({ error: "Registro decisionale temporaneamente non disponibile." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: Request) {
  try {
    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Decisione non valida." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const data = parsed.data;
    const item = await db.decisionRecord.create({
      data: {
        title: data.title,
        context: data.context,
        options: data.options,
        chosenOption: data.chosenOption,
        expectedOutcome: data.expectedOutcome,
        confidence: data.confidence,
        reviewAt: data.reviewAt ? new Date(data.reviewAt) : null,
      },
    });
    return NextResponse.json({ item: { ...item, reviewDue: false, options: data.options } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Decision record creation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile registrare la decisione." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export async function PATCH(request: Request) {
  try {
    const parsed = reviewSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Revisione non valida." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const item = await db.decisionRecord.update({
      where: { id: parsed.data.id },
      data: {
        actualOutcome: parsed.data.actualOutcome,
        learning: parsed.data.learning,
        status: "REVIEWED",
        reviewedAt: new Date(),
      },
    });
    return NextResponse.json({ item }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Decision review failed:", error);
    return NextResponse.json({ error: "Non è stato possibile salvare la revisione." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
