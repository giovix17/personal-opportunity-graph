const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const filename = path.resolve(__dirname, "../src/lib/execution-focus.ts");
const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(compiled, filename);
const { buildExecutionFocus } = loaded.exports;
const now = new Date("2026-12-04T12:00:00.000Z");

test("execution focus prioritizes due decision reviews and flags aged open tasks", () => {
  const result = buildExecutionFocus(
    [{ id: "p1", name: "App", status: "DEVELOPMENT" }, { id: "p2", name: "Thesis", status: "RESEARCH" }],
    [
      { id: "t1", projectId: "p1", title: "Old task", completed: false, createdAt: "2026-11-01T12:00:00.000Z" },
      { id: "t2", projectId: "p1", title: "Recent task", completed: false, createdAt: "2026-12-01T12:00:00.000Z" },
      { id: "t3", projectId: "p1", title: "Done", completed: true, createdAt: "2026-10-01T12:00:00.000Z" },
    ],
    [
      { id: "d1", title: "Choose direction", status: "OPEN", reviewAt: "2026-12-01T12:00:00.000Z", confidence: 3 },
      { id: "d2", title: "Future review", status: "OPEN", reviewAt: "2026-12-10T12:00:00.000Z", confidence: 4 },
      { id: "d3", title: "No review date", status: "OPEN", reviewAt: null, confidence: 2 },
      { id: "d4", title: "Already reviewed", status: "REVIEWED", reviewAt: "2026-11-01T12:00:00.000Z", confidence: 5 },
    ],
    now,
  );
  assert.equal(result.counts.dueDecisionReviews, 1);
  assert.equal(result.counts.longOpenTasks, 1);
  assert.equal(result.counts.projectsWithoutTasks, 1);
  assert.equal(result.recommendations[0].kind, "DECISION");
  assert.equal(result.recommendations.find(item => item.id === "t1").ageDays, 33);
  assert.equal(result.recommendations.find(item => item.id === "p2").destination, "work");
});

test("execution focus excludes completed, orphaned, recent and invalid-date items", () => {
  const result = buildExecutionFocus(
    [{ id: "p1", name: "Done", status: "COMPLETED" }],
    [
      { id: "t1", projectId: "p1", title: "Completed", completed: true, createdAt: "2026-01-01" },
      { id: "t2", projectId: "missing", title: "Orphan", completed: false, createdAt: "2026-01-01" },
      { id: "t3", projectId: "p1", title: "Recent", completed: false, createdAt: "2026-12-01" },
      { id: "t4", projectId: "p1", title: "Invalid date", completed: false, createdAt: "bad-date" },
    ],
    [{ id: "d1", title: "Invalid", status: "OPEN", reviewAt: "bad-date", confidence: 2 }],
    now,
  );
  assert.equal(result.counts.totalSuggestions, 0);
  assert.deepEqual(result.recommendations, []);
});

test("execution focus caps the recommendation list and handles empty data", () => {
  const projects = Array.from({ length: 10 }, (_, i) => ({ id: "p" + i, name: "Project " + i, status: "IDEA" }));
  const result = buildExecutionFocus(projects, [], [], now);
  assert.equal(result.recommendations.length, 7);
  assert.equal(result.counts.projectsWithoutTasks, 10);
  assert.equal(buildExecutionFocus([], [], [], now).counts.totalSuggestions, 0);
});
