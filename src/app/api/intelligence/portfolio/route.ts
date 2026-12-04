import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildPortfolioIntelligence } from "@/lib/portfolio-intelligence";

export const runtime = "nodejs";

export async function GET() {
  try {
    const [projects, tasks] = await Promise.all([
      db.project.findMany({
        select: { id: true, name: true, status: true, blueprint: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
      db.task.findMany({
        select: { id: true, projectId: true, title: true, completed: true, createdAt: true },
        orderBy: { createdAt: "asc" },
        take: 1000,
      }),
    ]);
    return NextResponse.json(buildPortfolioIntelligence(projects, tasks), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Portfolio intelligence failed:", error);
    return NextResponse.json({ error: "Analisi del portafoglio non disponibile." }, { status: 503 });
  }
}
