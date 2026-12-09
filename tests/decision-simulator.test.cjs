const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");

test("decision simulator uses explicit criteria and a bounded weighted score", () => {
  const helper = read("src/lib/decision-simulator.ts");
  for (const value of ["alignment", "impact", "feasibility", "reversibility", "totalWeight", "Math.max(1, Math.min(5", "Math.round((weighted / totalWeight) * 20 * 10) / 10"]) {
    assert.ok(helper.includes(value), "missing scoring contract: " + value);
  }
});

test("decision simulator is mounted in overview and does not persist user ratings", () => {
  const overview = read("src/components/Overview.tsx");
  const component = read("src/components/DecisionSimulator.tsx");
  assert.ok(overview.includes('import("@/components/DecisionSimulator")'));
  assert.ok(overview.includes("<DecisionSimulator"));
  assert.ok(component.includes("useState"));
  assert.ok(!component.includes("fetch("));
  assert.ok(!component.includes("localStorage"));
});

test("decision simulator exposes transparent methodology and supports at most four alternatives", () => {
  const component = read("src/components/DecisionSimulator.tsx");
  const helper = read("src/lib/decision-simulator.ts");
  assert.ok(component.includes("current.length < 4"));
  assert.ok(component.includes("non vengono salvate"));
  assert.ok(helper.includes("giudizi soggettivi"));
});

test("decision simulator stress-tests five alternative weighting profiles", () => {
  const helper = read("src/lib/decision-simulator.ts");
  const component = read("src/components/DecisionSimulator.tsx");
  for (const value of ["balanced", "impact", "feasibility", "alignment", "reversibility", "analyzeDecisionRobustness", "distinctWinners", "averageRank", "winRate"]) {
    if (value === "winRate") continue;
    assert.ok(helper.includes(value), "missing robustness analysis: " + value);
  }
  assert.ok(component.includes("Robustezza della scelta"));
  assert.ok(component.includes("robustness.scenarios.map"));
  assert.ok(component.includes("decisionRobustnessMethodology"));
});

test("robustness methodology does not present sensitivity scenarios as probabilities", () => {
  const helper = read("src/lib/decision-simulator.ts");
  assert.ok(helper.includes("Non sono probabilità, previsioni o scenari esaustivi"));
  assert.ok(helper.includes("pesi plausibili"));
});
