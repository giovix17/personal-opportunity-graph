const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");

test("life command center persists goals, personal tasks, calendar events, routines and daily plans", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20261210220000_personal_life_command_center/migration.sql");
  for (const model of ["LifeGoal", "LifeTask", "CalendarEvent", "LifeRoutine", "RoutineLog", "DailyPlan"]) {
    assert.match(schema, new RegExp("model " + model + " \\{"));
    assert.ok(migration.includes('CREATE TABLE "' + model + '"'));
  }
  assert.match(schema, /@@unique\(\[routineId, dayKey\]\)/);
  assert.match(schema, /localDate\s+String\s+@unique/);
  assert.match(migration, /LifeTask_goalId_fkey/);
  assert.match(migration, /RoutineLog_routineId_fkey/);
});

test("life command center validates user actions and protects calendar consistency", () => {
  const route = read("src/app/api/life/command-center/route.ts");
  assert.match(route, /createTaskSchema/);
  assert.match(route, /updateTaskSchema/);
  assert.match(route, /createGoalSchema/);
  assert.match(route, /createRoutineSchema/);
  assert.match(route, /routineLogSchema/);
  assert.match(route, /createEventSchema/);
  assert.match(route, /endAt.*startAt/);
  assert.match(route, /startAt: \{ lt: endAt \}, endAt: \{ gt: startAt \}/);
  assert.match(route, /status: \{ in: \["OPEN", "IN_PROGRESS"\] \}/);
});

test("daily planning carries overdue work forward and respects fixed calendar events", () => {
  const route = read("src/app/api/life/command-center/route.ts");
  assert.match(route, /task\.scheduledFor && task\.scheduledFor < start/);
  assert.match(route, /carryOverCount/);
  assert.match(route, /events\s*\.filter\(event => !event\.allDay\)/);
  assert.match(route, /event\.startAt < dayStart \? 0/);
  assert.match(route, /event\.endAt > dayEnd \? 1440/);
  assert.match(route, /endAt: \{ gt: dayStart \}/);
  assert.match(route, /nextEvent\.start - cursor/);
  assert.match(route, /kind: "BREAK"/);
  assert.match(route, /db\.dailyPlan\.upsert/);
  assert.match(route, /kind: "PROJECT_TASK"/);
  assert.match(route, /kind: "DECISION"/);
});

test("routine intelligence records daily check-ins and calculates recent consistency", () => {
  const route = read("src/app/api/life/command-center/route.ts");
  assert.match(route, /db\.routineLog\.upsert/);
  assert.match(route, /last7/);
  assert.match(route, /last30/);
  assert.match(route, /streak/);
  assert.match(route, /routine\.cadence === "DAILY"/);
  assert.match(route, /routine\.cadence === "WEEKDAYS"/);
});

test("life command center is the first dashboard module and exposes all six life domains", () => {
  const overview = read("src/components/Overview.tsx");
  const ui = read("src/components/LifeCommandCenter.tsx");
  assert.match(overview, /LifeCommandCenter/);
  assert.ok(overview.indexOf("<LifeCommandCenter") < overview.indexOf("home-overview-stats"));
  for (const label of ["FOCUS DI OGGI", "ROUTINE & ABITUDINI", "AGENDA & TEMPO", "PIANO ADATTIVO", "OBIETTIVI DI VITA", "DECISIONI & CRESCITA", "MEMORIA A LUNGO TERMINE"]) {
    assert.ok(ui.includes(label), "Missing life center domain: " + label);
  }
  assert.match(ui, /routine\.log/);
  assert.match(ui, /routineCadence/);
  assert.match(ui, /WEEKDAYS/);
  assert.match(ui, /task\.update/);
  assert.match(ui, /event\.create/);
  assert.match(ui, /goal\.create/);
});

test("life assistant receives goals, routines, current plans and upcoming calendar context", () => {
  const chat = read("src/app/api/chat/route.ts");
  assert.match(chat, /db\.lifeTask\.findMany/);
  assert.match(chat, /db\.lifeGoal\.findMany/);
  assert.match(chat, /db\.calendarEvent\.findMany/);
  assert.match(chat, /db\.lifeRoutine\.findMany/);
  assert.match(chat, /db\.dailyPlan\.findFirst/);
  for (const label of ["ATTIVITÀ PERSONALI E RECUPERI", "OBIETTIVI ATTIVI", "AGENDA PROSSIMI 7 GIORNI", "ROUTINE ATTIVE", "ULTIMO PIANO GIORNALIERO"]) {
    assert.ok(chat.includes(label), "Missing assistant context: " + label);
  }
});

test("life operations use deterministic local rules and never invoke paid or external AI providers", () => {
  const route = read("src/app/api/life/command-center/route.ts");
  assert.doesNotMatch(route, /from ["']@\/lib\/openai["']/);
  assert.doesNotMatch(route, /fetch\(["']https?:/);
  assert.match(route, /Intl\.DateTimeFormat/);
  assert.match(route, /localDateTimeToUtc/);
});

test("decision deep link opens the decision journal tab directly", () => {
  const page = read("src/app/page.tsx");
  const hub = read("src/components/WorkHub.tsx");
  assert.match(page, /active === "decisions" && <WorkHub initialTab="intelligence"\/>/);
  assert.match(hub, /initialTab\?: "projects" \| "planner" \| "roadmap" \| "intelligence"/);
});


test("proactive briefing adapts to the day period and surfaces real carry-over signals", () => {
  const helper = read("src/lib/life-proactivity.ts");
  assert.match(helper, /buildDailyBriefing/);
  assert.match(helper, /period: evening \? "EVENING" : morning \? "MORNING" : "DAY"/);
  assert.match(helper, /Rivaluta cosa recuperare/);
  assert.match(helper, /reflectionPrompt/);
  assert.match(helper, /suggestedAction/);
});

test("weekly review summarizes completed work, carry-over, routine consistency and decisions", () => {
  const helper = read("src/lib/life-proactivity.ts");
  assert.match(helper, /buildWeeklyReview/);
  assert.match(helper, /routineRate/);
  assert.match(helper, /nextWeekSuggestion/);
  assert.match(helper, /reviewedDecisions/);
});

test("Netlify deploy previews use synthetic life data and never query the production Neon schema for this dashboard", () => {
  const route = read("src/app/api/life/command-center/route.ts");
  const fixture = read("src/lib/life-preview-fixture.ts");
  assert.match(route, /PIS_DEPLOY_CONTEXT === "deploy-preview"/);
  assert.match(route, /PIS_DEPLOY_CONTEXT === "branch-deploy"/);
  assert.match(route, /buildLifePreviewFixture\(dateKey, timeZone\)/);
  assert.ok(route.indexOf('if (process.env.PIS_DEPLOY_CONTEXT') < route.indexOf("db.lifeTask.findMany"));
  assert.match(fixture, /previewMode: true, readOnly: true/);
  assert.match(fixture, /demo-task-1/);
  assert.match(fixture, /demo-goal-1/);
  assert.match(fixture, /dailyBriefing,\s*weeklyReview/);
});

test("preview UI supports local-only simulated life actions without server writes", () => {
  const ui = read("src/components/LifeCommandCenter.tsx");
  assert.match(ui, /Modalità demo interattiva/);
  assert.match(ui, /data\?\.readOnly/);
  assert.match(ui, /setData\(current =>/);
  for (const action of ["task.create", "task.update", "goal.create", "goal.update", "routine.create", "routine.log", "event.create", "event.delete", "plan.generate"]) {
    assert.ok(ui.includes(action), "Missing local preview action: " + action);
  }
  assert.match(ui, /restano solo in questa scheda/);
  assert.match(ui, /BRIEFING PROATTIVO/);
  assert.match(ui, /REVIEW SETTIMANALE/);
});

test("preview chat never reads personal history or calls external AI", () => {
  const chat = read("src/components/Chat.tsx");
  assert.match(chat, /function isNetlifyPreview/);
  assert.match(chat, /function previewReply/);
  assert.match(chat, /Chat demo locale/);
  assert.ok(chat.indexOf("if (isNetlifyPreview())") < chat.indexOf('fetch("/api/chat"'), "preview detection must happen before chat history fetch");
  assert.match(chat, /if \(previewMode \|\| isNetlifyPreview\(\)\)/);
});
