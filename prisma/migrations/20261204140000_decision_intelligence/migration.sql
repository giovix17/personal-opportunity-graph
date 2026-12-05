CREATE TABLE "DecisionRecord" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "context" TEXT NOT NULL,
  "options" JSONB NOT NULL,
  "chosenOption" TEXT NOT NULL,
  "expectedOutcome" TEXT NOT NULL,
  "actualOutcome" TEXT,
  "learning" TEXT,
  "confidence" INTEGER NOT NULL DEFAULT 3,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "reviewAt" TIMESTAMP(3),
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DecisionRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DecisionRecord_status_reviewAt_idx" ON "DecisionRecord"("status", "reviewAt");
CREATE INDEX "DecisionRecord_createdAt_idx" ON "DecisionRecord"("createdAt");
