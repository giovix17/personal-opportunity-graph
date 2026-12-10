const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const page = fs.readFileSync("src/app/page.tsx", "utf8");
const palette = fs.readFileSync("src/components/CommandPalette.tsx", "utf8");
const projects = fs.readFileSync("src/components/Projects.tsx", "utf8");
const workHub = fs.readFileSync("src/components/WorkHub.tsx", "utf8");
const graph = fs.readFileSync("src/components/GraphView.tsx", "utf8");
const knowledge = fs.readFileSync("src/components/Knowledge.tsx", "utf8");
const notesApi = fs.readFileSync("src/app/api/notes/route.ts", "utf8");
const searchApi = fs.readFileSync("src/app/api/search/route.ts", "utf8");

test("global search preserves selected record identity in workspace URLs and browser history", () => {
  assert.match(page, /focusId/);
  assert.match(page, /focusKind/);
  assert.match(page, /window\.history\.pushState\(\{ workspace: id, focus \}/);
  assert.match(page, /window\.addEventListener\("popstate", handlePopState\)/);
  assert.match(palette, /navigate\(result\.section, \{ id: result\.id, kind: result\.kind \}\)/);
});

test("project search results open the selected project instead of only its section", () => {
  assert.match(page, /<WorkHub focusProjectId=/);
  assert.match(projects, /export function Projects\(\{ focusProjectId \}/);
  assert.match(projects, /setActiveProject\(null\)/);
  assert.match(projects, /items\.find\(project => project\.id === focusProjectId\)/);
  assert.match(projects, /void openProject\(target\)/);
  assert.match(workHub, /if \(focusProjectId\) setActive\("projects"\)/);
});

test("graph search results open the selected node inspector", () => {
  assert.match(page, /<GraphView focusNodeId=/);
  assert.match(graph, /allNodes\.find\(node => node\.id === focusNodeId\)/);
  assert.match(graph, /setSelectedNode\(null\)/);
  assert.match(graph, /setFilter\("ALL"\)/);
  assert.match(graph, /setSelectedNode\(\{ id: target\.id, data: \{ \.\.\.target \} \}\)/);
});

test("note search results load the exact note through an authenticated no-store endpoint", () => {
  assert.match(page, /<Knowledge focusNoteId=/);
  assert.match(notesApi, /searchParams\.get\("id"\)/);
  assert.match(notesApi, /db\.note\.findUnique\(\{ where: \{ id: noteId \} \}\)/);
  assert.match(notesApi, /private, no-store, max-age=0/);
  assert.match(knowledge, /\/api\/notes\?id=/);
  assert.match(knowledge, /setNotes\(\[\]\)/);
  assert.match(knowledge, /setNotes\(\[note\]\)/);
  assert.match(knowledge, /#chatgpt-archive/);
  assert.match(knowledge, /#chatgpt-insight/);
  assert.match(knowledge, /Torna all’elenco/);
  assert.match(knowledge, /void load\(scope\)/);
});

test("global search does not surface graph records hidden from the graph workspace", () => {
  assert.match(searchApi, /confidence: \{ not: "REJECTED" \}/);
  assert.match(searchApi, /source: \{ startsWith: "chatgpt-archive:" \}/);
  assert.match(searchApi, /type: "KNOWLEDGE"/);
});
