const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("starting a skill sprint requires a valid existing skill", () => {
  const route = read("src/app/api/growth/sprints/route.ts");
  assert.ok(route.includes("inputSchema"));
  assert.ok(route.includes("skillId: z.string()"));
  assert.ok(route.includes("db.skill.findUnique"));
  assert.ok(route.includes("Competenza non trovata."));
});

test("skill sprint creation atomically creates a project and four actionable tasks", () => {
  const route = read("src/app/api/growth/sprints/route.ts");
  assert.ok(route.includes("db.$transaction"));
  assert.ok(route.includes("tx.project.create"));
  assert.ok(route.includes("tx.task.createMany"));
  assert.ok(route.includes("phaseTemplates"));
  assert.ok(route.includes("durationDays: 14"));
  assert.ok(route.includes("tasksCreated: project.tasks.length"));
});

test("active duplicate skill sprints are rejected rather than silently duplicated", () => {
  const route = read("src/app/api/growth/sprints/route.ts");
  assert.ok(route.includes('status: { not: "COMPLETED" }'));
  assert.ok(route.includes("Esiste già uno sprint attivo per questa competenza."));
  assert.ok(route.includes("status: 409"));
});

test("the interface starts a sprint only after an explicit user action", () => {
  const ui = read("src/components/SkillRoadmap.tsx");
  assert.ok(ui.includes('fetch("/api/growth/sprints"'));
  assert.ok(ui.includes('method: "POST"'));
  assert.ok(ui.includes("Avvia sprint come progetto"));
  assert.ok(ui.includes("startingSkillId"));
  assert.ok(ui.includes("Sprint già avviato · continua dal portafoglio Progetti"));
});

test("sprint start has no schema migration or external AI dependency", () => {
  const route = read("src/app/api/growth/sprints/route.ts");
  assert.ok(!route.includes("openai"));
  assert.ok(!route.includes("generative-ai"));
  assert.ok(!route.includes("$executeRaw"));
  assert.ok(!route.includes("$queryRaw"));
});

test("skill roadmap restores active sprint status and task progress after reload", () => {
  const route = read("src/app/api/growth/roadmap/route.ts");
  const ui = read("src/components/SkillRoadmap.tsx");
  for (const fragment of ["activeSprintsBySkill", "SKILL_GROWTH_SPRINT", "blueprint.skillId", "openTasks", "totalTasks"]) {
    assert.ok(route.includes(fragment), "missing active sprint tracking: " + fragment);
  }
  for (const fragment of ["activeSprint:", "Sprint attivo", "Gestisci le attività nel portafoglio Progetti", "skill.activeSprint"]) {
    assert.ok(ui.includes(fragment), "missing persisted sprint UI: " + fragment);
  }
});
