import { createHmac } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

function rateLimitKey(request: Request, secret: string): string {
  // Netlify overwrites this platform header with the connecting client's IP.
  // Never trust a client-supplied X-Forwarded-For value for this security boundary.
  const address = request.headers.get("x-nf-client-connection-ip")?.trim() || "unknown";
  return createHmac("sha256", secret).update(`pog-login:${address}`).digest("hex");
}

/** Atomically reserve a login attempt in PostgreSQL across serverless instances. */
export async function consumeLoginAttempt(request: Request, secret: string) {
  const now = new Date();
  const expiredBefore = new Date(now.getTime() - WINDOW_MS);
  const key = rateLimitKey(request, secret);
  const rows = await db.$queryRaw<Array<{ attempts: number; windowStartedAt: Date }>>(Prisma.sql`
    INSERT INTO "AuthRateLimit" ("key", "windowStartedAt", "attempts", "updatedAt")
    VALUES (${key}, ${now}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "attempts" = CASE
        WHEN "AuthRateLimit"."windowStartedAt" <= ${expiredBefore} THEN 1
        ELSE "AuthRateLimit"."attempts" + 1
      END,
      "windowStartedAt" = CASE
        WHEN "AuthRateLimit"."windowStartedAt" <= ${expiredBefore} THEN ${now}
        ELSE "AuthRateLimit"."windowStartedAt"
      END,
      "updatedAt" = ${now}
    RETURNING "attempts", "windowStartedAt"
  `);
  const row = rows[0];
  if (!row) throw new Error("AUTH_RATE_LIMIT_UNAVAILABLE");
  const retryAfterSeconds = Math.max(1, Math.ceil((row.windowStartedAt.getTime() + WINDOW_MS - now.getTime()) / 1000));
  return { allowed: row.attempts <= MAX_ATTEMPTS, retryAfterSeconds, attempts: row.attempts };
}

export async function clearLoginAttempts(request: Request, secret: string): Promise<void> {
  const key = rateLimitKey(request, secret);
  await db.authRateLimit.deleteMany({ where: { key } });
}
