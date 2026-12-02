import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const nodes = await db.graphNode.findMany();
  const edges = await db.graphEdge.findMany();
  const opportunities = await db.opportunity.findMany();
  const projects = await db.project.findMany();
  const notes = await db.note.findMany();
  const skills = await db.skill.findMany();
  const messages = await db.message.findMany();
  
  const backup = { exportedAt: new Date(), nodes, edges, opportunities, projects, notes, skills, messages };
  
  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="pog-backup.json"' },
  });
}