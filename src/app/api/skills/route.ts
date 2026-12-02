import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  let skills = await db.skill.findMany({ orderBy: { category: "asc" } });
  // Se il DB Ã¨ vuoto, inizializza con le tue competenze dal profilo
  if (skills.length === 0) {
    const defaults = [
      { name: "Python", category: "Programming", currentLevel: 1, targetLevel: 4 },
      { name: "SQL", category: "Programming", currentLevel: 1, targetLevel: 4 },
      { name: "JavaScript", category: "Programming", currentLevel: 1, targetLevel: 3 },
      { name: "Business Analysis", category: "Business", currentLevel: 3, targetLevel: 5 },
      { name: "Product Management", category: "Product", currentLevel: 2, targetLevel: 4 },
      { name: "UX/UI Design", category: "Design", currentLevel: 1, targetLevel: 3 },
      { name: "AI Integration", category: "Tech", currentLevel: 2, targetLevel: 4 },
    ];
    await db.skill.createMany({ data: defaults });
    skills = await db.skill.findMany({ orderBy: { category: "asc" } });
  }
  return NextResponse.json({ items: skills });
}

export async function PUT(req: Request) {
  const { id, currentLevel } = await req.json();
  await db.skill.update({ where: { id }, data: { currentLevel } });
  return NextResponse.json({ ok: true });
}
