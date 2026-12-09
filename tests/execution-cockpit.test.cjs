const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("execution cockpit is the overview's primary action surface and remains lazy-loaded", () => {
  const overview = read("src/components/Overview.tsx");
  assert.ok(overview.includes('import("@/components/ExecutionCockpit")'));
  assert.ok(overview.includes("<ExecutionCockpit onNavigate={onNavigate}/>"));
  assert.ok(!overview.includes("<NextAction onNavigate={onNavigate}/>"));
});

test("cockpit loads independent intelligence sources in parallel without mutations", () => {
  const ui = read("src/components/ExecutionCockpit.tsx");
  for (const endpoint of [
    "/api/intelligence/execution-focus",
    "/api/intelligence/portfolio",
    "/api/intelligence/opportunities",
    "/api/growth/roadmap",
  ]) assert.ok(ui.includes(endpoint), "missing cockpit data source: " + endpoint);
  assert.ok(ui.includes("Promise.allSettled("));
  assert.ok(ui.includes('cache: "no-store"'));
  assert.ok(!ui.includes('method: "POST"'));
  assert.ok(!ui.includes('method: "PUT"'));
  assert.ok(!ui.includes('method: "DELETE"'));
});

test("cockpit exposes execution, portfolio progress, opportunity and skill signals", () => {
  const ui = read("src/components/ExecutionCockpit.tsx");
  for (const fragment of [
    "dueDecisionReviews",
    "openTasks",
    "completionPercent",
    "AVANZAMENTO PORTAFOGLIO",
    "OPPORTUNITÀ DA VALIDARE",
    "SVILUPPO MIRATO",
    "skillsWithGap",
    "coverage.truncated",
    "Sola lettura",
  ]) assert.ok(ui.includes(fragment), "missing cockpit capability: " + fragment);
});

test("cockpit makes partial and failed data sources explicit rather than inventing zeroes", () => {
  const ui = read("src/components/ExecutionCockpit.tsx");
  assert.ok(ui.includes("Promise.allSettled("));
  assert.ok(ui.includes("ultimo aggiornamento completo"));
  assert.ok(ui.includes("available === 0"));
  assert.ok(ui.includes("Non è stato possibile recuperare i dati operativi"));
});
