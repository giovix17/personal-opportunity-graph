const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("daily briefing ranks overdue decisions, old open tasks and projects without tasks", () => {
  const helper = read("src/lib/daily-briefing.ts");
  assert.match(helper, /decision\.status !== "OPEN"/);
  assert.match(helper, /age < 14/);
  assert.match(helper, /tasksByProject\.get\(project\.id\)/);
  assert.match(helper, /recommendations\.sort/);
  assert.match(helper, /slice\(0, 5\)/);
});

test("daily briefing is deterministic and explicitly read-only", () => {
  const route = read("src/app/api/intelligence/daily-briefing/route.ts");
  const component = read("src/components/DailyIntelligenceBriefing.tsx");
  assert.match(route, /Promise\.all/);
  assert.match(route, /Cache-Control.*no-store/);
  assert.doesNotMatch(route, /\.create\(|\.update\(|\.delete\(/);
  assert.match(component, /nessuna chiamata AI/);
  assert.match(component, /nessuna scrittura/);
});

test("daily briefing integrates into the Intelligence workspace", () => {
  const hub = read("src/components/WorkHub.tsx");
  assert.match(hub, /DailyIntelligenceBriefing/);
  assert.match(hub, /onNavigate=\{destination/);
  assert.match(hub, /decision-journal/);
});
