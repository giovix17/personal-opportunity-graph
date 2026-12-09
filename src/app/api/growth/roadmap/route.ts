import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const TRUSTED = ["DECLARED", "VERIFIED", "MANUAL"];

function parseIds(value: string) {
  try {
    const parsed: unknown = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function matchesSkill(text: string, skillName: string) {
  const haystack = normalize(text);
  const name = normalize(skillName).trim();
  if (name.length < 3) return false;
  if (haystack.includes(name)) return true;
  const tokens = name.split(/[^a-z0-9+#.]+/).filter(token => token.length >= 4);
  return tokens.length > 0 && tokens.some(token => haystack.includes(token));
}

export async function GET() {
  try {
    const [skills, projects, opportunities, trustedNodes] = await Promise.all([
      db.skill.findMany({ orderBy: [{ currentLevel: "asc" }, { name: "asc" }] }),
      db.project.findMany({ where: { status: { not: "COMPLETED" } }, orderBy: { updatedAt: "desc" }, take: 30 }),
      db.opportunity.findMany({ where: { status: { not: "REJECTED" } }, orderBy: [{ weightedScore: "desc" }, { updatedAt: "desc" }], take: 40 }),
      db.graphNode.findMany({ where: { confidence: { in: TRUSTED }, type: "SKILL" }, select: { id: true, label: true } }),
    ]);
    const projectIds = projects.map(project => project.id);
    const tasks = projectIds.length ? await db.task.findMany({
      where: { projectId: { in: projectIds } },
      select: { projectId: true, completed: true },
    }) : [];
    const taskCountsByProject = new Map<string, { open: number; total: number }>();
    for (const task of tasks) {
      const counts = taskCountsByProject.get(task.projectId) || { open: 0, total: 0 };
      counts.total += 1;
      if (!task.completed) counts.open += 1;
      taskCountsByProject.set(task.projectId, counts);
    }
    const activeSprintsBySkill = new Map<string, { id: string; name: string; status: string; openTasks: number; totalTasks: number }>();
    for (const project of projects) {
      try {
        const blueprint = JSON.parse(project.blueprint || "{}");
        if (blueprint.kind !== "SKILL_GROWTH_SPRINT" || typeof blueprint.skillId !== "string") continue;
        const counts = taskCountsByProject.get(project.id) || { open: 0, total: 0 };
        if (!activeSprintsBySkill.has(blueprint.skillId)) activeSprintsBySkill.set(blueprint.skillId, {
          id: project.id,
          name: project.name,
          status: project.status,
          openTasks: counts.open,
          totalTasks: counts.total,
        });
      } catch {
        // Legacy or malformed project blueprints are ignored, never treated as active sprints.
      }
    }

    const graphSkillNames = new Set(trustedNodes.map(node => normalize(node.label)));
    const items = skills.map(skill => {
      const linkedProjects = projects.filter(project =>
        matchesSkill(project.name + " " + project.description, skill.name)
      ).map(project => ({
        id: project.id,
        name: project.name,
        status: project.status,
        openTasks: taskCountsByProject.get(project.id)?.open || 0,
        evidence: "Il nome della competenza compare nel titolo o nella descrizione del progetto.",
      }));
      const linkedOpportunities = opportunities.filter(opportunity => {
        const ids = parseIds(opportunity.linkedNodeIds);
        const linkedToConfirmedSkill = ids.some(id => trustedNodes.some(node => node.id === id && normalize(node.label) === normalize(skill.name)));
        return linkedToConfirmedSkill || matchesSkill(
          [opportunity.name, opportunity.description, opportunity.problem || "", opportunity.solution || ""].join(" "),
          skill.name,
        );
      }).map(opportunity => ({
        id: opportunity.id,
        name: opportunity.name,
        status: opportunity.status,
        weightedScore: opportunity.weightedScore,
        evidence: "Associazione testuale o collegamento a una competenza confermata nel grafo; da verificare.",
      }));
      const gap = Math.max(0, skill.targetLevel - skill.currentLevel);
      const priorityScore = Math.min(100, gap * 20 + Math.min(linkedProjects.length, 2) * 15 + Math.min(linkedOpportunities.length, 2) * 10);
      const reasons = [
        gap > 0 ? `Gap dichiarato: ${gap} ${gap === 1 ? "livello" : "livelli"} rispetto al tuo obiettivo.` : "Hai già raggiunto il livello obiettivo che hai indicato.",
        linkedProjects.length ? `Collegata a ${linkedProjects.length} progetti attivi.` : "",
        linkedOpportunities.length ? `Collegata a ${linkedOpportunities.length} opportunità registrate.` : "",
        graphSkillNames.has(normalize(skill.name)) ? "Presente anche tra le competenze confermate del grafo." : "",
      ].filter(Boolean);
      return {
        id: skill.id,
        name: skill.name,
        category: skill.category,
        currentLevel: skill.currentLevel,
        targetLevel: skill.targetLevel,
        gap,
        priorityScore,
        linkedProjects,
        linkedOpportunities,
        reasons,
        recommendation: gap === 0
          ? "Valuta un progetto pratico per consolidare la competenza o aggiorna il livello obiettivo."
          : linkedProjects.length
            ? "Usa il progetto collegato come laboratorio pratico e definisci un risultato verificabile."
            : linkedOpportunities.length
              ? "Verifica se questa competenza è davvero necessaria per l'opportunità prima di investirci tempo."
              : "Definisci un piccolo esercizio pratico e misura nuovamente il livello dopo averlo completato.",
      };
    }).sort((a, b) => b.priorityScore - a.priorityScore || b.gap - a.gap || a.name.localeCompare(b.name));

    return NextResponse.json({
      items,
      summary: {
        skillsTracked: skills.length,
        skillsWithGap: items.filter(item => item.gap > 0).length,
        skillsLinkedToProjects: items.filter(item => item.linkedProjects.length > 0).length,
        skillsLinkedToOpportunities: items.filter(item => item.linkedOpportunities.length > 0).length,
      },
      methodology: "Priorità deterministiche basate sui livelli dichiarati e su corrispondenze esplicite nei dati. Le associazioni automatiche sono indizi da verificare, non prove di competenza.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Skill roadmap load failed:", error);
    return NextResponse.json({ error: "La mappa delle competenze non è temporaneamente disponibile.", items: [] }, { status: 500 });
  }
}
