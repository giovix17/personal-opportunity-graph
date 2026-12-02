import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const projects = await db.project.findMany();
  const learning = await db.skill.findMany({ where: { currentLevel: { lt: 5 } } });
  return NextResponse.json({ projects, learning });
}