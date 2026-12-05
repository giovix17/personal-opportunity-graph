const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const filename = path.resolve(__dirname, "../src/lib/archive-retrieval.ts");
const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(compiled, filename);
const { mergeArchiveSearchHits, formatArchiveContext } = loaded.exports;

test("hybrid retrieval deduplicates sources found by both methods", () => {
  const semantic = [
    { id: "a", title: "A", content: "sem", score: 0.91 },
    { id: "b", title: "B", content: "sem", score: 0.82 },
  ];
  const lexical = [
    { id: "b", title: "B", content: "fts", score: 0.4 },
    { id: "c", title: "C", content: "fts", score: 0.3 },
  ];
  const hits = mergeArchiveSearchHits(semantic, lexical);
  assert.equal(hits.length, 3);
  assert.deepEqual(hits.map(hit => hit.id), ["a", "b", "c"]);
  assert.equal(hits[0].method, "semantica");
  assert.equal(hits[1].method, "ibrida");
  assert.equal(hits[2].method, "testuale");
});

test("hybrid retrieval respects the requested limit and preserves semantic priority", () => {
  const semantic = [{ id: "s", title: "S", content: "semantic", score: 0.8 }];
  const lexical = [
    { id: "l1", title: "L1", content: "one", score: 0.9 },
    { id: "l2", title: "L2", content: "two", score: 0.7 },
  ];
  assert.deepEqual(mergeArchiveSearchHits(semantic, lexical, 2).map(hit => hit.id), ["s", "l1"]);
});

test("archive context is explicit when no source matches and labels retrieval method", () => {
  assert.equal(formatArchiveContext([]), "Nessuna conversazione dell'archivio recuperata.");
  const formatted = formatArchiveContext([{ id: "a", title: "Fonte", content: "Testo", score: 0.75, method: "ibrida" }]);
  assert.match(formatted, /recupero ibrida/);
  assert.match(formatted, /Testo/);
});
