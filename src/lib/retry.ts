/**
 * AI provider failover is already handled by src/lib/openai.ts.
 * Retrying the whole operation here would repeat every provider call and
 * waste free-tier quota, so this compatibility helper intentionally performs
 * exactly one attempt.
 */
export async function withRetry<T>(fn: () => Promise<T>, _maxRetries = 1): Promise<T> {
  return fn();
}
