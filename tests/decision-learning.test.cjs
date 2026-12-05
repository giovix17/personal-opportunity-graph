const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const filename = path.resolve(__dirname, "../src/lib/decision-learning.ts");
const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(compiled, filename);
const { buildDecisionLearning } = loaded.exports;
const now = new Date("2026-12-04T12:00:00.000Z");

test("decision learning measures review and learning capture without judging outcomes", () => {
  const result = buildDecisionLearning([
    { status: "REVIEWED", confidence: 4, reviewAt: "2026-11-01", reviewedAt: "2026-11-03", actualOutcome: "Outcome", learning: "Lesson" },
    { status: "REVIEWED", confidence: 2, reviewAt: null, reviewedAt: "2026-11-20", actualOutcome: "Outcome", learning: null },
    { status: "OPEN", confidence: 5, reviewAt: "2026-12-01", reviewedAt: null, actualOutcome: null, learning: null },
    { status: "OPEN", confidence: 3, reviewAt: null, reviewedAt: null, actualOutcome: null, learning: null },
  ], now);
  assert.equal(result.totals.reviewCoverage, 50);
  assert.equal(result.totals.due, 1);
  assert.equal(result.totals.unscheduledOpen, 1);
  assert.equal(result.totals.learningCaptureRate, 50);
  assert.equal(result.totals.outcomeCaptureRate, 100);
  assert.equal(result.confidenceDistribution.find(item => item.level === 4).count, 1);
  assert.match(result.interpretation, /Non misura se le decisioni siano state giuste/);
});

test("decision learning handles empty records and malformed review dates", () => {
  const empty = buildDecisionLearning([], now);
  assert.equal(empty.totals.reviewCoverage, 0);
  assert.equal(empty.totals.learningCaptureRate, 0);
  const invalid = buildDecisionLearning([
    { status: "OPEN", confidence: 3, reviewAt: "invalid", reviewedAt: null, actualOutcome: null, learning: null },
  ], now);
  assert.equal(invalid.totals.due, 0);
  assert.equal(invalid.totals.unscheduledOpen, 0);
});
