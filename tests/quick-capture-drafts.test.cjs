const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const capture = fs.readFileSync("src/components/QuickAdd.tsx", "utf8");

test("quick capture restores and persists a bounded local draft", () => {
  assert.match(capture, /DRAFT_KEY = "pis-quick-capture-draft-v1"/);
  assert.match(capture, /MAX_LENGTH = 5000/);
  assert.match(capture, /window\.localStorage\.getItem\(DRAFT_KEY\)/);
  assert.match(capture, /window\.localStorage\.setItem\(DRAFT_KEY, content\)/);
  assert.match(capture, /draft\.slice\(0, MAX_LENGTH\)/);
});

test("quick capture removes the draft only after a successful save", () => {
  assert.match(capture, /if \(!response\.ok\) throw new Error/);
  assert.match(capture, /window\.localStorage\.removeItem\(DRAFT_KEY\)/);
  assert.match(capture, /toast\.success\("Idea salvata nell'Incubatore!"\)/);
});

test("quick capture modal has focus management and keyboard navigation", () => {
  assert.match(capture, /previousFocusRef/);
  assert.match(capture, /textareaRef\.current\?\.focus\(\)/);
  assert.match(capture, /previousFocusRef\.current\.focus\(\)/);
  assert.match(capture, /aria-modal="true"/);
  assert.match(capture, /event\.key !== "Tab"/);
  assert.match(capture, /event\.key === "Escape"/);
});

test("quick capture remains usable when local storage is unavailable", () => {
  assert.match(capture, /Salvataggio della bozza non disponibile/);
  assert.match(capture, /catch \{/);
  assert.match(capture, /disabled=\{saving\}/);
  assert.match(capture, /disabled=\{saving \|\| !content\.trim\(\)\}/);
});

test("quick capture does not submit while an IME composition is active", () => {
  assert.match(capture, /!event\.nativeEvent\.isComposing/);
});
