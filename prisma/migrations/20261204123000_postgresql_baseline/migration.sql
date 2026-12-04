-- PostgreSQL baseline generated from the current Prisma data model.
-- Clean databases only. Existing environments require an explicit schema audit/baseline.
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE "GraphNode" (
  "id" TEXT NOT NULL, "type" TEXT NOT NULL, "label" TEXT NOT NULL, "description" TEXT,
  "intensity" INTEGER NOT NULL DEFAULT 3, "confidence" TEXT NOT NULL DEFAULT 'HYPOTHESIS',
  "source" TEXT, "x" DOUBLE PRECISION, "y" DOUBLE PRECISION,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GraphNode_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "GraphEdge" (
  "id" TEXT NOT NULL, "sourceId" TEXT NOT NULL, "targetId" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'RELATES_TO', "motivation" TEXT,
  "relevance" DOUBLE PRECISION NOT NULL DEFAULT 0.5, "confidence" TEXT NOT NULL DEFAULT 'INFERRED',
  "approved" BOOLEAN NOT NULL DEFAULT false, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GraphEdge_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Opportunity" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "description" TEXT NOT NULL, "problem" TEXT, "target" TEXT, "solution" TEXT,
  "mvpFeatures" TEXT NOT NULL DEFAULT '[]', "difficulty" INTEGER NOT NULL DEFAULT 3, "mvpTimeWeeks" INTEGER,
  "scores" TEXT NOT NULL DEFAULT '{}', "weightedScore" DOUBLE PRECISION, "status" TEXT NOT NULL DEFAULT 'NEW',
  "linkedNodeIds" TEXT NOT NULL DEFAULT '[]', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Opportunity_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Project" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "description" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'IDEA',
  "blueprint" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Task" (
  "id" TEXT NOT NULL, "projectId" TEXT NOT NULL, "title" TEXT NOT NULL, "completed" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Skill" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "category" TEXT NOT NULL, "currentLevel" INTEGER NOT NULL DEFAULT 1,
  "targetLevel" INTEGER NOT NULL DEFAULT 3, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Note" (
  "id" TEXT NOT NULL, "title" TEXT NOT NULL, "content" TEXT NOT NULL, "tags" TEXT NOT NULL DEFAULT '',
  "embedding" vector(1536), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Note_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Message" (
  "id" TEXT NOT NULL, "role" TEXT NOT NULL, "content" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Idea" (
  "id" TEXT NOT NULL, "content" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Idea_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Snapshot" (
  "id" TEXT NOT NULL, "nodes" INTEGER NOT NULL, "projects" INTEGER NOT NULL, "opportunities" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Snapshot_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ThesisSection" (
  "id" TEXT NOT NULL, "title" TEXT NOT NULL, "content" TEXT NOT NULL DEFAULT '', "order" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'TODO', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "ThesisSection_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GraphEdge_sourceId_targetId_type_key" ON "GraphEdge"("sourceId", "targetId", "type");
CREATE UNIQUE INDEX "Skill_name_key" ON "Skill"("name");
ALTER TABLE "GraphEdge" ADD CONSTRAINT "GraphEdge_sourceId_fkey"
  FOREIGN KEY ("sourceId") REFERENCES "GraphNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GraphEdge" ADD CONSTRAINT "GraphEdge_targetId_fkey"
  FOREIGN KEY ("targetId") REFERENCES "GraphNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;
