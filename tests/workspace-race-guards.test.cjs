const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = relative => fs.readFileSync(path.resolve(__dirname, "..", relative), "utf8");

test("knowledge filters and pagination ignore responses from an earlier scope", () => {
  const source = read("src/components/Knowledge.tsx");
  assert.match(source, /listRequestRef = useRef\(0\)/);
  assert.match(source, /requestId !== listRequestRef\.current/);
  assert.match(source, /loadMoreRequestRef = useRef\(0\)/);
  assert.match(source, /scopeRef\.current !== requestedScope/);
  assert.match(source, /searchRequestRef = useRef\(0\)/);
  assert.match(source, /requestId !== searchRequestRef\.current/);
  assert.match(source, /loadMoreRequestRef\.current \+= 1/);
});

test("knowledge note editor communicates limits and labels fields", () => {
  const source = read("src/components/Knowledge.tsx");
  assert.match(source, /htmlFor="knowledge-note-title"/);
  assert.match(source, /maxLength=\{180\}/);
  assert.match(source, /htmlFor="knowledge-note-content"/);
  assert.match(source, /maxLength=\{20000\}/);
  assert.match(source, /20\.000 caratteri/);
  assert.match(source, /aria-label="Cerca nelle note"/);
  assert.match(source, /aria-pressed=\{scope === "personal"\}/);
});

test("project detail and plan requests cannot overwrite a newly selected project", () => {
  const source = read("src/components/Projects.tsx");
  assert.match(source, /projectRequestRef = useRef\(0\)/);
  assert.match(source, /activeProjectIdRef\.current !== p\.id/);
  assert.match(source, /planRequestRef = useRef\(0\)/);
  assert.match(source, /activeProjectIdRef\.current !== projectId/);
  assert.match(source, /current\?\.id === projectId/);
});

test("project detail and command palette expose accessible dialog behavior", () => {
  const projects = read("src/components/Projects.tsx");
  const palette = read("src/components/CommandPalette.tsx");
  assert.match(projects, /role="dialog" aria-modal="true" aria-labelledby="project-dialog-title"/);
  assert.match(projects, /event\.key === "Escape"/);
  assert.match(projects, /event\.key !== "Tab"/);
  assert.match(projects, /dialogRef\.current\?\.querySelectorAll/);
  assert.match(palette, /role="dialog" aria-modal="true"/);
  assert.match(palette, /event\.key !== "Tab"/);
  assert.match(palette, /previousFocusRef\.current\.focus\(\)/);
});

test("thesis AI responses are scoped to the currently selected section", () => {
  const source = read("src/components/Thesis.tsx");
  assert.match(source, /aiRequestRef = useRef\(0\)/);
  assert.match(source, /activeSectionIdRef\.current === sectionId/);
  assert.match(source, /if \(!response\.ok\) throw new Error\(data\.error \|\| "Eliminazione non riuscita\."/);
});

test("capture controls match server limits and accepted image formats", () => {
  const source = read("src/components/Capture.tsx");
  assert.match(source, /maxLength=\{12000\}/);
  assert.match(source, /accept="image\/png,image\/jpeg,image\/webp"/);
  assert.match(source, /aria-label="Testo da analizzare"/);
  assert.match(source, /text\.length > 12000/);
});

test("opportunity validation and SWOT results are scoped to the latest request", () => {
  const source = read("src/components/Opportunities.tsx");
  assert.match(source, /validationRequestRef = useRef\(0\)/);
  assert.match(source, /requestId === validationRequestRef\.current/);
  assert.match(source, /swotRequestRef = useRef\(0\)/);
  assert.match(source, /requestId === swotRequestRef\.current/);
  assert.match(source, /if \(convertingId\) return/);
  assert.match(source, /const closeSwot = \(\) =>/);
});

test("skill level controls prevent concurrent writes and expose selected state", () => {
  const source = read("src/components/Skills.tsx");
  assert.match(source, /updatingSkillsRef = useRef\(new Set<string>\(\)\)/);
  assert.match(source, /updatingSkillsRef\.current\.has\(id\)/);
  assert.match(source, /aria-pressed=\{s\.currentLevel === lvl\}/);
  assert.match(source, /Non hai ancora registrato competenze/);
});

test("project tasks remain available when related-content search is unavailable", () => {
  const source = read("src/components/Projects.tsx");
  assert.match(source, /Promise\.allSettled\(\[/);
  assert.match(source, /taskResult\.status === "rejected"/);
  assert.match(source, /searchAvailable && Array\.isArray\(searchData\.nodes\)/);
  assert.match(source, /Attività caricate; il contesto correlato non è disponibile/);
});

test("archive completeness audit verifies every expected source chunk by checksum", () => {
  const audit = read("src/app/api/import/chatgpt/audit/route.ts");
  assert.match(audit, /createHash\("sha256"\)/);
  assert.match(audit, /incompleteIds/);
  assert.match(audit, /missingChunks/);
  assert.match(audit, /mismatchedChunks/);
  assert.match(audit, /extraChunks/);
  assert.doesNotMatch(audit, /deleteMany|delete\(/);
});

test("archive re-import preserves completed analysis for identical content", () => {
  const importer = read("src/app/api/import/chatgpt/route.ts");
  assert.match(importer, /existing\.content === content && existing\.title === title/);
  assert.match(importer, /const contentChanged = existing\.content !== content/);
  assert.match(importer, /tag === "#chatgpt-analyzed"/);
  assert.match(importer, /preservedTags\.join\(" "\)/);
});

test("archive UI audits before import and sends only incomplete conversations", () => {
  const source = read("src/components/ChatGPTArchiveImport.tsx");
  assert.match(source, /crypto\.subtle\.digest\("SHA-256"/);
  assert.match(source, /fetch\("\/api\/import\/chatgpt\/audit"/);
  assert.match(source, /const importQueue = prepared\.filter\(item => incompleteIds\.has\(item\.id\)\)/);
  assert.match(source, /auditSummary\.missingChunks/);
});

test("embedding provider failure does not block personal-memory extraction", () => {
  const source = read("src/components/ChatGPTArchiveImport.tsx");
  const processing = source.slice(source.indexOf("const runAutomaticProcessing"), source.indexOf("const indexNextBatch"));
  const analysisPosition = processing.indexOf('fetch("/api/import/chatgpt/analyze"');
  const indexingPosition = processing.indexOf('fetch("/api/import/chatgpt/index"');
  assert.ok(analysisPosition >= 0 && indexingPosition > analysisPosition);
  assert.match(processing, /let indexingPaused = false/);
  assert.match(source, /if \(!indexingPaused && !stopAutomatic\.current\)/);
  assert.match(source, /Le due attività sono indipendenti/);
});

test("archive analysis progress excludes auxiliary export metadata", () => {
  const source = read("src/app/api/import/chatgpt/analyze/route.ts");
  assert.match(source, /const conversationWhere = \{ AND:/);
  assert.match(source, /db\.note\.count\(\{ where: conversationWhere \}\)/);
});

test("database diagnostics require a valid session and remain read-only", () => {
  const route = read("src/app/api/diagnostics/database/route.ts");
  const component = read("src/components/ChatGPTArchiveImport.tsx");
  assert.match(route, /verifyAuthToken/);
  assert.match(route, /information_schema\.tables/);
  assert.match(route, /migrationTracking/);
  assert.match(route, /missingTemporalTables/);
  assert.match(route, /readOnly: true/);
  assert.doesNotMatch(route, /INSERT INTO|UPDATE\s+public\.|DELETE FROM|ALTER TABLE|DROP TABLE/i);
  assert.match(component, /fetch\("\/api\/diagnostics\/database"/);
  assert.match(component, /Verifica database/);
});

test("archive audit is read-only until the user explicitly confirms recovery", () => {
  const source = read("src/components/ChatGPTArchiveImport.tsx");
  const auditFlow = source.slice(source.indexOf("const importArchive"), source.indexOf("const applyArchiveRecovery"));
  const recoveryFlow = source.slice(source.indexOf("const applyArchiveRecovery"), source.indexOf("const percent"));
  assert.match(auditFlow, /fetch\("\/api\/import\/chatgpt\/audit"/);
  assert.doesNotMatch(auditFlow, /fetch\("\/api\/import\/chatgpt"/);
  assert.match(recoveryFlow, /fetch\("\/api\/import\/chatgpt"/);
  assert.match(source, /Conferma recupero/);
});

test("opening archive settings performs diagnostics only, not background AI writes", () => {
  const source = read("src/components/ChatGPTArchiveImport.tsx");
  const mountEffect = source.slice(source.indexOf("useEffect(() =>"), source.indexOf("const runAutomaticProcessing"));
  const recoveryFlow = source.slice(source.indexOf("const applyArchiveRecovery"), source.indexOf("const percent"));
  assert.match(mountEffect, /refreshDatabaseDiagnostic/);
  assert.doesNotMatch(mountEffect, /runAutomaticProcessing/);
  assert.doesNotMatch(recoveryFlow, /runAutomaticProcessing/);
  assert.match(source, /onClick=\{runAutomaticProcessing\}/);
});

test("archive importer matches exact chunk marker tokens, not substring part numbers", () => {
  const importer = read("src/app/api/import/chatgpt/route.ts");
  assert.match(importer, /existingNotes = await db\.note\.findMany/);
  assert.match(importer, /const markerToken = note\.tags\.split\(/);
  assert.match(importer, /existingByMarker\.get\(marker\)/);
  assert.doesNotMatch(importer, /findFirst\(\{\s*where: \{ tags: \{ contains: marker \}/);
});


test("archive re-import parses marker whitespace and numeric part suffixes", () => {
  const importer = read("src/app/api/import/chatgpt/route.ts");
  const correctParser = String.raw\`note.tags.split(/\s+/).find(tag => /^chatgpt_[a-z0-9_-]+_part_\d+$/.test(tag));\`;
  const brokenParser = String.raw\`note.tags.split(/\\s+/).find(tag => /^chatgpt_[a-z0-9_-]+_part_\\d+$/.test(tag));\`;
  assert.ok(importer.includes(correctParser));
  assert.ok(!importer.includes(brokenParser));

  const markerToken = "chatgpt_conversation_123_part_12";
  assert.equal(markerToken.split(/\s+/).find(tag => /^chatgpt_[a-z0-9_-]+_part_\d+$/.test(tag)), markerToken);
  assert.equal("chatgpt_conversation_123_part_12_extra".split(/\s+/).find(tag => /^chatgpt_[a-z0-9_-]+_part_\d+$/.test(tag)), undefined);
});
