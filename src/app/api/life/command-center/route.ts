import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { buildDailyBriefing, buildWeeklyReview } from "@/lib/life-proactivity";
import { buildLifePreviewFixture } from "@/lib/life-preview-fixture";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

function addDays(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function partsAt(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map(part => [part.type, part.value])) as Record<string, string>;
}

function localDateKey(date: Date, timeZone: string) {
  const parts = partsAt(date, timeZone);
  return parts.year + "-" + parts.month + "-" + parts.day;
}

function localDateTimeToUtc(dateKey: string, time: string, timeZone: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  for (let attempt = 0; attempt < 4; attempt++) {
    const parts = partsAt(new Date(guess), timeZone);
    const represented = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
    const delta = target - represented;
    if (!delta) break;
    guess += delta;
  }
  return new Date(guess);
}

function localMinute(date: Date, timeZone: string) {
  const parts = partsAt(date, timeZone);
  return Number(parts.hour) * 60 + Number(parts.minute);
}

function formatTime(minutes: number) {
  const normalized = Math.max(0, Math.min(1439, minutes));
  return String(Math.floor(normalized / 60)).padStart(2, "0") + ":" + String(normalized % 60).padStart(2, "0");
}

const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(1200).optional().default(""),
  area: z.string().trim().min(2).max(40).optional().default("PERSONAL"),
  priority: z.number().int().min(1).max(5).optional().default(3),
  estimatedMinutes: z.number().int().min(5).max(480).nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  scheduledFor: z.string().datetime().nullable().optional(),
  goalId: z.string().trim().min(1).max(128).nullable().optional(),
});

const updateTaskSchema = z.object({
  id: z.string().trim().min(1).max(128),
  status: z.enum(["OPEN", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
  scheduledFor: z.string().datetime().nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  priority: z.number().int().min(1).max(5).optional(),
  carryOver: z.boolean().optional(),
});

const createGoalSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(1200).optional().default(""),
  area: z.string().trim().min(2).max(40).optional().default("PERSONAL"),
  targetDate: z.string().datetime().nullable().optional(),
});

const updateGoalSchema = z.object({
  id: z.string().trim().min(1).max(128),
  progress: z.number().int().min(0).max(100).optional(),
  status: z.enum(["ACTIVE", "PAUSED", "COMPLETED", "ARCHIVED"]).optional(),
});

const createRoutineSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(600).optional().default(""),
  category: z.string().trim().min(2).max(40).optional().default("PERSONAL"),
  cadence: z.enum(["DAILY", "WEEKDAYS", "WEEKLY", "CUSTOM"]).default("DAILY"),
  weekdays: z.array(z.number().int().min(0).max(6)).max(7).optional().default([1]),
  targetPerWeek: z.number().int().min(1).max(7).optional().default(5),
  estimatedMinutes: z.number().int().min(1).max(240).optional().default(15),
  energy: z.enum(["ANY", "LOW", "MEDIUM", "HIGH"]).optional().default("ANY"),
});

const routineLogSchema = z.object({
  routineId: z.string().trim().min(1).max(128),
  dayKey: dateKeySchema,
  status: z.enum(["DONE", "SKIPPED"]),
  note: z.string().trim().max(500).optional(),
});

const createEventSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(1200).optional(),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  location: z.string().trim().max(240).optional(),
  allDay: z.boolean().optional().default(false),
}).refine(value => new Date(value.endAt).getTime() > new Date(value.startAt).getTime(), {
  path: ["endAt"], message: "La fine deve essere successiva all'inizio.",
});

const generatePlanSchema = z.object({
  localDate: dateKeySchema,
  timeZone: z.string().trim().min(1).max(80).default("Europe/Rome"),
  energy: z.enum(["HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
  availableMinutes: z.number().int().min(30).max(720).default(240),
  startTime: timeSchema.default("09:00"),
});

type PlanCandidate = {
  kind: "TASK" | "ROUTINE" | "DECISION" | "PROJECT_TASK";
  id: string;
  title: string;
  reason: string;
  duration: number;
  score: number;
};

function buildSchedule(
  candidates: PlanCandidate[],
  events: Array<{ id: string; title: string; startAt: Date; endAt: Date; allDay: boolean }>,
  localDate: string,
  timeZone: string,
  startTime: string,
  availableMinutes: number,
) {
  let cursor = Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3, 5));
  let remaining = availableMinutes;
  let focusSinceBreak = 0;
  let eventIndex = 0;
  const dayStart = localDateTimeToUtc(localDate, "00:00", timeZone);
  const dayEnd = localDateTimeToUtc(addDays(localDate, 1), "00:00", timeZone);
  const fixed = events
    .filter(event => !event.allDay)
    .map(event => ({ ...event, start: event.startAt < dayStart ? 0 : localMinute(event.startAt, timeZone), end: event.endAt > dayEnd ? 1440 : localMinute(event.endAt, timeZone) }))
    .filter(event => event.end > cursor)
    .sort((a, b) => a.start - b.start);
  const schedule: Array<Record<string, string | number | boolean>> = [];

  const appendEventsBefore = (until: number) => {
    while (eventIndex < fixed.length && fixed[eventIndex].start < until) {
      const event = fixed[eventIndex++];
      if (event.end <= cursor) continue;
      if (event.start > cursor) cursor = event.start;
      schedule.push({ kind: "EVENT", id: event.id, title: event.title, start: formatTime(Math.max(event.start, 0)), end: formatTime(Math.max(event.end, 0)), durationMinutes: Math.max(0, event.end - event.start), reason: "Impegno già presente in agenda.", fixed: true });
      cursor = Math.max(cursor, event.end);
    }
  };

  for (const candidate of candidates) {
    if (remaining < 15 || cursor >= 1439) break;
    while (eventIndex < fixed.length && fixed[eventIndex].end <= cursor) eventIndex++;
    const nextEvent = fixed[eventIndex];
    if (nextEvent && nextEvent.start - cursor < 20) {
      appendEventsBefore(nextEvent.start + 1);
      continue;
    }
    let duration = Math.min(candidate.duration, remaining);
    if (nextEvent && cursor + duration > nextEvent.start) duration = nextEvent.start - cursor;
    if (duration < 15) {
      if (nextEvent) appendEventsBefore(nextEvent.start + 1);
      continue;
    }
    schedule.push({
      kind: candidate.kind, id: candidate.id, title: candidate.title,
      start: formatTime(cursor), end: formatTime(cursor + duration),
      durationMinutes: duration, reason: candidate.reason, fixed: false,
    });
    cursor += duration;
    remaining -= duration;
    focusSinceBreak += duration;
    if (focusSinceBreak >= 75 && remaining >= 10) {
      const breakFits = !fixed[eventIndex] || cursor + 10 <= fixed[eventIndex].start;
      if (breakFits) {
        schedule.push({ kind: "BREAK", id: "break-" + schedule.length, title: "Pausa e reset", start: formatTime(cursor), end: formatTime(cursor + 10), durationMinutes: 10, reason: "Recupera attenzione prima del prossimo blocco.", fixed: false });
        cursor += 10;
        remaining -= 10;
        focusSinceBreak = 0;
      }
    }
  }
  while (eventIndex < fixed.length) appendEventsBefore(1440);
  for (const event of events.filter(item => item.allDay)) {
    schedule.push({ kind: "EVENT", id: event.id, title: event.title, start: "00:00", end: "23:59", durationMinutes: 0, reason: "Impegno per l'intera giornata.", fixed: true });
  }
  schedule.sort((a, b) => String(a.start).localeCompare(String(b.start)));
  const priorities = schedule.filter(item => item.kind !== "EVENT" && item.kind !== "BREAK").slice(0, 3).map(item => ({ kind: item.kind, id: item.id, title: item.title, reason: item.reason }));
  return { schedule, priorities, plannedMinutes: availableMinutes - remaining };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedZone = searchParams.get("timeZone") || "Europe/Rome";
    let timeZone = "Europe/Rome";
    try { new Intl.DateTimeFormat("en-US", { timeZone: requestedZone }); timeZone = requestedZone; } catch { /* use safe default */ }
    const now = new Date();
    const localDate = dateKeySchema.safeParse(searchParams.get("date") || localDateKey(now, timeZone));
    if (!localDate.success) return NextResponse.json({ error: "Data non valida." }, { status: 400 });
    const dateKey = localDate.data;
    if (process.env.PIS_DEPLOY_CONTEXT === "deploy-preview" || process.env.PIS_DEPLOY_CONTEXT === "branch-deploy") {
      return NextResponse.json(buildLifePreviewFixture(dateKey, timeZone), { headers: { "Cache-Control": "no-store" } });
    }
    const dayStart = localDateTimeToUtc(dateKey, "00:00", timeZone);
    const dayEnd = localDateTimeToUtc(addDays(dateKey, 1), "00:00", timeZone);
    const eventsEnd = localDateTimeToUtc(addDays(dateKey, 8), "00:00", timeZone);
    const historyStart = addDays(dateKey, -29);

    const weekStart = localDateTimeToUtc(addDays(dateKey, -6), "00:00", timeZone);
    const [tasks, projectTasks, projects, events, routines, logs, goals, skills, decisions, memories, dailyPlan, completedLifeTasks, reviewedDecisionsThisWeek] = await Promise.all([
      db.lifeTask.findMany({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } }, orderBy: [{ priority: "asc" }, { dueAt: "asc" }, { createdAt: "asc" }], take: 100 }),
      db.task.findMany({ where: { completed: false }, orderBy: { createdAt: "asc" }, take: 300, select: { id: true, projectId: true, title: true, createdAt: true } }),
      db.project.findMany({ where: { status: { not: "COMPLETED" } }, orderBy: { updatedAt: "desc" }, take: 100, select: { id: true, name: true, status: true, description: true, updatedAt: true } }),
      db.calendarEvent.findMany({ where: { startAt: { lt: eventsEnd }, endAt: { gt: dayStart } }, orderBy: { startAt: "asc" }, take: 100 }),
      db.lifeRoutine.findMany({ where: { active: true }, orderBy: [{ category: "asc" }, { createdAt: "asc" }], take: 50 }),
      db.routineLog.findMany({ where: { dayKey: { gte: historyStart, lte: dateKey } }, orderBy: { dayKey: "desc" }, take: 1000 }),
      db.lifeGoal.findMany({ where: { status: "ACTIVE" }, orderBy: [{ targetDate: "asc" }, { updatedAt: "desc" }], take: 50 }),
      db.skill.findMany({ where: { currentLevel: { lt: 5 } }, orderBy: [{ currentLevel: "asc" }, { targetLevel: "desc" }], take: 20 }),
      db.decisionRecord.findMany({ where: { status: "OPEN", reviewAt: { lte: dayEnd } }, orderBy: { reviewAt: "asc" }, take: 30, select: { id: true, title: true, confidence: true, reviewAt: true, expectedOutcome: true } }),
      db.memoryFact.findMany({ where: { status: "CONFIRMED", archivedAt: null, supersededById: null, validTo: null }, orderBy: [{ lastVerifiedAt: "desc" }, { observedAt: "desc" }], take: 12, select: { id: true, propertyKey: true, value: true, sourceTitle: true, lastVerifiedAt: true, confidence: true } }),
      db.dailyPlan.findUnique({ where: { localDate: dateKey } }),
      db.lifeTask.findMany({ where: { status: "COMPLETED", completedAt: { gte: weekStart, lt: dayEnd } }, select: { id: true, title: true, completedAt: true } }),
      db.decisionRecord.count({ where: { reviewedAt: { gte: weekStart, lt: dayEnd } } }),
    ]);
    const projectNames = new Map(projects.map(project => [project.id, project.name]));
    const dayOfWeek = new Date(dateKey + "T12:00:00Z").getUTCDay();
    const logsToday = new Map(logs.filter(log => log.dayKey === dateKey).map(log => [log.routineId, log]));
    const dueRoutines = routines.filter(routine => {
      const weekdays = Array.isArray(routine.weekdays) ? routine.weekdays.filter((value): value is number => Number.isInteger(value)) : [];
      if (routine.cadence === "DAILY") return true;
      if (routine.cadence === "WEEKDAYS") return dayOfWeek >= 1 && dayOfWeek <= 5;
      return weekdays.includes(dayOfWeek);
    }).map(routine => ({ ...routine, todayLog: logsToday.get(routine.id) || null }));
    const routineStats = routines.map(routine => {
      const routineLogs = logs.filter(log => log.routineId === routine.id && log.status === "DONE");
      const last7 = routineLogs.filter(log => log.dayKey >= addDays(dateKey, -6)).length;
      const last30 = routineLogs.length;
      let streak = 0;
      const firstOffset = routineLogs.some(log => log.dayKey === dateKey) ? 0 : 1;
      for (let offset = firstOffset; offset < firstOffset + 30; offset++) {
        const key = addDays(dateKey, -offset);
        if (routineLogs.some(log => log.dayKey === key)) streak++;
        else if (offset > 0) break;
      }
      return { id: routine.id, title: routine.title, last7, last30, streak, targetPerWeek: routine.targetPerWeek };
    });
    const carryOverTasks = tasks.filter(task => task.scheduledFor && task.scheduledFor < dayStart).length;
    const oldOpenProjectTasks = projectTasks.filter(task => task.createdAt < new Date(now.getTime() - 7 * 86400000)).length;
    const activeProjectNames = new Map(projects.map(project => [project.id, project.name]));
    const localHour = Number(partsAt(now, timeZone).hour);
    const dailyBriefing = buildDailyBriefing({
      localHour,
      tasks: tasks.map(task => ({ title: task.title, dueAt: task.dueAt, scheduledFor: task.scheduledFor, carryOverCount: task.carryOverCount })),
      decisions: decisions.map(item => ({ title: item.title, reviewAt: item.reviewAt })),
      events: events.map(item => ({ title: item.title, startAt: item.startAt, allDay: item.allDay })),
      routines: dueRoutines.map(item => ({ title: item.title, todayStatus: item.todayLog?.status || null })),
      completedToday: completedLifeTasks.filter(item => item.completedAt && item.completedAt >= dayStart).length,
    });
    const weeklyReview = buildWeeklyReview({
      completedTasks: completedLifeTasks.length,
      openTasks: tasks.length,
      carryOverTasks,
      routineProgress: routineStats.map(item => ({ title: item.title, last7: item.last7, targetPerWeek: item.targetPerWeek })),
      reviewedDecisions: reviewedDecisionsThisWeek,
      activeGoals: goals.length,
    });

    return NextResponse.json({
      date: dateKey, timeZone,
      metrics: {
        openLifeTasks: tasks.length, carryOverTasks, oldOpenProjectTasks,
        eventsToday: events.filter(event => event.startAt < dayEnd && event.endAt >= dayStart).length,
        dueDecisions: decisions.length, activeGoals: goals.length,
        routinesDue: dueRoutines.length, routinesDone: dueRoutines.filter(item => item.todayLog?.status === "DONE").length,
      },
      tasks: tasks.map(task => ({ ...task, overdue: Boolean(task.dueAt && task.dueAt < dayStart), carryOver: Boolean(task.scheduledFor && task.scheduledFor < dayStart), goalTitle: goals.find(goal => goal.id === task.goalId)?.title || null })),
      projectTasks: projectTasks.map(task => ({ ...task, projectName: projectNames.get(task.projectId) || "Progetto non disponibile", ageDays: Math.max(0, Math.floor((now.getTime() - task.createdAt.getTime()) / 86400000)) })).filter(task => activeProjectNames.has(task.projectId)).slice(0, 30),
      events: events.map(event => ({ ...event, isToday: event.startAt < dayEnd && event.endAt >= dayStart })),
      routines: dueRoutines,
      routineStats,
      goals,
      skills,
      decisions,
      memories,
      dailyPlan,
      dailyBriefing,
      weeklyReview,
      generatedAt: now.toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Life command center load failed:", error);
    return NextResponse.json({ error: "Il centro di comando personale non è al momento disponibile." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const action = z.string().safeParse(body?.action);
  if (!action.success) return NextResponse.json({ error: "Azione non valida." }, { status: 400 });

  try {
    if (action.data === "task.create") {
      const parsed = createTaskSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Dati dell'attività non validi.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
      if (parsed.data.goalId && !await db.lifeGoal.findUnique({ where: { id: parsed.data.goalId }, select: { id: true } })) return NextResponse.json({ error: "Obiettivo non trovato." }, { status: 404 });
      const item = await db.lifeTask.create({ data: {
        title: parsed.data.title, description: parsed.data.description || null, area: parsed.data.area,
        priority: parsed.data.priority, estimatedMinutes: parsed.data.estimatedMinutes ?? null,
        dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
        scheduledFor: parsed.data.scheduledFor ? new Date(parsed.data.scheduledFor) : null,
        goalId: parsed.data.goalId || null,
      } });
      return NextResponse.json({ item }, { status: 201 });
    }

    if (action.data === "task.update") {
      const parsed = updateTaskSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Aggiornamento attività non valido." }, { status: 400 });
      const { id, carryOver, ...changes } = parsed.data;
      const data: Prisma.LifeTaskUpdateManyMutationInput = {};
      if (changes.status) {
        data.status = changes.status;
        data.completedAt = changes.status === "COMPLETED" ? new Date() : null;
      }
      if (changes.scheduledFor !== undefined) data.scheduledFor = changes.scheduledFor ? new Date(changes.scheduledFor) : null;
      if (changes.dueAt !== undefined) data.dueAt = changes.dueAt ? new Date(changes.dueAt) : null;
      if (changes.priority !== undefined) data.priority = changes.priority;
      if (carryOver) data.carryOverCount = { increment: 1 };
      const result = await db.lifeTask.updateMany({ where: { id }, data });
      if (!result.count) return NextResponse.json({ error: "Attività non trovata." }, { status: 404 });
      const item = await db.lifeTask.findUnique({ where: { id } });
      return NextResponse.json({ item });
    }

    if (action.data === "projectTask.complete") {
      const parsed = z.object({ id: z.string().trim().min(1).max(128) }).safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Attività progetto non valida." }, { status: 400 });
      const result = await db.task.updateMany({ where: { id: parsed.data.id, completed: false }, data: { completed: true } });
      if (!result.count) return NextResponse.json({ error: "Attività non trovata o già completata." }, { status: 404 });
      return NextResponse.json({ ok: true });
    }

    if (action.data === "goal.create") {
      const parsed = createGoalSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Dati dell'obiettivo non validi." }, { status: 400 });
      const item = await db.lifeGoal.create({ data: { ...parsed.data, targetDate: parsed.data.targetDate ? new Date(parsed.data.targetDate) : null } });
      return NextResponse.json({ item }, { status: 201 });
    }

    if (action.data === "goal.update") {
      const parsed = updateGoalSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Aggiornamento obiettivo non valido." }, { status: 400 });
      const { id, ...data } = parsed.data;
      const result = await db.lifeGoal.updateMany({ where: { id }, data });
      if (!result.count) return NextResponse.json({ error: "Obiettivo non trovato." }, { status: 404 });
      return NextResponse.json({ item: await db.lifeGoal.findUnique({ where: { id } }) });
    }

    if (action.data === "routine.create") {
      const parsed = createRoutineSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Dati della routine non validi." }, { status: 400 });
      const item = await db.lifeRoutine.create({ data: parsed.data });
      return NextResponse.json({ item }, { status: 201 });
    }

    if (action.data === "routine.log") {
      const parsed = routineLogSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Check-in della routine non valido." }, { status: 400 });
      if (!await db.lifeRoutine.findUnique({ where: { id: parsed.data.routineId }, select: { id: true } })) return NextResponse.json({ error: "Routine non trovata." }, { status: 404 });
      const item = await db.routineLog.upsert({
        where: { routineId_dayKey: { routineId: parsed.data.routineId, dayKey: parsed.data.dayKey } },
        create: parsed.data,
        update: { status: parsed.data.status, note: parsed.data.note || null },
      });
      return NextResponse.json({ item });
    }

    if (action.data === "routine.toggle") {
      const parsed = z.object({ id: z.string().min(1), active: z.boolean() }).safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Aggiornamento routine non valido." }, { status: 400 });
      const result = await db.lifeRoutine.updateMany({ where: { id: parsed.data.id }, data: { active: parsed.data.active } });
      if (!result.count) return NextResponse.json({ error: "Routine non trovata." }, { status: 404 });
      return NextResponse.json({ ok: true });
    }

    if (action.data === "event.create") {
      const parsed = createEventSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Dati dell'impegno non validi.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
      const startAt = new Date(parsed.data.startAt);
      const endAt = new Date(parsed.data.endAt);
      const conflict = await db.calendarEvent.findFirst({
        where: { startAt: { lt: endAt }, endAt: { gt: startAt } },
        select: { id: true, title: true },
      });
      if (conflict) return NextResponse.json({ error: "Questo orario si sovrappone a: " + conflict.title }, { status: 409 });
      const item = await db.calendarEvent.create({ data: {
        title: parsed.data.title, description: parsed.data.description || null,
        startAt, endAt, location: parsed.data.location || null, allDay: parsed.data.allDay,
      } });
      return NextResponse.json({ item }, { status: 201 });
    }

    if (action.data === "event.delete") {
      const parsed = z.object({ id: z.string().min(1) }).safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Impegno non valido." }, { status: 400 });
      const result = await db.calendarEvent.deleteMany({ where: { id: parsed.data.id } });
      if (!result.count) return NextResponse.json({ error: "Impegno non trovato." }, { status: 404 });
      return NextResponse.json({ ok: true });
    }

    if (action.data === "plan.generate") {
      const parsed = generatePlanSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Parametri del piano non validi." }, { status: 400 });
      let timeZone = parsed.data.timeZone;
      try { new Intl.DateTimeFormat("en-US", { timeZone }); } catch { timeZone = "Europe/Rome"; }
      const { localDate, energy, availableMinutes, startTime } = parsed.data;
      const start = localDateTimeToUtc(localDate, "00:00", timeZone);
      const end = localDateTimeToUtc(addDays(localDate, 1), "00:00", timeZone);
      const [tasks, projectTasks, routines, logs, decisions, events] = await Promise.all([
        db.lifeTask.findMany({ where: { status: { in: ["OPEN", "IN_PROGRESS"] }, OR: [{ scheduledFor: null }, { scheduledFor: { lte: end } }] }, orderBy: [{ priority: "asc" }, { dueAt: "asc" }, { createdAt: "asc" }], take: 100 }),
        db.task.findMany({ where: { completed: false }, orderBy: { createdAt: "asc" }, take: 300, select: { id: true, title: true, createdAt: true } }),
        db.lifeRoutine.findMany({ where: { active: true }, take: 50 }),
        db.routineLog.findMany({ where: { dayKey: localDate }, select: { routineId: true, status: true } }),
        db.decisionRecord.findMany({ where: { status: "OPEN", reviewAt: { lte: end } }, orderBy: { reviewAt: "asc" }, take: 20 }),
        db.calendarEvent.findMany({ where: { startAt: { lt: end }, endAt: { gt: start } }, orderBy: { startAt: "asc" }, take: 100, select: { id: true, title: true, startAt: true, endAt: true, allDay: true } }),
      ]);
      const done = new Set(logs.filter(log => log.status === "DONE").map(log => log.routineId));
      const weekday = new Date(localDate + "T12:00:00Z").getUTCDay();
      const routineCandidates = routines.filter(routine => {
        if (done.has(routine.id)) return false;
        const days = Array.isArray(routine.weekdays) ? routine.weekdays : [];
        return routine.cadence === "DAILY" || (routine.cadence === "WEEKDAYS" && weekday >= 1 && weekday <= 5) || days.includes(weekday);
      });
      const candidates: PlanCandidate[] = [
        ...tasks.map(task => ({
          kind: "TASK" as const, id: task.id, title: task.title,
          reason: task.scheduledFor && task.scheduledFor < start ? "Attività rimasta indietro: riportata nel piano senza cancellarla." : task.dueAt && task.dueAt < end ? "Scadenza oggi o già superata." : "Attività personale aperta.",
          duration: task.estimatedMinutes || (energy === "LOW" ? 25 : 45),
          score: task.priority * 10 + (task.dueAt && task.dueAt < end ? 25 : 0) + (task.scheduledFor && task.scheduledFor < start ? 18 + task.carryOverCount * 2 : 0),
        })),
        ...projectTasks.map(task => ({
          kind: "PROJECT_TASK" as const, id: task.id, title: task.title,
          reason: "Attività aperta di progetto · " + Math.max(0, Math.floor((Date.now() - task.createdAt.getTime()) / 86400000)) + " giorni dalla creazione.",
          duration: energy === "LOW" ? 25 : 40,
          score: 35 + Math.min(20, Math.floor((Date.now() - task.createdAt.getTime()) / 86400000)),
        })),
        ...routineCandidates.map(routine => ({
          kind: "ROUTINE" as const, id: routine.id, title: routine.title,
          reason: "Routine prevista per oggi · " + routine.estimatedMinutes + " minuti.",
          duration: routine.estimatedMinutes,
          score: 35 + (energy === "LOW" && routine.energy === "LOW" ? 12 : 0),
        })),
        ...decisions.map(decision => ({
          kind: "DECISION" as const, id: decision.id, title: "Rivedi: " + decision.title,
          reason: "Decisione da verificare rispetto all'esito atteso.",
          duration: 25, score: 80 + (decision.reviewAt && decision.reviewAt < start ? 20 : 0),
        })),
      ].sort((a, b) => b.score - a.score);
      const result = buildSchedule(candidates, events, localDate, timeZone, startTime, availableMinutes);
      const schedule = result.schedule as any;
      const item = await db.dailyPlan.upsert({
        where: { localDate },
        create: { localDate, timeZone, energy, availableMinutes, startTime, priorities: result.priorities as any, schedule, status: "DRAFT", generatedAt: new Date() },
        update: { timeZone, energy, availableMinutes, startTime, priorities: result.priorities as any, schedule, status: "DRAFT", generatedAt: new Date() },
      });
      return NextResponse.json({ item, planner: { ...result, source: "GROUNDED_RULES" } });
    }

    return NextResponse.json({ error: "Azione non supportata." }, { status: 400 });
  } catch (error) {
    console.error("Life command center action failed:", error);
    return NextResponse.json({ error: "Non è stato possibile completare l'operazione. Riprova." }, { status: 500 });
  }
}
