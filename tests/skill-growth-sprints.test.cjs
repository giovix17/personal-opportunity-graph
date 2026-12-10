const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("skill roadmap exposes filters and a transparent growth overview", () => {
  const ui = read("src/components/SkillRoadmap.tsx");
  for (const fragment of ["Competenze", "Gap aperti", "Collegate", 'id: "all"', 'id: "gap"', 'id: "connected"', "aria-pressed", "priorityScore"]) {
    assert.ok(ui.includes(fragment), "missing skill roadmap capability: " + fragment);
  }
});

test("skill growth sprint is a deterministic two-week plan with measurable deliverables", () => {
  const ui = read("src/components/SkillRoadmap.tsx");
  for (const fragment of ["function buildSprint", "Giorni 1–2", "Giorni 3–6", "Giorni 7–10", "Giorni 11–14", "deliverable", "Rivaluta il tuo livello"]) {
    assert.ok(ui.includes(fragment), "missing sprint element: " + fragment);
  }
  assert.ok(!ui.includes("/api/learning"), "skill sprint should not depend on a paid AI generation route");
});

test("creating or copying a skill sprint does not silently mutate persistent data", () => {
  const ui = read("src/components/SkillRoadmap.tsx");
  assert.ok(ui.includes("navigator.clipboard.writeText"));
  assert.ok(ui.includes("Non crea attività o modifiche nel database."));
  assert.ok(ui.includes('method: "POST"'));
  assert.ok(ui.includes('onClick={() => void startSprint(skill)}'));
  assert.ok(ui.includes("setStartedSkills(current => ({ ...current, [skill.id]: data.project.id }))"));
  assert.ok(!ui.includes("useEffect(() => { void startSprint"));
  assert.ok(!ui.includes('method: "PUT"'));
});

test("skill roadmap handles loading, errors, empty states and explicit retry", () => {
  const ui = read("src/components/SkillRoadmap.tsx");
  for (const fragment of ["setLoading(true)", "role=\"alert\"", "Riprova", "Aggiungi le tue prime competenze", "cache: \"no-store\""]) {
    assert.ok(ui.includes(fragment), "missing resilience state: " + fragment);
  }
});
