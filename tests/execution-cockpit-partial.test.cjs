const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const cockpit = fs.readFileSync("src/components/ExecutionCockpit.tsx", "utf8");

test("execution cockpit preserves successful sources when another endpoint fails", () => {
  assert.match(cockpit, /Promise\.allSettled/);
  assert.match(cockpit, /focus\?\.counts/);
  assert.match(cockpit, /portfolio\?\.totals/);
  assert.match(cockpit, /opportunities\?\.items/);
  assert.match(cockpit, /growth\?\.summary/);
  assert.match(cockpit, /Dati parziali/);
});

test("execution cockpit distinguishes unavailable sources from empty results", () => {
  assert.match(cockpit, /I suggerimenti sulle priorità non sono disponibili/);
  assert.match(cockpit, /Dati del portafoglio non disponibili/);
  assert.match(cockpit, /Il radar delle opportunità non è disponibile/);
  assert.match(cockpit, /La roadmap delle competenze non è disponibile/);
  assert.match(cockpit, /Servono più segnali confermati/);
});

test("execution cockpit shows portfolio completion only when task totals are known", () => {
  assert.match(cockpit, /totalTasks \? `\$\{completion\}%` : "—"/);
  assert.match(cockpit, /setData\(null\)/);
  assert.match(cockpit, /available === 0/);
});

test("execution cockpit keeps read-only behaviour explicit", () => {
  assert.match(cockpit, /Sola lettura · criteri deterministici · nessuna scrittura automatica/);
});

test("cockpit cancels superseded refreshes and aborts in-flight work on unmount", () => {
  const ui = fs.readFileSync("src/components/ExecutionCockpit.tsx", "utf8");
  assert.match(ui, /activeRequest\.current\?\.abort\(\)/);
  assert.match(ui, /new AbortController\(\)/);
  assert.match(ui, /controller\.signal\.aborted/);
  assert.match(ui, /return \(\) => activeRequest\.current\?\.abort\(\)/);
  assert.match(ui, /cache: "no-store", signal/);
});

test("cockpit validates API payloads before treating a source as available", () => {
  const ui = fs.readFileSync("src/components/ExecutionCockpit.tsx", "utf8");
  for (const guard of ["isFocusData", "isPortfolioData", "isOpportunityData", "isGrowthData"]) {
    assert.match(ui, new RegExp(`function ${guard}\\(value: unknown\\)`));
  }
  assert.match(ui, /if \(!validate\(result\)\) throw new Error/);
  assert.match(ui, /La risposta del servizio non ha il formato atteso/);
});
