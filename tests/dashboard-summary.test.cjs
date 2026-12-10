const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("dashboard summary uses database aggregates instead of loading full collections", () => {
  const route = read("src/app/api/dashboard/summary/route.ts");
  assert.match(route, /export const dynamic = "force-dynamic"/);
  assert.match(route, /db\.graphNode\.count\(/);
  assert.match(route, /db\.graphEdge\.count\(/);
  assert.match(route, /db\.opportunity\.count\(/);
  assert.match(route, /db\.graphNode\.groupBy\(/);
  assert.match(route, /confidence: \{ not: "REJECTED" \}/);
  assert.match(route, /chatgpt-archive:/);
  assert.doesNotMatch(route, /\.findMany\(/);
});

test("home dashboard consumes the aggregate endpoint and does not fetch full graph collections", () => {
  const overview = read("src/components/Overview.tsx");
  assert.match(overview, /fetch\("\/api\/dashboard\/summary"/);
  assert.doesNotMatch(overview, /fetch\("\/api\/graph"/);
  assert.doesNotMatch(overview, /fetch\("\/api\/opportunities"/);
  assert.match(overview, /Number\.isSafeInteger/);
  assert.match(overview, /setLoading\(false\)/);
});
