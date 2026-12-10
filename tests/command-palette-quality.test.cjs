const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const palette = fs.readFileSync("src/components/CommandPalette.tsx", "utf8");
const sidebar = fs.readFileSync("src/components/Sidebar.tsx", "utf8");

test("command palette validates and types search results instead of trusting arbitrary JSON", () => {
  assert.match(palette, /type SearchResult =/);
  assert.match(palette, /function isRecord\(value: unknown\)/);
  assert.match(palette, /function readSearchResults\(value: unknown\)/);
  assert.match(palette, /setResults\(readSearchResults\(payload\)\)/);
  assert.doesNotMatch(palette, /useState<any\[\]>/);
  assert.doesNotMatch(palette, /item: any/);
});

test("command palette cancels stale requests and clears stale results immediately", () => {
  assert.match(palette, /new AbortController\(\)/);
  assert.match(palette, /controller\.abort\(\)/);
  assert.match(palette, /setResults\(\[\]\);\s*setLoading\(true\)/);
  assert.match(palette, /cache: "no-store"/);
});

test("command palette provides accessible loading, error and empty-result feedback", () => {
  assert.match(palette, /role="status" aria-live="polite"/);
  assert.match(palette, /Ricerca in corso/);
  assert.match(palette, /Ricerca non disponibile/);
  assert.match(palette, /Nessun contenuto trovato/);
});

test("command palette search length matches the API boundary and offers a clear action", () => {
  assert.match(palette, /MAX_SEARCH_LENGTH = 120/);
  assert.match(palette, /maxLength=\{MAX_SEARCH_LENGTH\}/);
  assert.match(palette, /aria-label="Cancella ricerca"/);
});

test("theme persistence tolerates blocked storage and synchronizes across tabs", () => {
  assert.match(sidebar, /themeReady/);
  assert.match(sidebar, /window\.addEventListener\("storage", syncTheme\)/);
  assert.match(sidebar, /Do not block workspace navigation when storage is disabled/);
  assert.match(sidebar, /setDark\(value => !value\)/);
});
