const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("digital twin uses only active confirmed canonical facts and trusted graph signals", () => {
  const route = read("src/app/api/intelligence/digital-twin/route.ts");
  assert.match(route, /status: "CONFIRMED"/);
  assert.match(route, /archivedAt: null/);
  assert.match(route, /supersededById: null/);
  assert.match(route, /trustedGraphConfidence/);
  assert.match(route, /confidence: "HYPOTHESIS"/);
  assert.match(route, /Cache-Control.*no-store/);
  assert.doesNotMatch(route, /\\.create\\(|\\.update\\(|\\.delete\\(/);
});

test("digital twin aggregates registered skills, projects, tasks and saved opportunities", () => {
  const route = read("src/app/api/intelligence/digital-twin/route.ts");
  assert.match(route, /db\\.skill\\.findMany/);
  assert.match(route, /db\\.project\\.findMany/);
  assert.match(route, /db\\.task\\.groupBy/);
  assert.match(route, /db\\.opportunity\\.findMany/);
});

test("digital twin interface separates confirmed profile from unverified hypotheses", () => {
  const ui = read("src/components/PersonalDigitalTwin.tsx");
  assert.match(ui, /Il tuo Digital Twin/);
  assert.match(ui, /Contesto e identità dichiarata/);
  assert.match(ui, /Ipotesi del grafo tenute fuori dal profilo confermato/);
  assert.match(ui, /nessuna chiamata AI/);
  assert.match(ui, /Aggiorna/);
});

test("overview mounts the digital twin lazily without replacing existing intelligence tools", () => {
  const overview = read("src/components/Overview.tsx");
  assert.match(overview, /PersonalDigitalTwin/);
  assert.match(overview, /<PersonalDigitalTwin\\s*\\/>/);
  assert.match(overview, /<MemoryIntegrityPanel\\/>/);
  assert.match(overview, /<ProfileReadiness\\s*\\/>/);
});
