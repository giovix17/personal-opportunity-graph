const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.resolve(__dirname, file), "utf8");
const helper = read("../src/lib/opportunity-source-lineage.ts");
const radar = read("../src/app/api/intelligence/opportunities/route.ts");
const activation = read("../src/app/api/intelligence/opportunities/activate/route.ts");
const component = read("../src/components/OpportunityIntelligence.tsx");

test("opportunity lineage resolves only tagged archive note IDs and titles", () => {
  assert.match(helper, /tags:\s*\{\s*contains:\s*"\#chatgpt-archive"\s*\}/);
  assert.match(helper, /select:\s*\{\s*id:\s*true,\s*title:\s*true\s*\}/);
  assert.doesNotMatch(helper, /content:\s*true/);
  assert.match(helper, /sourceMessageIndex/);
  assert.match(helper, /evidenceExcerpt/);
});

test("radar returns source lineage and saved opportunities retain it", () => {
  assert.match(radar, /attachOpportunitySourceLineage\(candidates,nodes\)/);
  assert.match(radar, /sourceLineage:enrichedCandidate\.evidence/);
});

test("activated experiments preserve source citations in their blueprint", () => {
  assert.match(activation, /attachOpportunitySourceLineage\(\[candidate\], nodes\)/);
  assert.match(activation, /evidence: enrichedCandidate\.evidence/);
});

test("opportunity cards show source title, original USER message and evidence excerpt", () => {
  assert.match(component, /Fonte: \$\{signal\.sourceTitle\}/);
  assert.match(component, /Messaggio USER #\$\{signal\.sourceMessageIndex\+1\}/);
  assert.match(component, /signal\.evidenceExcerpt/);
  assert.match(component, /provenanceComplete/);
});
