const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const route = fs.readFileSync("src/app/api/export/route.ts", "utf8");

test("backup v3 includes temporal memory, decisions and privacy preferences", () => {
  for (const model of [
    "memoryFact.findMany()", "memoryEvent.findMany()", "memoryRelation.findMany()",
    "contradiction.findMany()", "decisionRecord.findMany()", "privacyPreference.findMany()",
  ]) assert.ok(route.includes(model), `missing export query: ${model}`);
  assert.match(route, /version: 3/);
  assert.match(route, /memoryFacts: memoryFacts\.value/);
  assert.match(route, /memoryEvents: memoryEvents\.value/);
  assert.match(route, /memoryRelations: memoryRelations\.value/);
  assert.match(route, /contradictions: contradictions\.value/);
  assert.match(route, /decisions: decisions\.value/);
  assert.match(route, /privacyPreferences: privacyPreference\.value/);
});

test("backup reports optional models missing because additive migrations are not deployed", () => {
  assert.match(route, /PrismaClientKnownRequestError/);
  assert.match(route, /error\.code === "P2021"/);
  assert.match(route, /omittedOptionalModels/);
  assert.match(route, /all other database failures must fail the export/);
  assert.match(route, /throw error/);
});

test("backup contains a verifiable SHA-256 integrity manifest", () => {
  assert.match(route, /function canonicalJson\(value: unknown\)/);
  assert.match(route, /Object\.keys\(record\)\.sort\(\)/);
  assert.match(route, /createHash\("sha256"\)/);
  assert.match(route, /algorithm: "SHA-256"/);
  assert.match(route, /digest: sha256/);
  assert.match(route, /excluding the integrity field/);
});

test("backup is private, non-cacheable and does not export authentication rate-limit records", () => {
  assert.match(route, /Cache-Control/);
  assert.match(route, /no-store, max-age=0/);
  assert.match(route, /X-Content-Type-Options/);
  assert.doesNotMatch(route, /authRateLimit\.findMany/);
});

test("Settings describes the integrity manifest and downloads with the v3 filename", () => {
  const settings = fs.readFileSync("src/components/Settings.tsx", "utf8");
  assert.match(settings, /personal-intelligence-system-backup-v3\.json/);
  assert.match(settings, /manifest SHA-256/);
});

test("backup integrity verification runs locally in the browser without uploading the file", () => {
  const settings = fs.readFileSync("src/components/Settings.tsx", "utf8");
  assert.match(settings, /await file\.text\(\)/);
  assert.match(settings, /window\.crypto\.subtle\.digest\("SHA-256"/);
  assert.match(settings, /delete payload\.integrity/);
  assert.match(settings, /actual !== manifest\.digest/);
  assert.match(settings, /Il file non viene caricato né inviato a servizi esterni/);
  assert.match(settings, /file\.size > 100 \* 1024 \* 1024/);
});
