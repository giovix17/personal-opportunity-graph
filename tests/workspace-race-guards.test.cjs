const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = relative => fs.readFileSync(path.resolve(__dirname, "..", relative), "utf8");

test("knowledge filters and pagination ignore responses from an earlier scope", () => {
  const source = read("src/components/Knowledge.tsx");
  assert.match(source, /listRequestRef = useRef\(0\)/);
  assert.match(source, /requestId !== listRequestRef\.current/);
  assert.match(source, /loadMoreRequestRef = useRef\(0\)/);
  assert.match(source, /scopeRef\.current !== requestedScope/);
  assert.match(source, /searchRequestRef = useRef\(0\)/);
  assert.match(source, /requestId !== searchRequestRef\.current/);
  assert.match(source, /loadMoreRequestRef\.current \+= 1/);
});

test("knowledge note editor communicates limits and labels fields", () => {
  const source = read("src/components/Knowledge.tsx");
  assert.match(source, /htmlFor="knowledge-note-title"/);
  assert.match(source, /maxLength=\{180\}/);
  assert.match(source, /htmlFor="knowledge-note-content"/);
  assert.match(source, /maxLength=\{20000\}/);
  assert.match(source, /20\.000 caratteri/);
  assert.match(source, /aria-label="Cerca nelle note"/);
  assert.match(source, /aria-pressed=\{scope === "personal"\}/);
});

test("project detail and plan requests cannot overwrite a newly selected project", () => {
  const source = read("src/components/Projects.tsx");
  assert.match(source, /projectRequestRef = useRef\(0\)/);
  assert.match(source, /activeProjectIdRef\.current !== p\.id/);
  assert.match(source, /planRequestRef = useRef\(0\)/);
  assert.match(source, /activeProjectIdRef\.current !== projectId/);
  assert.match(source, /current\?\.id === projectId/);
});

test("project detail and command palette expose accessible dialog behavior", () => {
  const projects = read("src/components/Projects.tsx");
  const palette = read("src/components/CommandPalette.tsx");
  assert.match(projects, /role="dialog" aria-modal="true" aria-labelledby="project-dialog-title"/);
  assert.match(projects, /event\.key === "Escape"/);
  assert.match(projects, /event\.key !== "Tab"/);
  assert.match(projects, /dialogRef\.current\?\.querySelectorAll/);
  assert.match(palette, /role="dialog" aria-modal="true"/);
  assert.match(palette, /event\.key !== "Tab"/);
  assert.match(palette, /previousFocusRef\.current\.focus\(\)/);
});
