const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = relative => fs.readFileSync(path.resolve(__dirname, "..", relative), "utf8");

test("secondary workspaces are split into on-demand chunks", () => {
  const page = read("src/app/page.tsx");
  const workspaces = [
    "GraphView", "CreationHub", "WorkHub", "GrowthHub", "Opportunities",
    "Knowledge", "Chat", "Market", "Insights", "Settings", "Nutrition", "Thesis",
  ];

  for (const name of workspaces) {
    assert.match(page, new RegExp(`dynamic\\(\\(\\) => import\\("@/components/${name}"\\)`), `${name} should be dynamically imported`);
    assert.doesNotMatch(page, new RegExp(`import \\{ ${name} \\} from "@/components/${name}"`), `${name} should not be eagerly imported`);
  }
});

test("global overlays are loaded only when opened", () => {
  const page = read("src/app/page.tsx");
  assert.match(page, /dynamic\(\(\) => import\("@\/components\/QuickAdd"\)/);
  assert.match(page, /dynamic\(\(\) => import\("@\/components\/CommandPalette"\)/);
  assert.match(page, /quickAddOpen && <QuickAdd/);
  assert.match(page, /paletteOpen && <CommandPalette/);
});

test("dashboard chart library is isolated from the initial overview chunk", () => {
  const overview = read("src/components/Overview.tsx");
  const chart = read("src/components/ProfileCompositionChart.tsx");
  assert.match(overview, /dynamic\(/);
  assert.match(overview, /import\("@\/components\/ProfileCompositionChart"\)/);
  assert.doesNotMatch(overview, /from "recharts"/);
  assert.match(chart, /from "recharts"/);
  assert.match(overview, /<ProfileCompositionChart data=\{chartData\}/);
});
