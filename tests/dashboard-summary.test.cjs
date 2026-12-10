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


test("workspace navigation is URL-addressable and supports browser back/forward", () => {
  const page = read("src/app/page.tsx");
  assert.match(page, /useCallback/);
  assert.match(page, /new URLSearchParams\(window\.location\.search\)/);\n  assert.match(page, /params\.get\("workspace"\)/);
  assert.match(page, /searchParams\.set\("workspace", id\)/);
  assert.match(page, /searchParams\.delete\("workspace"\)/);
  assert.match(page, /addEventListener\("popstate", handlePopState\)/);
  assert.match(page, /hasOwnProperty\.call\(TITLES, id\)/);
  assert.match(page, /onNavigate=\{navigate\}/);
  assert.doesNotMatch(page, /onNavigate=\{setActive\}/);
});
