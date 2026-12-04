const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const filename = path.resolve(__dirname, "../src/lib/memory-quality.ts");
const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(compiled, filename);
const {
  extractUserMessages,
  evidenceIsGrounded,
  isPersonalMemoryCategory,
  isKnowledgeCategory,
  scoreMemoryCandidate,
} = loaded.exports;

test("archive extraction includes USER messages and excludes assistant answers", () => {
  const transcript = [
    "[USER] Mi piace sviluppare prodotti digitali e sto lavorando a un'app.",
    "[ASSISTANT] L'utente è un imprenditore seriale e ama il marketing.",
    "[USER] Vorrei trasformare questa idea in un progetto concreto.",
  ].join("\n\n");
  const userText = extractUserMessages(transcript);
  assert.match(userText, /Mi piace sviluppare prodotti digitali/);
  assert.match(userText, /Vorrei trasformare questa idea/);
  assert.doesNotMatch(userText, /imprenditore seriale/);
  assert.doesNotMatch(userText, /ama il marketing/);
});

test("evidence must be grounded in user-authored text, not assistant text", () => {
  const transcript = [
    "[USER] Puoi aiutarmi a capire come costruire un'app?",
    "[ASSISTANT] Hai detto che sei un imprenditore seriale appassionato di marketing.",
  ].join("\n\n");
  const userText = extractUserMessages(transcript);
  assert.equal(evidenceIsGrounded(userText, "sei un imprenditore seriale appassionato di marketing"), false);
  assert.equal(evidenceIsGrounded(userText, "Puoi aiutarmi a capire come costruire un'app?"), true);
});

test("ambiguous fragments without a USER role marker are not attributed to the user", () => {
  const transcript = "testo troncato senza intestazione\n\n[ASSISTANT] risposta";
  assert.equal(extractUserMessages(transcript), "");
});

test("knowledge category is kept out of the personal memory domain", () => {
  assert.equal(isKnowledgeCategory("knowledge"), true);
  assert.equal(isPersonalMemoryCategory("knowledge"), false);
  assert.equal(scoreMemoryCandidate({
    category: "knowledge",
    statement: "Il principio di derivazione collega il reddito imponibile al risultato civilistico.",
    evidence: "Il reddito imponibile deriva dal risultato civilistico contenuto nel conto economico.",
    confidence: "high",
  }).eligible, false);
});

test("only explicit personal categories can enter profile scoring", () => {
  assert.equal(isPersonalMemoryCategory("interest"), true);
  assert.equal(isPersonalMemoryCategory("skill"), true);
  assert.equal(isPersonalMemoryCategory("project"), true);
  assert.equal(isPersonalMemoryCategory("unknown"), false);
});

test("a study definition does not qualify as a personal interest or skill", () => {
  const result = scoreMemoryCandidate({
    category: "skill",
    statement: "Conosce le cinque forze competitive di Porter.",
    evidence: "Ho studiato le cinque forze competitive di Porter per l'esame di strategia.",
    confidence: "high",
  });
  assert.equal(result.eligible, false);
  assert.ok(result.reasons.length > 0);
});
