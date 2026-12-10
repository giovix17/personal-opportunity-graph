const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.resolve(__dirname, file), "utf8");
const route = read("../src/app/api/chat/route.ts");
const chat = read("../src/components/Chat.tsx");
const providers = read("../src/lib/openai.ts");
const overview = read("../src/components/Overview.tsx");
const sidebar = read("../src/components/Sidebar.tsx");

test("life assistant is the default chat persona and an explicit selectable mode", () => {
  assert.match(route, /life_assistant/);
  assert.match(route, /default\("life_assistant"\)/);
  assert.match(chat, /useState\("life_assistant"\)/);
  assert.match(chat, /Assistente di vita personale/);
});

test("life assistant receives decision history and lessons, not just projects and tasks", () => {
  assert.match(route, /db\.decisionRecord\.findMany/);
  assert.match(route, /DECISIONI E APPRENDIMENTI/);
  assert.match(route, /actualOutcome/);
  assert.match(route, /learning/);
});

test("life assistant prompt protects autonomy and distinguishes memories from facts", () => {
  assert.match(route, /Non presumere che vecchi obiettivi o situazioni siano ancora attuali/);
  assert.match(route, /Distingui fatti registrati, ricordi storici, ipotesi e suggerimenti/);
  assert.match(route, /non incoraggiare dipendenza dall’assistente/);
  assert.match(route, /non esegue scritture nel workspace/);
});

test("external AI consent remains mandatory for the personal assistant", () => {
  assert.match(providers, /await assertExternalAIConsent\(\)/);
});

test("home dashboard and navigation present the product as a personal assistant", () => {
  assert.match(overview, /IL TUO SPAZIO PERSONALE/);
  assert.match(overview, /Parla con l’assistente/);
  assert.match(sidebar, /Assistente personale/);
});
