import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// These handlers read live user data and must never run during static prerendering.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const projects = await db.project.findMany();
  const learning = await db.skill.findMany({ where: { currentLevel: { lt: 5 } } });
  return NextResponse.json({ projects, learning });
}
