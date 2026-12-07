const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = relative => fs.readFileSync(path.resolve(__dirname, "..", relative), "utf8");

test("decision journal API validates options and requires the chosen option to be listed", () => {
  const route = read("src/app/api/decisions/route.ts");
  assert.match(route, /options: z\.array\(z\.string\(\)\.trim\(\)\.min\(1\)\.max\(300\)\)\.min\(2\)\.max\(6\)/);
  assert.match(route, /value\.options\.includes\(value\.chosenOption\)/);
  assert.match(route, /confidence: z\.number\(\)\.int\(\)\.min\(1\)\.max\(5\)/);
  assert.match(route, /reviewAt: z\.string\(\)\.datetime\(\)\.nullable\(\)\.optional\(\)/);
});

test("decision reviews use a conditional update to prevent duplicate or stale reviews", () => {
  const route = read("src/app/api/decisions/route.ts");
  assert.match(route, /updateMany\(\{\s*where: \{ id: value\.id, status: "OPEN" \}/);
  assert.match(route, /status: "REVIEWED"/);
  assert.match(route, /reviewedAt: new Date\(\)/);
  assert.match(route, /status: exists \? 409 : 404/);
});

test("decision journal is wired into the existing work intelligence area", () => {
  const hub = read("src/components/WorkHub.tsx");
  assert.match(hub, /DecisionJournal/);
  assert.match(hub, /<DecisionJournal\/>/);
  assert.match(hub, /id: "intelligence"/);
  assert.match(hub, /active === "roadmap" \\? <Roadmap\\/> : <div className="space-y-5"><DailyIntelligenceBriefing[\\s\\S]*?<DecisionJournal\\/>/);
  const execution = read("src/components/ExecutionIntelligence.tsx");
  assert.match(execution, /item\.kind==="DECISION"\?"intelligence":"projects"/);
  assert.match(hub, /getElementById\("decision-journal"\).*scrollIntoView/);
  assert.match(read("src/components/DecisionJournal.tsx"), /id="decision-journal"/);
});

test("execution focus includes real open decision records and reports coverage", () => {
  const route = read("src/app/api/intelligence/execution-focus/route.ts");
  assert.match(route, /db\.decisionRecord\.findMany/);
  assert.match(route, /db\.decisionRecord\.count/);
  assert.match(route, /buildExecutionFocus\(projects,tasks,decisions\)/);
  assert.match(route, /decisionReviewsAvailable:true/);
  assert.match(route, /decisions:decisionCount>decisions\.length/);
});

test("decision journal UI exposes accessible labels and records actual outcomes separately", () => {
  const ui = read("src/components/DecisionJournal.tsx");
  for (const id of ["decision-title", "decision-context", "decision-options", "decision-chosen", "decision-expectation", "decision-review-date", "decision-confidence"]) {
    assert.ok(ui.includes('id="' + id + '"'), "Missing accessible field " + id);
  }
  assert.match(ui, /actualOutcome/);
  assert.match(ui, /expectedOutcome/);
  assert.match(ui, /learning/);
  assert.match(ui, /method: "PATCH"/);
  assert.match(ui, /method: "POST"/);
});
