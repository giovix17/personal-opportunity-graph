const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const filename = path.resolve(__dirname, "../src/lib/memory-facts.ts");
const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(compiled, filename);
const { detectPropertyContradiction, validityIntervalsOverlap, getFactFreshness, confirmedFactPatch, supersededFactPatch, normalizeFactValue } = loaded.exports;

test("contradictions compare property, subject and context rather than entity alone", () => {
  const a = { subjectKey: "user", propertyKey: "work.location", value: "Roma", contextKey: "primary_job" };
  assert.equal(detectPropertyContradiction(a, { ...a, value: "Milano" }), true);
  assert.equal(detectPropertyContradiction(a, { ...a, propertyKey: "home.location", value: "Milano" }), false);
  assert.equal(detectPropertyContradiction(a, { ...a, contextKey: "travel", value: "Milano" }), false);
  assert.equal(detectPropertyContradiction(a, { ...a, subjectKey: "company", value: "Milano" }), false);
});

test("non-overlapping validity windows are not contradictions", () => {
  const a = { subjectKey: "user", propertyKey: "work.location", value: "Roma", validFrom: "2024-01-01", validTo: "2025-01-01" };
  const b = { subjectKey: "user", propertyKey: "work.location", value: "Milano", validFrom: "2025-01-01", validTo: null };
  assert.equal(validityIntervalsOverlap(a, b), false);
  assert.equal(detectPropertyContradiction(a, b), false);
});

test("unknown validity boundaries remain potentially overlapping", () => {
  const a = { subjectKey: "user", propertyKey: "work.location", value: "Roma", validFrom: null, validTo: null };
  const b = { ...a, value: "Milano" };
  assert.equal(validityIntervalsOverlap(a, b), true);
  assert.equal(detectPropertyContradiction(a, b), true);
});

test("only confirmed facts with an explicit last verification can become stale", () => {
  const now = new Date("2026-12-04T12:00:00.000Z");
  assert.equal(getFactFreshness({ status: "PROPOSED", lastVerifiedAt: "2020-01-01" }, now).state, "unconfirmed");
  assert.equal(getFactFreshness({ status: "CONFIRMED", lastVerifiedAt: null }, now).state, "unverified");
  assert.equal(getFactFreshness({ status: "CONFIRMED", lastVerifiedAt: "2026-06-01T12:00:00.000Z" }, now).state, "stale");
  assert.equal(getFactFreshness({ status: "CONFIRMED", lastVerifiedAt: "2026-11-30T12:00:00.000Z" }, now).state, "current");
});

test("manual confirmation starts a new validity window without inventing an older date", () => {
  const now = new Date("2026-12-04T12:00:00.000Z");
  assert.deepEqual(confirmedFactPatch(now), {
    status: "CONFIRMED", confirmedAt: now, lastVerifiedAt: now, validFrom: now,
  });
  const historical = new Date("2024-01-01T00:00:00.000Z");
  assert.equal(confirmedFactPatch(now, historical).validFrom, historical);
});

test("superseding a fact closes its validity and keeps the successor reference", () => {
  const now = new Date("2026-12-04T12:00:00.000Z");
  assert.deepEqual(supersededFactPatch(now, "fact-new"), {
    validTo: now, supersededById: "fact-new", status: "SUPERSEDED",
  });
});


test("reconfirmation preserves the original valid-from and first-confirmed timestamps", () => {\n  const now = new Date("2026-12-04T12:00:00.000Z");\n  const originalValidFrom = new Date("2024-03-10T00:00:00.000Z");\n  const originalConfirmedAt = new Date("2024-03-12T00:00:00.000Z");\n  const patch = confirmedFactPatch(now, originalValidFrom, originalConfirmedAt);\n  assert.equal(patch.validFrom, originalValidFrom);\n  assert.equal(patch.confirmedAt, originalConfirmedAt);\n  assert.equal(patch.lastVerifiedAt, now);\n});\n\ntest("exact normalization does not collapse semantically different values", () => {\n  assert.equal(normalizeFactValue("  Roma  "), normalizeFactValue("roma"));\n  assert.notEqual(normalizeFactValue("Roma"), normalizeFactValue("Milano"));\n  assert.notEqual(normalizeFactValue("Roma"), normalizeFactValue("Roma centro"));\n});\n