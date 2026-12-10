const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = relative => fs.readFileSync(path.resolve(__dirname, "..", relative), "utf8");

test("home page has a short primary path and hides specialist tools behind disclosure", () => {
  const overview = read("src/components/Overview.tsx");
  assert.match(overview, /home-welcome/);
  assert.match(overview, /home-overview-stats/);
  assert.match(overview, /home-primary-panel/);
  assert.match(overview, /home-destinations/);
  assert.match(overview, /aria-expanded=\{advancedOpen\}/);
  assert.match(overview, /\{advancedOpen && \(/);
  assert.doesNotMatch(overview, /command-hero|command-metrics|command-launchpad/);
  const advanced = overview.indexOf("{advancedOpen && (");
  for (const panel of [
    "ProfileReadiness", "AdaptiveFocusPlanner", "DecisionSimulator", "ProjectHealthIntelligence",
    "PersonalDigitalTwin", "EvolutionTracker", "PersonalPatternEngine", "KnowledgeQualityExplorer",
    "IntelligencePanel", "WeeklyReview", "MemoryIntegrityPanel", "MemoryReview",
  ]) {
    assert.ok(overview.indexOf(`<${panel}`) > advanced, `${panel} must stay in the advanced area`);
  }
});

test("AI briefing failures do not hide successful independent intelligence results", () => {
  const overview = read("src/components/Overview.tsx");
  assert.match(overview, /Promise\.allSettled/);
  assert.match(overview, /briefingError/);
  assert.match(overview, /successes > 0/);
  assert.match(overview, /Controlla i provider AI/);
});

test("free provider fallback cools down empty responses and reports each failed provider", () => {
  const ai = read("src/lib/openai.ts");
  assert.match(ai, /emptyResponse\.status = 502/);
  assert.match(ai, /case "502"/);
  assert.match(ai, /message\.content = normalizedContent/);
  assert.match(ai, /failures\.push/);
  assert.match(ai, /Nessun provider AI gratuito ha completato la richiesta/);
  assert.match(ai, /paidFallbackEnabled: false/);
  assert.doesNotMatch(ai, /openaiClient|OPENAI_API_KEY/);
});
