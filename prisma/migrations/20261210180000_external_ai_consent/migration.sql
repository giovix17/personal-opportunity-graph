CREATE TABLE "PrivacyPreference" (
  "id" TEXT NOT NULL DEFAULT 'global',
  "externalAIEnabled" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PrivacyPreference_pkey" PRIMARY KEY ("id")
);
