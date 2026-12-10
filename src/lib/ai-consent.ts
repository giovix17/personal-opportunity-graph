import { db } from "@/lib/db";

/** Fail closed: personal content never leaves the app without explicit consent. */
export async function assertExternalAIConsent(): Promise<void> {
  const preference = await db.privacyPreference.findUnique({
    where: { id: "global" },
    select: { externalAIEnabled: true },
  });
  if (preference?.externalAIEnabled !== true) {
    throw new Error("EXTERNAL_AI_CONSENT_REQUIRED");
  }
}
