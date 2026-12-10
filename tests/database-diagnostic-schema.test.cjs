const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const route = fs.readFileSync("src/app/api/diagnostics/database/route.ts", "utf8");

test("read-only database diagnostics detects privacy and login rate-limit tables", () => {
  const expectedTables = route.slice(route.indexOf("const expectedTables"), route.indexOf("const temporalTables"));
  assert.match(expectedTables, /"PrivacyPreference"/);
  assert.match(expectedTables, /"AuthRateLimit"/);
  assert.match(route, /missingTables = expectedTables\.filter\(table => !presentTables\.has\(table\)\)/);
  assert.match(route, /schemaMigrationRequired: missingTables\.length > 0/);
});
