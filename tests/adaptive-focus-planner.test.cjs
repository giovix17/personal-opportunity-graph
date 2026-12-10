const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");

test("adaptive focus planner is exposed in the overview and uses existing execution signals", () => {
  const overview = read("src/components/Overview.tsx");
  const component = read("src/components/AdaptiveFocusPlanner.tsx");
  assert.ok(overview.includes('import("@/components/AdaptiveFocusPlanner")'));
  assert.ok(overview.includes("<AdaptiveFocusPlanner"));
  assert.ok(component.includes("/api/intelligence/execution-focus"));
  assert.ok(component.includes("Minuti disponibili"));
});

test("adaptive focus planning is bounded, deterministic, and transparent about estimates", () => {
  const helper = read("src/lib/adaptive-focus.ts");
  for (const value of ["DECISION: 25", "TASK: 40", "PROJECT: 30", "Math.min(240", "deferredCount", "non sono durate misurate", "non modificano le attività salvate"]) {
    assert.ok(helper.includes(value), "missing planning contract: " + value);
  }
  assert.ok(helper.includes("completedIds"));
});

test("adaptive focus UI does not write to task, project, or decision records", () => {
  const component = read("src/components/AdaptiveFocusPlanner.tsx");
  for (const value of ['fetch("/api/intelligence/execution-focus"', ".create(", ".update(", ".delete("]) {
    if (value.startsWith("fetch")) assert.ok(component.includes(value));
    else assert.ok(!component.includes(value), "planner must not persist session check-offs");
  }
});
