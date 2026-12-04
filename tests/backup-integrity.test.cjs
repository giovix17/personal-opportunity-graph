const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const filename = path.resolve(__dirname, "../src/lib/backup-integrity.ts");
const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(compiled, filename);
const { createBackupIntegrity, verifyBackupIntegrity } = loaded.exports;

test("backup checksum is deterministic regardless of object key order", () => {
  const first = { nodes: [{ id: "n1", label: "Idea" }], meta: { version: 4, owner: "local" } };
  const reordered = { meta: { owner: "local", version: 4 }, nodes: [{ label: "Idea", id: "n1" }] };
  assert.equal(createBackupIntegrity(first).checksum, createBackupIntegrity(reordered).checksum);
});

test("backup integrity detects changed, missing and unsupported data", () => {
  const data = { nodes: [{ id: "n1" }], decisions: [] };
  const integrity = createBackupIntegrity(data);
  assert.equal(verifyBackupIntegrity(data, integrity), true);
  assert.equal(verifyBackupIntegrity({ nodes: [{ id: "n1", label: "changed" }], decisions: [] }, integrity), false);
  assert.equal(verifyBackupIntegrity({ nodes: [{ id: "n1" }] }, integrity), false);
  assert.equal(verifyBackupIntegrity(data, { algorithm: "MD5", checksum: integrity.checksum }), false);
});

test("backup manifest includes record counts for every exported collection", () => {
  const integrity = createBackupIntegrity({ nodes: [{ id: "1" }, { id: "2" }], decisions: [], scalar: "v" });
  assert.deepEqual(integrity.recordCounts, { nodes: 2, decisions: 0, scalar: null });
});
