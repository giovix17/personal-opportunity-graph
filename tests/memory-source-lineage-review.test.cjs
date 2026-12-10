const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const route = fs.readFileSync(path.resolve(__dirname, "../src/app/api/memory/route.ts"), "utf8");
const component = fs.readFileSync(path.resolve(__dirname, "../src/components/MemoryReview.tsx"), "utf8");

test("memory review resolves only archive note titles for archive-derived candidates", () => {
  assert.match(route, /archiveNoteIds\s*=\s*\[\.\.\.new Set/);
  assert.match(route, /db\.note\.findMany/);
  assert.match(route, /tags:\s*\{\s*contains:\s*"#chatgpt-archive"\s*\}/);
  assert.match(route, /select:\s*\{\s*id:\s*true,\s*title:\s*true\s*\}/);
  assert.match(route, /sourceTitle:\\s*archiveSourceMatch\\s*\\?\\s*sourceTitleById\\.get/);
});

test("memory review exposes source title, original USER message index and exact evidence excerpt", () => {
  assert.match(component, /sourceTitle\?: string \| null/);
  assert.match(component, /Fonte: \{item\.sourceTitle\}/);
  assert.match(component, /Messaggio USER #\$\{item\.sourceMessageIndex \+ 1\}/);
  assert.match(component, /Evidenza USER:/);
  assert.match(component, /Provenienza incompleta/);
  assert.match(component, /sourceMessageIndex === null/);
});

test("archive source lookup does not return the full note content to the browser", () => {
  const lookup = route.slice(route.indexOf("const sourceNotes"), route.indexOf("const sourceTitleById"));
  assert.match(lookup, /select:\s*\{\s*id:\s*true,\s*title:\s*true\s*\}/);
  assert.doesNotMatch(lookup, /content:\s*true/);
});
