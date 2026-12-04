import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { PERSONAL_NOTE_WHERE } from "@/lib/note-filters";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [nodes, edges, skills, projects, opportunities, notes, ideas, tasks] = await Promise.all([
      db.graphNode.findMany({ orderBy: { updatedAt: "desc" }, take: 250 }),
      db.graphEdge.findMany({ where: { source: { confidence: { not: "REJECTED" } }, target: { confidence: { not: "REJECTED" } } }, take: 500 }),
      db.skill.findMany({ orderBy: { currentLevel: "asc" }, take: 100 }),
      db.project.findMany({ where: { status: { not: "COMPLETED" } }, orderBy: { updatedAt: "desc" }, take: 50 }),
      db.opportunity.findMany({ where: { status: "NEW" }, orderBy: { weightedScore: "desc" }, take: 50 }),
      db.note.findMany({ where: PERSONAL_NOTE_WHERE, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, title: true, tags: true, createdAt: true } }),
      db.idea.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, content: true, createdAt: true } }),
      db.task.findMany({ where: { completed: false }, take: 200, select: { id: true, title: true, projectId: true } }),
    ]);

    const activeNodes = nodes.filter(node => node.confidence !== "REJECTED");
    const counts = activeNodes.reduce<Record<string, number>>((acc, node) => {
      acc[node.type] = (acc[node.type] || 0) + 1;
      return acc;
    }, {});
    const declared = activeNodes.filter(node => ["DECLARED", "VERIFIED", "MANUAL"].includes(node.confidence));
    const inferred = activeNodes.filter(node => !["DECLARED", "VERIFIED", "MANUAL"].includes(node.confidence));
    const skillGaps = skills
      .filter(skill => skill.targetLevel > skill.currentLevel)
      .map(skill => ({ id: skill.id, name: skill.name, category: skill.category, currentLevel: skill.currentLevel, targetLevel: skill.targetLevel, gap: skill.targetLevel - skill.currentLevel }))
      .sort((a, b) => b.gap - a.gap)
      .slice(0, 5);
    const topInterests = activeNodes.filter(node => ["INTEREST", "CURIOSITY", "KNOWLEDGE"].includes(node.type) && ["DECLARED", "VERIFIED", "MANUAL"].includes(node.confidence)).slice(0, 8)
      .map(node => ({ id: node.id, type: node.type, label: node.label, confidence: node.confidence, source: node.source }));
    const recentActivity = [
      ...notes.slice(0, 5).map(note => ({ type: "note", title: note.title, createdAt: note.createdAt })),
      ...ideas.slice(0, 5).map(idea => ({ type: "idea", title: idea.content.slice(0, 90), createdAt: idea.createdAt })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 6)
      .map(item => ({ ...item, createdAt: item.createdAt.toISOString() }));

    return NextResponse.json({
      profile: {
        completeness: Math.min(100, Math.round((activeNodes.length / 20) * 55 + (skills.length / 8) * 20 + (notes.length / 10) * 15 + (projects.length / 3) * 10)),
        counts,
        totals: { nodes: activeNodes.length, declared: declared.length, inferred: inferred.length, connections: edges.length, skills: skills.length, activeProjects: projects.length, openOpportunities: opportunities.length, notes: notes.length, ideas: ideas.length, openTasks: tasks.length },
        topInterests,
        skillGaps,
        activeProjects: projects.slice(0, 4).map(project => ({ id: project.id, name: project.name, status: project.status })),
        topOpportunities: opportunities.slice(0, 3).map(item => ({ id: item.id, name: item.name, weightedScore: item.weightedScore })),
        recentActivity,
        quality: {
          declaredRatio: activeNodes.length ? Math.round((declared.length / activeNodes.length) * 100) : 0,
          hasEnoughData: activeNodes.length >= 5 || skills.length >= 3 || notes.length >= 5,
        },
      },
    });
  } catch (error) {
    console.error("Profile intelligence failed:", error);
    return NextResponse.json({ error: "Non è stato possibile elaborare il profilo." }, { status: 500 });
  }
}
