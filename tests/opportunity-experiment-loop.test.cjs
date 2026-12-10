const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("opportunity activation validates a current deterministic radar candidate", () => {
  const route = read("src/app/api/intelligence/opportunities/activate/route.ts");
  for (const fragment of ["inputSchema", "key: z.string()", "buildOpportunityCandidates", "La proposta non è più disponibile", "confidence: { in: [\"DECLARED\", \"VERIFIED\", \"MANUAL\"] }"]) {
    assert.ok(route.includes(fragment), "missing validation safeguard: " + fragment);
  }
});

test("activation creates the opportunity, validation project and four tasks atomically", () => {
  const route = read("src/app/api/intelligence/opportunities/activate/route.ts");
  for (const fragment of ["db.$transaction", "tx.opportunity.create", "tx.project.create", "tx.task.createMany", "tx.opportunity.update", "tasksCreated: tasks.length", "isolationLevel: \"Serializable\""]) {
    assert.ok(route.includes(fragment), "missing atomic pipeline step: " + fragment);
  }
  assert.equal((route.match(/title: \"/g) || []).length, 4);
});

test("opportunity experiment blueprint preserves evidence and measurable validation criteria", () => {
  const route = read("src/app/api/intelligence/opportunities/activate/route.ts");
  for (const fragment of ["sourceOpportunityId", "evidenceStrength", "scoreExplanation", "durationDays: 14", "successCriteria", "OPPORTUNITY_VALIDATION_EXPERIMENT"]) {
    assert.ok(route.includes(fragment), "missing traceability or validation criterion: " + fragment);
  }
});

test("activation is deterministic and does not call external AI services", () => {
  const route = read("src/app/api/intelligence/opportunities/activate/route.ts");
  assert.ok(!route.includes("@/lib/openai"));
  assert.ok(!route.includes("openai."));
  assert.ok(!route.includes("fetch("));
  assert.ok(route.includes("Cache-Control"));
});

test("opportunity radar exposes a deliberate one-click experiment action", () => {
  const ui = read("src/components/OpportunityIntelligence.tsx");
  for (const fragment of ['fetch("/api/intelligence/opportunities/activate"', "Avvia esperimento", "startExperiment(item)", "toast.success", "disabled={!!saving||!!activating}"]) {
    assert.ok(ui.includes(fragment), "missing explicit activation UI: " + fragment);
  }
});


test("activation rechecks approved graph edges and persists the exact connection provenance", () => {
  const route = read("src/app/api/intelligence/opportunities/activate/route.ts");
  assert.match(route, /where: \{ approved: true \}/);
  assert.match(route, /relevance: true, approved: true/);
  assert.match(route, /connection: candidate\.connection/);
});
