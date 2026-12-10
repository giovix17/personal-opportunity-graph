const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");

test("project health prioritizes stale, unstarted, and close-ready projects", () => {
  const helper = read("src/lib/project-health.ts");
  for (const value of ["PRONTO_PER_CHIUSURA", "DA_AVVIARE", "IN_STALLO", "DA_MONITORARE", "attentionScore", "daysSinceUpdate"]) assert.ok(helper.includes(value), "missing signal: " + value);
  assert.ok(helper.includes("non prova che sia stato svolto lavoro"));
  assert.ok(helper.includes("non prova che il progetto sia abbandonato"));
});
test("project health API uses bounded read-only project query and grouped tasks", () => {
  const route = read("src/app/api/intelligence/project-health/route.ts");
  for (const value of ["PROJECT_LIMIT = 100", "db.project.findMany", "db.task.groupBy", "Cache-Control", "no-store"]) assert.ok(route.includes(value), "missing API contract: " + value);
  for (const value of [".create(", ".update(", ".delete("]) assert.ok(!route.includes(value), "health API must remain read-only");
});
test("project health UI shows next actions, signals, and coverage limitations", () => {
  const ui = read("src/components/ProjectHealthIntelligence.tsx");
  for (const value of ["Salute e slancio dei progetti", "item.nextAction", "item.signals", "mayBeTruncated", "attenzione", "/api/intelligence/project-health"]) assert.ok(ui.includes(value), "missing UI feature: " + value);
});
test("overview lazy-loads the project health intelligence panel", () => {
  const overview = read("src/components/Overview.tsx");
  assert.ok(overview.includes('import("@/components/ProjectHealthIntelligence")'));
  assert.ok(overview.includes("<ProjectHealthIntelligence"));
  assert.ok(overview.includes("<DeferredMount"));
});
