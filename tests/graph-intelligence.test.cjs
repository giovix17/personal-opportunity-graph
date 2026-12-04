const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const filename = path.resolve(__dirname, "../src/lib/graph-intelligence.ts");
const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(compiled, filename);
const { buildGraphIntelligence } = loaded.exports;

test("graph intelligence counts only approved valid edges as real connections", () => {
  const result = buildGraphIntelligence(
    [
      { id: "a", label: "A", type: "SKILL", confidence: "DECLARED" },
      { id: "b", label: "B", type: "PROJECT", confidence: "HYPOTHESIS" },
      { id: "c", label: "C", type: "GOAL", confidence: "VERIFIED" },
    ],
    [
      { sourceId: "a", targetId: "b", approved: true },
      { sourceId: "b", targetId: "c", approved: false },
      { sourceId: "a", targetId: "missing", approved: true },
      { sourceId: "a", targetId: "a", approved: true },
    ],
    [{ status: "CONFIRMED", graphNodeId: "a" }, { status: "PROPOSED", graphNodeId: null }],
  );

  assert.equal(result.totals.approvedConnections, 1);
  assert.equal(result.totals.pendingConnections, 3);
  assert.equal(result.totals.trustedNodes, 2);
  assert.equal(result.totals.inferredNodes, 1);
  assert.equal(result.totals.isolatedNodes, 1);
  assert.equal(result.totals.linkedMemoryFacts, 1);
  assert.equal(result.hubs[0].id, "a");
  assert.deepEqual(result.isolated.map((node) => node.id), ["c"]);
});

test("graph intelligence handles an empty personal graph", () => {
  const result = buildGraphIntelligence([], [], []);
  assert.deepEqual(result.totals, {
    nodes: 0, approvedConnections: 0, pendingConnections: 0,
    trustedNodes: 0, inferredNodes: 0, isolatedNodes: 0,
    memoryFacts: 0, linkedMemoryFacts: 0,
  });
  assert.deepEqual(result.hubs, []);
  assert.deepEqual(result.isolated, []);
});
