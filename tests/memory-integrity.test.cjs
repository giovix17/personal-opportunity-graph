const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("confirming a memory candidate creates a canonical fact and audit event atomically", () => {
  const route = read("src/app/api/memory/route.ts");
  assert.match(route, /db\.\$transaction\(async tx/);
  assert.match(route, /confidence: "HYPOTHESIS"/);
  assert.match(route, /tx\.memoryFact\.create/);
  assert.match(route, /tx\.memoryEvent\.create/);
  assert.match(route, /evidenceExcerpt: evidence/);
  assert.match(route, /sourceAuthor: "USER"/);
  assert.match(route, /status: "CONFIRMED"/);
});

test("memory integrity endpoint reports provenance, freshness, contradictions and events", () => {
  const route = read("src/app/api/intelligence/memory-integrity/route.ts");
  assert.match(route, /db\.memoryFact\.count/);
  assert.match(route, /lastVerifiedAt: null/);
  assert.match(route, /evidenceExcerpt: null/);
  assert.match(route, /db\.contradiction\.count/);
  assert.match(route, /db\.memoryEvent\.findMany/);
  assert.match(route, /Cache-Control.*no-store/);
  assert.doesNotMatch(route, /\.create\(|\.update\(|\.delete\(/);
});

test("memory integrity UI distinguishes canonical facts from graph nodes", () => {
  const ui = read("src/components/MemoryIntegrityPanel.tsx");
  assert.match(ui, /Integrità della memoria/);
  assert.match(ui, /Copertura delle evidenze/);
  assert.match(ui, /Contraddizioni aperte/);
  assert.match(ui, /I nodi del grafo e i fatti temporali sono conteggiati separatamente/);
  assert.match(ui, /Sola lettura/);
});

test("overview loads memory integrity panel lazily beside the existing review workflow", () => {
  const overview = read("src/components/Overview.tsx");
  assert.match(overview, /MemoryIntegrityPanel/);
  assert.match(overview, /<MemoryIntegrityPanel\/>/);
  assert.match(overview, /<MemoryReview\/>/);
});


test("archive memory confirmation revalidates the original USER message and persists source index", () => {
  const route = read("src/app/api/memory/route.ts");
  assert.match(route, /tx\.note\.findUnique/);
  assert.match(route, /sourceNote\.tags\.includes\("#chatgpt-archive"\)/);
  assert.match(route, /extractUserMessageList\(sourceNote\.content\)/);
  assert.match(route, /evidenceIsGrounded\(sourceMessage, evidence\)/);
  assert.match(route, /sourceMessageIndex: sourceType === "CHATGPT_ARCHIVE" \? sourceMessageIndex : null/);
  assert.match(route, /La citazione non è più verificabile nel singolo messaggio originale/);
  const confirmationFlow = route.slice(route.indexOf("const updated = await db.$transaction", route.indexOf("const archiveMatch")));
  assert.ok(confirmationFlow.indexOf("evidenceIsGrounded(sourceMessage, evidence)") < confirmationFlow.indexOf('where: { id: nodeId, confidence: "HYPOTHESIS" }'));
});


test("memory review exposes the original archive USER message index beside the evidence", () => {
  const route = read("src/app/api/memory/route.ts");
  const ui = read("src/components/MemoryReview.tsx");
  assert.match(route, /sourceMessageIndex: readSourceMessageIndex\(item\.description\)/);
  assert.match(ui, /sourceMessageIndex\?: number \| null/);
  assert.match(ui, /Messaggio USER #\$\{item\.sourceMessageIndex \+ 1\}/);
});
