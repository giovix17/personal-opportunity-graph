const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const filename = path.resolve(__dirname, "../src/lib/portfolio-intelligence.ts");
const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(compiled, filename);
const { buildPortfolioIntelligence } = loaded.exports;

const now = new Date("2026-12-04T12:00:00.000Z");

test("portfolio intelligence classifies execution states without mutating source records", () => {
  const projects = [
    { id: "p1", name: "Active", status: "IN_PROGRESS", blueprint: JSON.stringify({ milestones: ["Build MVP", "Test"] }), updatedAt: "2026-12-02T12:00:00.000Z" },
    { id: "p2", name: "No tasks", status: "IDEA", blueprint: null, updatedAt: "2026-12-04T10:00:00.000Z" },
    { id: "p3", name: "Review", status: "IN_PROGRESS", blueprint: "{broken", updatedAt: "2026-11-20T12:00:00.000Z" },
    { id: "p4", name: "Done", status: "COMPLETED", blueprint: null, updatedAt: "2026-11-01T12:00:00.000Z" },
  ];
  const tasks = [
    { id: "t1", projectId: "p1", title: "First task", completed: false, createdAt: "2026-12-01T12:00:00.000Z" },
    { id: "t2", projectId: "p1", title: "Second task", completed: true, createdAt: "2026-12-02T12:00:00.000Z" },
    { id: "t3", projectId: "p3", title: "Finished task", completed: true, createdAt: "2026-11-01T12:00:00.000Z" },
    { id: "t4", projectId: "missing", title: "Orphan", completed: false, createdAt: "2026-11-01T12:00:00.000Z" },
  ];
  const result = buildPortfolioIntelligence(projects, tasks, now);
  assert.equal(result.totals.activeProjects, 3);
  assert.equal(result.totals.projectsReadyToExecute, 1);
  assert.equal(result.totals.projectsNeedingFirstTask, 1);
  assert.equal(result.totals.projectsToReview, 1);
  assert.equal(result.totals.orphanTasks, 1);
  assert.equal(result.items.find(item => item.id === "p1").completionPercent, 50);
  assert.equal(result.items.find(item => item.id === "p1").nextRecordedTask.title, "First task");
  assert.equal(result.items.find(item => item.id === "p1").milestoneCount, 2);
  assert.equal(result.items.find(item => item.id === "p3").daysSinceUpdate, 14);
  assert.equal(projects[0].blueprint, JSON.stringify({ milestones: ["Build MVP", "Test"] }));
});

test("portfolio intelligence safely handles empty data and malformed plans", () => {
  const result = buildPortfolioIntelligence([], [], now);
  assert.equal(result.totals.projects, 0);
  assert.equal(result.totals.openTasks, 0);
  assert.deepEqual(result.items, []);
  const malformed = buildPortfolioIntelligence([
    { id: "p", name: "Malformed", status: "IDEA", blueprint: "{", updatedAt: "not-a-date" },
  ], [], now);
  assert.equal(malformed.items[0].hasPlan, false);
  assert.equal(malformed.items[0].daysSinceUpdate, null);
  assert.equal(malformed.items[0].state, "NEEDS_FIRST_TASK");
});
