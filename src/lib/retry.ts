export async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (attempt < maxRetries) {
    try {
      return await fn();
    } catch (error: any) {
      // Se è un 429 (Rate Limit), NON riprovare. 
      // Riprovare consuma ulteriori richieste e peggiora il blocco.
      if (error?.status === 429) {
        throw new Error("Limite API raggiunto (5 richieste al minuto). Attendi 60 secondi prima di riprovare.");
      }
      // Se è un 503 (Sovraccarico server), riprova UNA volta sola dopo 3 secondi
      if (error?.status === 503) {
        attempt++;
        if (attempt >= maxRetries) throw new Error("Il server AI è momentaneamente sovraccarico. Riprova tra poco.");
        console.warn(`[Retry] Errore 503. Riprovo tra 3s...`);
        await new Promise(r => setTimeout(r, 3000));
      } else {
        throw error;
      }
    }
  }
  throw new Error("Tentativi massimi superati");
}