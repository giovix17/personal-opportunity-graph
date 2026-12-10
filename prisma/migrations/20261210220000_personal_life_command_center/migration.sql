CREATE TABLE "LifeGoal" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "area" TEXT NOT NULL DEFAULT 'PERSONAL',
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "progress" INTEGER NOT NULL DEFAULT 0,
  "targetDate" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LifeGoal_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LifeTask" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "area" TEXT NOT NULL DEFAULT 'PERSONAL',
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "priority" INTEGER NOT NULL DEFAULT 3,
  "estimatedMinutes" INTEGER,
  "dueAt" TIMESTAMP(3),
  "scheduledFor" TIMESTAMP(3),
  "carryOverCount" INTEGER NOT NULL DEFAULT 0,
  "goalId" TEXT,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LifeTask_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LifeTask_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "LifeGoal"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "CalendarEvent" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "startAt" TIMESTAMP(3) NOT NULL,
  "endAt" TIMESTAMP(3) NOT NULL,
  "location" TEXT,
  "allDay" BOOLEAN NOT NULL DEFAULT false,
  "source" TEXT NOT NULL DEFAULT 'MANUAL',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CalendarEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LifeRoutine" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT 'PERSONAL',
  "cadence" TEXT NOT NULL DEFAULT 'DAILY',
  "weekdays" JSONB NOT NULL DEFAULT '[1,2,3,4,5]',
  "targetPerWeek" INTEGER NOT NULL DEFAULT 5,
  "estimatedMinutes" INTEGER NOT NULL DEFAULT 15,
  "energy" TEXT NOT NULL DEFAULT 'ANY',
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LifeRoutine_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RoutineLog" (
  "id" TEXT NOT NULL,
  "routineId" TEXT NOT NULL,
  "dayKey" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DONE',
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RoutineLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RoutineLog_routineId_fkey" FOREIGN KEY ("routineId") REFERENCES "LifeRoutine"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "DailyPlan" (
  "id" TEXT NOT NULL,
  "localDate" TEXT NOT NULL,
  "timeZone" TEXT NOT NULL DEFAULT 'Europe/Rome',
  "energy" TEXT NOT NULL DEFAULT 'MEDIUM',
  "availableMinutes" INTEGER NOT NULL DEFAULT 240,
  "startTime" TEXT NOT NULL DEFAULT '09:00',
  "priorities" JSONB NOT NULL,
  "schedule" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DailyPlan_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LifeGoal_status_targetDate_idx" ON "LifeGoal"("status", "targetDate");
CREATE INDEX "LifeTask_status_dueAt_idx" ON "LifeTask"("status", "dueAt");
CREATE INDEX "LifeTask_scheduledFor_status_idx" ON "LifeTask"("scheduledFor", "status");
CREATE INDEX "LifeTask_goalId_idx" ON "LifeTask"("goalId");
CREATE INDEX "CalendarEvent_startAt_endAt_idx" ON "CalendarEvent"("startAt", "endAt");
CREATE INDEX "LifeRoutine_active_category_idx" ON "LifeRoutine"("active", "category");
CREATE UNIQUE INDEX "RoutineLog_routineId_dayKey_key" ON "RoutineLog"("routineId", "dayKey");
CREATE INDEX "RoutineLog_dayKey_status_idx" ON "RoutineLog"("dayKey", "status");
CREATE UNIQUE INDEX "DailyPlan_localDate_key" ON "DailyPlan"("localDate");
CREATE INDEX "DailyPlan_localDate_status_idx" ON "DailyPlan"("localDate", "status");
