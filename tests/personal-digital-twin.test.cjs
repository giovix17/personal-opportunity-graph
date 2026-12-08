const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("digital twin uses only active confirmed canonical facts and trusted graph signals", () => {
  const route = read("src/app/api/intelligence/digital-twin/route.ts");
  for (const fragment of ['status: "CONFIRMED"', "archivedAt: null", "supersededById: null", "trustedGraphConfidence", 'confidence: "HYPOTHESIS"', 'Cache-Control']) {
    assert.ok(route.includes(fragment), "missing route invariant: " + fragment);
  }
  assert.ok(!route.includes(".create(") && !route.includes(".update(") && !route.includes(".delete("));
});

test("digital twin aggregates registered skills, projects, tasks and saved opportunities", () => {
  const route = read("src/app/api/intelligence/digital-twin/route.ts");
  for (const fragment of ["db.skill.findMany", "db.project.findMany", "db.task.groupBy", "db.opportunity.findMany"]) {
    assert.ok(route.includes(fragment), "missing aggregate: " + fragment);
  }
});

test("digital twin interface separates confirmed profile from unverified hypotheses", () => {
  const ui = read("src/components/PersonalDigitalTwin.tsx");
  for (const fragment of ["Il tuo Digital Twin", "Contesto e identità dichiarata", "Ipotesi del grafo tenute fuori dal profilo confermato", "nessuna chiamata AI", "Aggiorna"]) {
    assert.ok(ui.includes(fragment), "missing UI feature: " + fragment);
  }
});

test("digital twin surfaces evidence-backed opportunity candidates and requires explicit save", () => {
  const ui = read("src/components/PersonalDigitalTwin.tsx");
  assert.ok(ui.includes("/api/intelligence/opportunities"));
  assert.ok(ui.includes("candidate.evidence"));
  assert.ok(ui.includes("saveCandidate"));
  assert.ok(ui.includes("method: \"POST\""));
  assert.ok(ui.includes("Salva"));
});

test("overview mounts the digital twin lazily without replacing existing intelligence tools", () => {
  const overview = read("src/components/Overview.tsx");
  for (const fragment of ["PersonalDigitalTwin", "<PersonalDigitalTwin", "MemoryIntegrityPanel", "ProfileReadiness"]) {
    assert.ok(overview.includes(fragment), "missing overview integration: " + fragment);
  }
});
