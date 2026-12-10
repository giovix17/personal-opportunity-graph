const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const route = fs.readFileSync("src/app/api/search/route.ts", "utf8");

test("search API returns only the fields required by the command palette", () => {
  assert.match(route, /select: \{ id: true, label: true, type: true \}/);
  assert.match(route, /select: \{ id: true, name: true \}/);
  assert.match(route, /select: \{ id: true, title: true \}/);
  assert.match(route, /Never serialize[\s\S]*complete note bodies/);
});

test("search API bounds query length and result volume", () => {
  assert.match(route, /MAX_QUERY_LENGTH = 120/);
  assert.match(route, /q\.length > MAX_QUERY_LENGTH/);
  assert.match(route, /RESULT_LIMIT = 8/);
  assert.equal((route.match(/take: RESULT_LIMIT/g) || []).length, 3);
});

test("search responses are private and non-cacheable", () => {
  assert.match(route, /private, no-store, max-age=0/);
  assert.match(route, /headers: privateHeaders/);
});

test("search result destinations match the workspace navigation model", () => {
  assert.match(route, /section: "graph", kind: "node"/);
  assert.match(route, /section: "work", kind: "project"/);
  assert.match(route, /section: "knowledge", kind: "note"/);
});
