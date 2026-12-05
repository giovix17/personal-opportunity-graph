-- Additive temporal memory v2 with durable source evidence.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE "MemoryFact" (
  "id" TEXT NOT NULL,
  "subjectKey" TEXT NOT NULL,
  "propertyKey" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "contextKey" TEXT,
  "validFrom" TIMESTAMP(3),
  "validTo" TIMESTAMP(3),
  "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "confirmedAt" TIMESTAMP(3),
  "lastVerifiedAt" TIMESTAMP(3),
  "sourceType" TEXT NOT NULL DEFAULT 'UNKNOWN',
  "sourceId" TEXT,
  "sourceTitle" TEXT,
  "sourceAuthor" TEXT,
  "sourceMessageIndex" INTEGER,
  "evidenceExcerpt" TEXT,
  "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  "status" TEXT NOT NULL DEFAULT 'PROPOSED',
  "supersededById" TEXT,
  "archivedAt" TIMESTAMP(3),
  "archivedReason" TEXT,
  "graphNodeId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MemoryFact_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MemoryFact_graphNodeId_fkey" FOREIGN KEY ("graphNodeId") REFERENCES "GraphNode"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "MemoryFact_supersededById_fkey" FOREIGN KEY ("supersededById") REFERENCES "MemoryFact"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "Contradiction" (
  "id" TEXT NOT NULL,
  "subjectKey" TEXT NOT NULL,
  "propertyKey" TEXT NOT NULL,
  "contextKey" TEXT,
  "factAId" TEXT NOT NULL,
  "factBId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "resolution" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Contradiction_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Contradiction_factAId_fkey" FOREIGN KEY ("factAId") REFERENCES "MemoryFact"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Contradiction_factBId_fkey" FOREIGN KEY ("factBId") REFERENCES "MemoryFact"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "MemoryEvent" (
  "id" TEXT NOT NULL,
  "factId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "actor" TEXT NOT NULL DEFAULT 'SYSTEM',
  "sourceType" TEXT,
  "sourceId" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "previousState" JSONB,
  "nextState" JSONB,
  "metadata" JSONB,
  CONSTRAINT "MemoryEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MemoryEvent_factId_fkey" FOREIGN KEY ("factId") REFERENCES "MemoryFact"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "MemoryRelation" (
  "id" TEXT NOT NULL,
  "sourceFactId" TEXT NOT NULL,
  "targetFactId" TEXT NOT NULL,
  "relationType" TEXT NOT NULL DEFAULT 'VARIANT_OF',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MemoryRelation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MemoryRelation_sourceFactId_fkey" FOREIGN KEY ("sourceFactId") REFERENCES "MemoryFact"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "MemoryRelation_targetFactId_fkey" FOREIGN KEY ("targetFactId") REFERENCES "MemoryFact"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "MemoryFact_subjectKey_propertyKey_idx" ON "MemoryFact"("subjectKey", "propertyKey");
CREATE INDEX "MemoryFact_validTo_status_idx" ON "MemoryFact"("validTo", "status");
CREATE INDEX "MemoryFact_lastVerifiedAt_idx" ON "MemoryFact"("lastVerifiedAt");
CREATE INDEX "MemoryFact_sourceType_sourceId_idx" ON "MemoryFact"("sourceType", "sourceId");
CREATE INDEX "MemoryFact_sourceId_sourceMessageIndex_idx" ON "MemoryFact"("sourceId", "sourceMessageIndex");
CREATE INDEX "MemoryFact_graphNodeId_idx" ON "MemoryFact"("graphNodeId");
CREATE INDEX "MemoryFact_supersededById_idx" ON "MemoryFact"("supersededById");
CREATE UNIQUE INDEX "Contradiction_factAId_factBId_key" ON "Contradiction"("factAId", "factBId");
CREATE INDEX "Contradiction_status_createdAt_idx" ON "Contradiction"("status", "createdAt");
CREATE INDEX "Contradiction_subjectKey_propertyKey_contextKey_idx" ON "Contradiction"("subjectKey", "propertyKey", "contextKey");
CREATE INDEX "MemoryEvent_factId_occurredAt_idx" ON "MemoryEvent"("factId", "occurredAt");
CREATE INDEX "MemoryEvent_eventType_occurredAt_idx" ON "MemoryEvent"("eventType", "occurredAt");
CREATE UNIQUE INDEX "MemoryRelation_sourceFactId_targetFactId_relationType_key" ON "MemoryRelation"("sourceFactId", "targetFactId", "relationType");
CREATE INDEX "MemoryRelation_targetFactId_relationType_idx" ON "MemoryRelation"("targetFactId", "relationType");
