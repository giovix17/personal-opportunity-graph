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

test("below-the-fold intelligence panels mount only near the viewport", () => {
  const overview = read("src/components/Overview.tsx");
  const deferred = read("src/components/DeferredMount.tsx");
  for (const panel of ["NextAction", "IntelligencePanel", "WeeklyReview", "MemoryReview", "ProfileReadiness"]) {
    assert.match(overview, new RegExp(`dynamic\\(\\(\\) => import\\("@/components/${panel}"\\)`), `${panel} should be loaded dynamically`);
  }
  assert.match(overview, /<DeferredMount/);
  assert.match(deferred, /IntersectionObserver/);
  assert.match(deferred, /observer\.disconnect\(\)/);
  assert.match(deferred, /shouldMount\s*\?\s*children/);
});

test("database-backed and provider-backed GET APIs are request-time only", () => {
  const routes = [
    "src/app/api/ai/health/route.ts",
    "src/app/api/chat/route.ts",
    "src/app/api/export/route.ts",
    "src/app/api/export/markdown/route.ts",
    "src/app/api/graph/route.ts",
    "src/app/api/growth/roadmap/route.ts",
    "src/app/api/ideas/route.ts",
    "src/app/api/import/chatgpt/analyze/route.ts",
    "src/app/api/import/chatgpt/index/route.ts",
    "src/app/api/intelligence/connections/route.ts",
    "src/app/api/intelligence/profile/route.ts",
    "src/app/api/intelligence/opportunities/route.ts",
    "src/app/api/intelligence/portfolio/route.ts",
    "src/app/api/intelligence/execution-focus/route.ts",
    "src/app/api/decisions/route.ts",
    "src/app/api/intelligence/decision-learning/route.ts",
    "src/app/api/memory/facts/route.ts",
    "src/app/api/memory/contradictions/route.ts",
    "src/app/api/memory/events/route.ts",
    "src/app/api/memory/stale/route.ts",
    "src/app/api/memory/route.ts",
    "src/app/api/next-action/route.ts",
    "src/app/api/notes/route.ts",
    "src/app/api/nutrition/route.ts",
    "src/app/api/opportunities/route.ts",
    "src/app/api/projects/route.ts",
    "src/app/api/radar/route.ts",
    "src/app/api/resurface/route.ts",
    "src/app/api/roadmap/route.ts",
    "src/app/api/search/route.ts",
    "src/app/api/skills/route.ts",
    "src/app/api/snapshot/route.ts",
    "src/app/api/tasks/route.ts",
    "src/app/api/thesis/route.ts",
  ];

  for (const routePath of routes) {
    const source = read(routePath);
    assert.match(source, /export const dynamic = ["']force-dynamic["']/, `${routePath} must not be statically generated or cached`);
  }
});

test("archive ideas require an explicit action before becoming opportunities", () => {
  const route = read("src/app/api/import/chatgpt/analyze/route.ts");
  const importer = read("src/components/ChatGPTArchiveImport.tsx");
  assert.doesNotMatch(route, /db\.opportunity\.create/);
  assert.match(route, /ideaCandidates/);
  assert.match(importer, /soltanto con un'azione esplicita/);
});

test("Mission Control includes decision-aware execution intelligence", () => {
  const route = read("src/app/api/intelligence/execution-focus/route.ts");
  const mission = read("src/components/MissionControl.tsx");
  assert.match(route, /export const dynamic = ["']force-dynamic["']/);
  assert.match(route, /db\.decisionRecord\.findMany/);
  assert.match(route, /decisionReviewsAvailable: true/);
  assert.match(mission, /<ExecutionIntelligence onNavigate=\{onNavigate\}\/>/);
});

test("Mission Control does not consume AI radar quota automatically on open", () => {
  const mission = read("src/components/MissionControl.tsx");
  assert.match(mission, /const generateRadar = async/);
  assert.match(mission, /onClick=\{generateRadar\}/);
  assert.doesNotMatch(mission, /fetch\("\/api\/radar", \{ cache: "no-store" \}\)\.then/);
});

test("archive analysis does not start automatically when the importer workspace opens", () => {
  const importer = read("src/components/ChatGPTArchiveImport.tsx");
  const effectStart = importer.indexOf("useEffect(() => {");
  const effectEnd = importer.indexOf("const runAutomaticProcessing", effectStart);
  const initialEffect = importer.slice(effectStart, effectEnd);
  assert.doesNotMatch(initialEffect, /runAutomaticProcessing\(\)/);
  assert.match(importer, /non parte quando apri questa schermata/);
});

test("archive import never launches AI analysis automatically after upload", () => {
  const importer = read("src/components/ChatGPTArchiveImport.tsx");
  const importStart = importer.indexOf("const importArchive");
  const importEnd = importer.indexOf("const percent", importStart);
  const importFlow = importer.slice(importStart, importEnd);
  assert.doesNotMatch(importFlow, /void runAutomaticProcessing\(\)/);
  assert.match(importFlow, /refreshAnalysisStats\(\)/);
  assert.match(importFlow, /Avvia l'analisi quando vuoi/);
});

test("hybrid archive retrieval falls back to lexical hits and deduplicates sources", () => {
  const retrieval = read("src/lib/archive-retrieval.ts");
  const route = read("src/app/api/chat/route.ts");
  assert.match(retrieval, /existing\.method = "ibrida"/);
  assert.match(retrieval, /method: "testuale"/);
  assert.match(route, /plainto_tsquery\('italian'/);
  assert.match(route, /mergeArchiveSearchHits\(semanticHits, lexicalHits, 7\)/);
  assert.match(route, /archiveCount/);
});
