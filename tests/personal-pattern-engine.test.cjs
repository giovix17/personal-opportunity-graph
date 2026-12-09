const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");

test("pattern engine derives only evidence-backed observations", () => {
  const helper = read("src/lib/personal-patterns.ts");
  for (const key of ["decision-learning", "task-balance", "project-rhythm", "memory-validation"]) assert.ok(helper.includes(key), "missing pattern: " + key);
  assert.match(helper, /non l'accuratezza delle decisioni/);
  assert.match(helper, /non è un trend temporale/);
  assert.match(helper, /non valuta la verità delle informazioni/);
  assert.match(helper, /confidenceFor/);
});
test("pattern API is read-only and uses bounded, time-windowed queries", () => {
  const route = read("src/app/api/intelligence/patterns/route.ts");
  assert.match(route, /WINDOW_DAYS = 90/);
  for (const model of ["memoryEvent\\.findMany", "decisionRecord\\.findMany", "task\\.groupBy", "memoryFact\\.groupBy", "opportunity\\.groupBy"]) assert.match(route, new RegExp(model));
  assert.match(route, /Cache-Control.*no-store/);
  assert.doesNotMatch(route, /\\.create\\(|\\.update\\(|\\.delete\\(/);
});
test("pattern UI exposes sample size, evidence, and data limitations", () => {
  const ui = read("src/components/PersonalPatternEngine.tsx");
  for (const value of ["Campione", "pattern.evidence", "pattern.caveat", "ultime 13 settimane", "/api/intelligence/patterns", "Nessuna diagnosi o inferenza psicologica"]) assert.ok(ui.includes(value), "missing UI transparency: " + value);
});
test("overview lazy-loads the pattern engine below the fold", () => {
  const overview = read("src/components/Overview.tsx");
  assert.match(overview, /import\\("@\\/components\\/PersonalPatternEngine"\\)/);
  assert.match(overview, /<PersonalPatternEngine\\s*\\/>/);
  assert.match(overview, /<DeferredMount/);
});
