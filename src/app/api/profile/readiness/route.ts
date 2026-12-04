import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const TRUSTED = ["DECLARED", "VERIFIED", "MANUAL"];

function clamp(value: number, max: number) {
  return Math.max(0, Math.min(max, value));
}

export async function GET() {
  try {
    const [nodes, edges, opportunities, projects, skills, notes, tasks] = await Promise.all([
      db.graphNode.findMany({ where: { confidence: { in: TRUSTED } }, select: { id: true, type: true } }),
      db.graphEdge.findMany({
        where: {
          approved: true,
          source: { confidence: { in: TRUSTED } },
          target: { confidence: { in: TRUSTED } },
        },
        select: { id: true },
      }),
      db.opportunity.findMany({ select: { linkedNodeIds: true } }),
      db.project.findMany({ select: { id: true, status: true } }),
      db.skill.findMany({ select: { id: true } }),
      db.note.findMany({ select: { id: true } }),
      db.task.findMany({ select: { id: true, completed: true } }),
    ]);

    const categories = new Set(nodes.map(node => node.type));
    const activeProjects = projects.filter(project => !["COMPLETED", "DONE", "ARCHIVED"].includes(project.status.toUpperCase()));
    const completedTasks = tasks.filter(task => task.completed).length;
    const linkedOpportunities = opportunities.filter(opportunity => {
      try {
        const ids = JSON.parse(opportunity.linkedNodeIds || "[]");
        return Array.isArray(ids) && ids.some(id => nodes.some(node => node.id === id));
      } catch {
        return false;
      }
    }).length;

    const dimensions = [
      { id: "profile", label: "Profil personale", detail: "Aggiungi segnali dichiarati in più aree", value: clamp(Math.round(nodes.length / 12 * 100), 100), weight: 25 },
      { id: "breadth", label: "Varietà del profilo", detail: "Collega interessi, competenze e conoscenze", value: clamp(Math.round(categories.size / 5 * 100), 100), weight: 20 },
      { id: "connections", label: "Connessioni confermate", detail: "Conferma relazioni reali tra i tuoi elementi", value: clamp(Math.round(edges.length / 8 * 100), 100), weight: 20 },
      { id: "execution", label: "Capacità di esecuzione", detail: "Trasforma le idee in progetti e attività", value: clamp(Math.round((activeProjects.length / 2) * 65 + (tasks.length ? completedTasks / tasks.length : 0) * 35), 100), weight: 20 },
      { id: "knowledge", label: "Base di conoscenza", detail: "Conserva note e sviluppa competenze", value: clamp(Math.round((notes.length / 5) * 60 + (skills.length / 4) * 40), 100), weight: 15 },
    ];

    const score = Math.round(dimensions.reduce((total, item) => total + item.value * item.weight / 100, 0));
    const next = [...dimensions].filter(item => item.value < 100).sort((a, b) => a.value - b.value)[0] || null;

    return NextResponse.json({
      score,
      level: score >= 80 ? "Ben strutturato" : score >= 55 ? "In evoluzione" : score >= 30 ? "In costruzione" : "Da avviare",
      dimensions,
      counts: {
        trustedSignals: nodes.length,
        categories: categories.size,
        confirmedConnections: edges.length,
        linkedOpportunities,
        activeProjects: activeProjects.length,
        tasks: tasks.length,
        completedTasks,
        skills: skills.length,
        notes: notes.length,
      },
      nextStep: next ? { label: next.label, detail: next.detail } : null,
      generatedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Profile readiness calculation failed:", error);
    return NextResponse.json({ error: "Non è stato possibile calcolare lo stato del profilo." }, { status: 500 });
  }
}
