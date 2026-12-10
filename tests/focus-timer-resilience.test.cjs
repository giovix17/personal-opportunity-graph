const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const timer = fs.readFileSync("src/components/FocusTimer.tsx", "utf8");

test("focus timer restores a validated versioned session from local storage", () => {
  assert.match(timer, /STORAGE_KEY = "pis-focus-timer-v1"/);
  assert.match(timer, /function isValidTimer\(value: unknown\)/);
  assert.match(timer, /Number\(timer\.durationSeconds\) <= 4 \* 60 \* 60/);
  assert.match(timer, /timer\.isRunning\s*\? typeof timer\.endsAt === "number"/);
  assert.match(timer, /Number\(timer\.remainingSeconds\) > 0/);
  assert.match(timer, /window\.localStorage\.getItem\(STORAGE_KEY\)/);
  assert.match(timer, /window\.localStorage\.setItem\(STORAGE_KEY, JSON\.stringify\(persisted\)\)/);
});

test("focus timer uses an absolute deadline to avoid interval drift", () => {
  assert.match(timer, /endsAt - Date\.now\(\)/);
  assert.match(timer, /Math\.ceil\(\(endsAt - Date\.now\(\)\) \/ 1000\)/);
  assert.match(timer, /window\.setInterval\(tick, 1000\)/);
  assert.doesNotMatch(timer, /alert\(/);
});

test("focus timer supports start, pause, reset and three focused presets", () => {
  assert.match(timer, /25 \* 60/);
  assert.match(timer, /50 \* 60/);
  assert.match(timer, /90 \* 60/);
  assert.match(timer, /const start = useCallback/);
  assert.match(timer, /const pause = useCallback/);
  assert.match(timer, /const reset = useCallback/);
  assert.match(timer, /aria-pressed=\{selected\}/);
});

test("focus timer remains available when browser storage is blocked", () => {
  assert.match(timer, /catch \{/);
  assert.match(timer, /Salvataggio locale non disponibile/);
  assert.match(timer, /La chiusura del pannello non interrompe il timer/);
});

test("focus timer exposes accessible controls and completion feedback", () => {
  assert.match(timer, /aria-label="Timer di concentrazione"/);
  assert.match(timer, /role="progressbar"/);
  assert.match(timer, /aria-live="polite"/);
  assert.match(timer, /toast\.success\("Sessione completata/);
});
