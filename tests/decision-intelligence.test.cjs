const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const filename = path.resolve(__dirname, "../src/lib/decision-intelligence.ts");
const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(compiled, filename);
const { getDecisionReviewState, scoreDecisionReflection } = loaded.exports;

test("decision review state distinguishes reviewed, due and scheduled decisions", () => {
  const now = new Date("2026-12-04T12:00:00.000Z");
  assert.equal(getDecisionReviewState({ status: "REVIEWED", confidence: 3, expectedOutcome: "x" }, now), "reviewed");
  assert.equal(getDecisionReviewState({ status: "OPEN", reviewAt: "2026-12-03T12:00:00.000Z", confidence: 3, expectedOutcome: "x" }, now), "due");
  assert.equal(getDecisionReviewState({ status: "OPEN", reviewAt: "2026-12-05T12:00:00.000Z", confidence: 3, expectedOutcome: "x" }, now), "scheduled");
  assert.equal(getDecisionReviewState({ status: "OPEN", confidence: 3, expectedOutcome: "x" }, now), "scheduled");
});

test("reflection score prioritizes overdue decisions and uncertainty", () => {
  const now = new Date("2026-12-04T12:00:00.000Z");
  const due = scoreDecisionReflection({ status: "OPEN", reviewAt: "2026-12-01T12:00:00.000Z", confidence: 2, expectedOutcome: "x" }, now);
  const future = scoreDecisionReflection({ status: "OPEN", reviewAt: "2026-12-20T12:00:00.000Z", confidence: 5, expectedOutcome: "x" }, now);
  assert.ok(due > future);
});

test("invalid dates never become falsely overdue", () => {
  assert.equal(getDecisionReviewState({ status: "OPEN", reviewAt: "not-a-date", confidence: 3, expectedOutcome: "x" }), "unscheduled");
});
