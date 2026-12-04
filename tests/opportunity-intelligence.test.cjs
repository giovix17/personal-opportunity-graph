const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const filename = path.resolve(__dirname, "../src/lib/opportunity-intelligence.ts");
const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(compiled, filename);
const { buildOpportunityCandidates } = loaded.exports;

const nodes = [
  { id: "interest", type: "INTEREST", label: "Musica rap", description: null, confidence: "DECLARED" },
  { id: "skill", type: "SKILL", label: "Video editing", description: null, confidence: "VERIFIED" },
  { id: "problem", type: "PROBLEM", label: "Promozione artisti emergenti", description: null, confidence: "MANUAL" },
  { id: "hypothesis", type: "SKILL", label: "Machine learning", description: null, confidence: "HYPOTHESIS" },
];

test("only declared or verified signals can produce opportunity candidates", () => {
  const result = buildOpportunityCandidates(nodes, [], [], []);
  assert.equal(result.length, 3);
  assert.ok(result.every(item => !item.evidence.some(signal => signal.id === "hypothesis")));
});

test("approved graph connections strengthen evidence and registered skill gaps are explained", () => {
  const result = buildOpportunityCandidates(nodes, [
    { sourceId: "skill", targetId: "problem", type: "RELATES_TO", motivation: null, relevance: 0.9 },
  ], [{ name: "Video editing", category: "Creative", currentLevel: 2, targetLevel: 4 }], []);
  const item = result.find(candidate => candidate.angle === "Problema × competenza");
  assert.ok(item);
  assert.equal(item.evidenceStrength, "strong");
  assert.match(item.skillGap, /2\/5/);
  assert.ok(item.scoreExplanation.some(line => line.includes("Connessione già approvata")));
});

test("existing generated titles are not duplicated and results are bounded", () => {
  const result = buildOpportunityCandidates(nodes, [], [], [
    { name: "Micro-progetto su Musica rap", status: "NEW" },
  ]);
  assert.ok(!result.some(item => item.title === "Micro-progetto su Musica rap"));
  assert.ok(result.length <= 8);
});

test("unapproved edges do not strengthen candidate evidence", () => {
  const result = buildOpportunityCandidates(nodes, [], [], []);
  assert.ok(result.every(item => item.evidenceStrength === "moderate"));
});
