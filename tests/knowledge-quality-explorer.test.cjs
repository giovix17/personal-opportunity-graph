const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");

test("knowledge quality separates verification states and evidence gaps", () => {
  const helper = read("src/lib/knowledge-quality.ts");
  for (const token of ["PROPOSED", "CONFIRMED", "lastVerifiedAt", "evidenceExcerpt", "supersededById", "archivedAt"]) assert.ok(helper.includes(token), "missing quality dimension: " + token);
  assert.ok(helper.includes("180 * 86_400_000"));
  assert.ok(helper.includes("non è detto che ne abbiano uno"));
});
test("knowledge quality surfaces contradictions, unapproved edges, and skill gaps", () => {
  const helper = read("src/lib/knowledge-quality.ts");
  for (const token of ["openContradictions", "unapprovedEdges", "isolatedNodes", "skillGaps", "qualityScore"]) assert.ok(helper.includes(token));
  assert.ok(helper.includes("non la loro veridicità"));
});
test("knowledge quality API uses bounded read-only queries", () => {
  const route = read("src/app/api/intelligence/knowledge-quality/route.ts");
  for (const token of ["db.memoryFact.findMany", "db.graphNode.findMany", "db.graphEdge.findMany", "db.contradiction.findMany", "db.memoryRelation.findMany", "db.skill.findMany", "take: 5000", "Cache-Control"]) assert.ok(route.includes(token), "missing query contract: " + token);
  for (const token of [".create(", ".update(", ".delete("]) assert.ok(!route.includes(token), "API must remain read-only");
});
test("knowledge quality UI exposes caveats and actionable categories", () => {
  const ui = read("src/components/KnowledgeQualityExplorer.tsx");
  for (const token of ["Fatti da verificare", "Contraddizioni aperte", "Evidenze da completare", "Competenze da far crescere", "sola lettura", "/api/intelligence/knowledge-quality"]) assert.ok(ui.includes(token));
});
test("overview lazy-loads the knowledge quality explorer", () => {
  const overview = read("src/components/Overview.tsx");
  assert.ok(overview.includes('import("@/components/KnowledgeQualityExplorer")'));
  assert.ok(overview.includes("<KnowledgeQualityExplorer"));
});
