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
  extractUserMessageList,
  findUserMessageIndex,
  evidenceIsGroundedInSingleUserMessage,
  evidenceIsGrounded,
  isPersonalMemoryCategory,
  isKnowledgeCategory,
  scoreMemoryCandidate,
  appendUniqueTags,
} = loaded.exports;

test("archive extraction includes USER messages and excludes assistant answers", () => {
  const transcript = [
    "[USER] Mi piace sviluppare prodotti digitali e sto lavorando a un'app.",
    "[ASSISTANT] L'utente è un imprenditore seriale e ama il marketing.",
    "[PYTHON] output tecnico che non deve essere attribuito all'utente.",
    "[USER] Vorrei trasformare questa idea in un progetto concreto.",
  ].join("\n\n");
  const userText = extractUserMessages(transcript);
  assert.match(userText, /Mi piace sviluppare prodotti digitali/);
  assert.match(userText, /Vorrei trasformare questa idea/);
  assert.doesNotMatch(userText, /imprenditore seriale/);
  assert.doesNotMatch(userText, /output tecnico/);
});

test("evidence is validated only against USER-authored text", () => {
  const transcript = [
    "[USER] Puoi aiutarmi a capire come costruire un'app?",
    "[ASSISTANT] Hai detto che sei un imprenditore seriale appassionato di marketing.",
  ].join("\n\n");
  const userText = extractUserMessages(transcript);
  assert.equal(evidenceIsGrounded(userText, "sei un imprenditore seriale appassionato di marketing"), false);
  assert.equal(evidenceIsGrounded(userText, "Puoi aiutarmi a capire come costruire un'app?"), true);
});

test("ambiguous fragments without an explicit USER marker are excluded", () => {
  const transcript = "testo troncato senza intestazione\n\n[ASSISTANT] risposta";
  assert.equal(extractUserMessages(transcript), "");
});

test("knowledge is a separate domain and cannot qualify as a personal-memory category", () => {
  assert.equal(isKnowledgeCategory("knowledge"), true);
  assert.equal(isPersonalMemoryCategory("knowledge"), false);
  assert.equal(scoreMemoryCandidate({
    category: "knowledge",
    statement: "Il principio di derivazione collega il reddito imponibile al risultato civilistico.",
    evidence: "Il reddito imponibile deriva dal risultato civilistico contenuto nel conto economico.",
    confidence: "high",
  }).eligible, false);
});

test("personal profile accepts only explicitly supported categories", () => {
  assert.equal(isPersonalMemoryCategory("interest"), true);
  assert.equal(isPersonalMemoryCategory("skill"), true);
  assert.equal(isPersonalMemoryCategory("project"), true);
  assert.equal(isPersonalMemoryCategory("unknown"), false);
});

test("a study definition is not enough to prove a personal skill", () => {
  const result = scoreMemoryCandidate({
    category: "skill",
    statement: "Conosce le cinque forze competitive di Porter.",
    evidence: "Ho studiato le cinque forze competitive di Porter per l'esame di strategia.",
    confidence: "high",
  });
  assert.equal(result.eligible, false);
  assert.ok(result.reasons.length > 0);
});

test("archive analyzer keeps knowledge notes out of the personal graph", () => {
  const routePath = path.resolve(__dirname, "../src/app/api/import/chatgpt/analyze/route.ts");
  const route = fs.readFileSync(routePath, "utf8");
  assert.match(route, /evidenceIsGroundedInSingleUserMessage\(source\.content, item\.evidence\)/);
  assert.match(route, /for \(const item of personalInsights\)/);
  assert.match(route, /#chatgpt-knowledge/);
  assert.doesNotMatch(route, /knowledge:\s*"KNOWLEDGE"/);
  assert.match(route, /open_loop\|knowledge/);
});

test("role markers are recognized even when messages are separated by one newline", () => {
  const transcript = "[USER] Ho iniziato un progetto personale.\n[ASSISTANT] Risposta dell'assistente.\n[USER] Voglio continuare il progetto.";
  const userText = extractUserMessages(transcript);
  assert.match(userText, /Ho iniziato un progetto personale/);
  assert.match(userText, /Voglio continuare il progetto/);
  assert.doesNotMatch(userText, /Risposta dell'assistente/);
});

test("study material can enter knowledge notes but never becomes personal memory", () => {
  const routePath = path.resolve(__dirname, "../src/app/api/import/chatgpt/analyze/route.ts");
  const route = fs.readFileSync(routePath, "utf8");
  assert.match(route, /classificali esclusivamente come knowledge/i);
  assert.match(route, /non produrre insight personali/i);
  assert.match(route, /PROFILO PERSONALE/);
});


test("AI health GET reports configuration without running live provider probes", () => {
  const routePath = path.resolve(__dirname, "../src/app/api/ai/health/route.ts");
  const route = fs.readFileSync(routePath, "utf8");
  const getHandler = route.slice(route.indexOf("export async function GET"), route.indexOf("// Actual network probes"));
  assert.match(getHandler, /getAIProviderConfiguration/);
  assert.doesNotMatch(getHandler, /runAIProviderDiagnostics/);
  assert.match(route, /export async function POST/);
  assert.match(route, /runAIProviderDiagnostics\(\)/);
});

test("AI provider configuration exposes only provider names and free-only policy", () => {
  const providerPath = path.resolve(__dirname, "../src/lib/openai.ts");
  const provider = fs.readFileSync(providerPath, "utf8");
  assert.match(provider, /export function getAIProviderConfiguration/);
  assert.match(provider, /paidFallbackEnabled: false/);
  assert.match(provider, /freeOnly: true/);
  assert.doesNotMatch(provider, /process\.env\.(?:GEMINI_API_KEY|GROQ_API_KEY|OPENROUTER_API_KEY)\s*[,}]/);
});


test("Next.js sends baseline browser security headers", () => {
  const configPath = path.resolve(__dirname, "../next.config.js");
  const config = fs.readFileSync(configPath, "utf8");
  for (const header of ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Strict-Transport-Security"]) {
    assert.ok(config.includes(header), `Missing security header: ${header}`);
  }
});


test("AI settings use quota-safe GET for configuration and explicit POST for live diagnostics", () => {
  const settingsPath = path.resolve(__dirname, "../src/components/Settings.tsx");
  const settings = fs.readFileSync(settingsPath, "utf8");
  assert.match(settings, /fetch\("\/api\/ai\/health", \{ cache: "no-store" \}\)/);
  assert.match(settings, /fetch\("\/api\/ai\/health", \{ method: "POST", cache: "no-store" \}\)/);
  assert.match(settings, /providerConfig\.providers/);
  assert.match(settings, /attualmente Netlify/);
});


test("archive analyzer skips provider calls when no USER-authored text exists", () => {
  const routePath = path.resolve(__dirname, "../src/app/api/import/chatgpt/analyze/route.ts");
  const route = fs.readFileSync(routePath, "utf8");
  assert.match(route, /filter\(item => item\.transcript\.trim\(\)\.length > 0\)/);
  assert.match(route, /#chatgpt-no-user-text/);
  assert.match(route, /if \(sourcePayload\.length === 0\)/);
  assert.match(route, /skippedNoUserText/);
});


test("category-specific evidence prevents vague statements becoming projects or decisions", () => {
  const project = scoreMemoryCandidate({
    category: "project",
    statement: "Mi interessa molto la tecnologia e l'intelligenza artificiale.",
    evidence: "Mi interessa molto la tecnologia e l'intelligenza artificiale, sono argomenti che seguo.",
    confidence: "high",
  });
  assert.equal(project.eligible, false);
  assert.ok(project.reasons.some(reason => reason.includes("categoria personale")));
  const decision = scoreMemoryCandidate({
    category: "decision",
    statement: "Preferisco utilizzare strumenti gratuiti per i miei progetti.",
    evidence: "Preferisco utilizzare strumenti gratuiti per i miei progetti perché non voglio sostenere costi.",
    confidence: "high",
  });
  assert.equal(decision.eligible, false);
});

test("archive tags are appended idempotently without duplicates", () => {
  assert.equal(
    appendUniqueTags("#chatgpt-archive #chatgpt-analyzed", "#chatgpt-analyzed", "#chatgpt-no-user-text"),
    "#chatgpt-archive #chatgpt-analyzed #chatgpt-no-user-text",
  );
});


test("knowledge and unknown graph types can never enter personal memory review", () => {
  const { categoryForPersonalNodeType, isReviewablePersonalNodeType } = loaded.exports;
  assert.equal(isReviewablePersonalNodeType("KNOWLEDGE"), false);
  assert.equal(categoryForPersonalNodeType("KNOWLEDGE"), "knowledge");
  assert.equal(isReviewablePersonalNodeType("INTEREST"), true);
  assert.equal(categoryForPersonalNodeType("INTEREST"), "interest");
  assert.equal(isReviewablePersonalNodeType("UNRECOGNIZED"), false);
  assert.equal(categoryForPersonalNodeType("UNRECOGNIZED"), "unknown");
});

test("memory review excludes knowledge nodes and refuses direct confirmation attempts", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/app/api/memory/route.ts"), "utf8");
  assert.match(route, /type: \{ in: Object\.keys\(PERSONAL_NODE_TYPE_CATEGORIES\) \}/);
  assert.match(route, /isReviewablePersonalNodeType\(existing\.type\)/);
  assert.match(route, /appartiene alla base di conoscenza/);
  assert.match(route, /categoryForPersonalNodeType\(existing\.type\)/);
});


test("evidence must be contained in one USER message and cannot be stitched across messages", () => {
  const transcript = [
    "[USER] Mi piace sviluppare prodotti digitali con strumenti open source.",
    "[ASSISTANT] Risposta non attribuibile.",
    "[USER] Preferisco costruire applicazioni con database PostgreSQL.",
  ].join("\\n");
  assert.equal(extractUserMessageList(transcript).length, 2);
  assert.equal(findUserMessageIndex(transcript, "Mi piace sviluppare prodotti digitali con strumenti open source."), 0);
  assert.equal(findUserMessageIndex(transcript, "Preferisco costruire applicazioni con database PostgreSQL."), 1);
  assert.equal(evidenceIsGroundedInSingleUserMessage(transcript, "sviluppare prodotti digitali con strumenti open source. Preferisco costruire applicazioni"), false);
  assert.equal(findUserMessageIndex(transcript, "frase non presente nella fonte originale"), null);
});

test("archive analyzer anchors every candidate to one original USER message index", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/app/api/import/chatgpt/analyze/route.ts"), "utf8");
  assert.match(route, /evidenceIsGroundedInSingleUserMessage\(source\.content, item\.evidence\)/);
  assert.match(route, /findUserMessageIndex\(source\.content, evidence\)/);
  assert.match(route, /Indice messaggio USER:/);
});
