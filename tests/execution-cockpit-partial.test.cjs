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
