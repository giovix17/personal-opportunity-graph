const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("daily briefing API never exposes raw provider or database exception messages", () => {
  const route = read("src/app/api/briefing/route.ts");
  assert.match(route, /catch \(error\)/);
  assert.match(route, /error: "Il briefing non è al momento disponibile\."/);
  assert.match(route, /status: 503/);
  assert.match(route, /Cache-Control/);
  assert.match(route, /error instanceof Error \? error\.name : "UnknownError"/);
  assert.doesNotMatch(route, /error:\s*e\.message/);
});
