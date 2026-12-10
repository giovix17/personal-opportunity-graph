const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");

test("evolution API captures only supported, timestamped portfolio metrics", () => {
  const route = read("src/app/api/intelligence/evolution/route.ts");
  for (const model of ["graphNode.count()", "project.count()", "opportunity.count()", "snapshot.findMany", "memoryEvent.groupBy", "decisionRecord.findMany"]) {
    assert.ok(route.includes(model), "missing evolution source: " + model);
  }
  assert.ok(route.includes("snapshot.create({ data: metrics })"));
  assert.ok(route.includes("latestSnapshot"));
  assert.ok(route.includes("decisionReviews30d"));
  assert.ok(route.includes("memoryEvents30d"));
  assert.ok(route.includes("Cache-Control"));
  assert.ok(route.includes("export async function GET()"));
  assert.ok(route.includes("export async function POST()"));
});

test("snapshot capture is explicit and idempotent for the UTC calendar day", () => {
  const route = read("src/app/api/intelligence/evolution/route.ts");
  assert.ok(route.includes("findFirst("));
  assert.ok(route.includes("createdAt: { gte: dayStart, lt: nextDay }"));
  assert.ok(route.includes("alreadyCapturedToday: true"));
  assert.ok(route.includes("alreadyCapturedToday: false"));
  assert.ok(route.includes("export async function POST()"));
});

test("evolution UI distinguishes measured trends from recent activity", () => {
  const ui = read("src/components/EvolutionTracker.tsx");
  for (const text of [
    "/api/intelligence/evolution",
    "method: \"POST\"",
    "Cronologia dei punti di progresso",
    "Attività degli ultimi 30 giorni",
    "Nodi della conoscenza",
    "Decisioni revisionate",
    "Qualità del ciclo decisionale",
    "learningCaptureRate",
    "averageDeclaredConfidence",
    "non rappresenta una misura automatica di accuratezza",
    "Non vengono inventati trend",
  ]) assert.ok(ui.includes(text), "missing tracker behavior: " + text);
  assert.ok(ui.includes("Registra progresso"));
  assert.ok(ui.includes("alreadyCapturedToday"));
});

test("overview adds the tracker as a deferred, lazy-loaded section", () => {
  const overview = read("src/components/Overview.tsx");
  assert.ok(overview.includes('import("@/components/EvolutionTracker")'));
  assert.ok(overview.includes("<EvolutionTracker />"));
  assert.ok(overview.includes("<DeferredMount placeholderHeight={300}>"));
});

test("evolution uses the existing Snapshot schema without adding a database migration", () => {
  const schema = read("prisma/schema.prisma");
  assert.match(schema, /model Snapshot\s*\{/);
  assert.match(schema, /nodes\s+Int/);
  assert.match(schema, /projects\s+Int/);
  assert.match(schema, /opportunities\s+Int/);
  assert.doesNotMatch(schema, /model Evolution|model GrowthReview/);
});
