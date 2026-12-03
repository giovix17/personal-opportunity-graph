const geminiKey = process.env.GEMINI_API_KEY;
const EMBEDDING_DIMENSIONS = 1536;

// Embeddings must remain in one vector space. Do not silently switch provider:
// mixing Gemini and OpenAI vectors would corrupt semantic similarity results.
// This application is intentionally free-only; no paid API fallback is allowed.
let geminiUnavailableUntil = 0;
let lastGeminiFailure = "Provider Gemini non disponibile.";

function getCooldownMs(status: number) {
  if (status === 429) return 5 * 60 * 1000;
  if (status === 503 || status === 502 || status === 504) return 30 * 1000;
  return 60 * 1000;
}

export async function getEmbedding(input: string): Promise<number[]> {
  const text = input.trim().slice(0, 12000);
  if (!text) throw new Error("Testo vuoto: impossibile creare l'embedding.");
  if (!geminiKey) throw new Error("GEMINI_API_KEY non configurata. Indicizzazione sospesa senza ricorrere a provider a pagamento.");

  if (geminiUnavailableUntil > Date.now()) {
    const seconds = Math.ceil((geminiUnavailableUntil - Date.now()) / 1000);
    throw new Error(`Embeddings Gemini temporaneamente in pausa (${seconds}s). ${lastGeminiFailure} Riprova più tardi.`);
  }

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${encodeURIComponent(geminiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "models/gemini-embedding-001",
        content: { parts: [{ text }] },
        outputDimensionality: EMBEDDING_DIMENSIONS,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const status = response.status;
      lastGeminiFailure = status === 429
        ? "La quota gratuita Gemini è stata raggiunta."
        : status >= 500
          ? "Gemini è temporaneamente indisponibile."
          : `Gemini ha restituito HTTP ${status}.`;
      geminiUnavailableUntil = Date.now() + getCooldownMs(status);
      throw new Error(lastGeminiFailure);
    }

    const result = await response.json();
    const values = result.embedding?.values;
    if (Array.isArray(values) && values.length === EMBEDDING_DIMENSIONS) {
      geminiUnavailableUntil = 0;
      lastGeminiFailure = "Provider Gemini non disponibile.";
      return values;
    }

    lastGeminiFailure = "Dimensione embedding Gemini non valida.";
    geminiUnavailableUntil = Date.now() + 60 * 1000;
    throw new Error(lastGeminiFailure);
  } catch (error) {
    if (geminiUnavailableUntil <= Date.now()) {
      geminiUnavailableUntil = Date.now() + 30 * 1000;
      lastGeminiFailure = error instanceof Error ? error.message : "Errore di rete Gemini.";
    }
    console.warn("Gemini embeddings temporarily unavailable; no paid fallback will be attempted.");
    throw error instanceof Error ? error : new Error(lastGeminiFailure);
  }
}

export function cosineSimilarity(vecA: number[], vecB: number[]) {
  if (vecA.length !== vecB.length || vecA.length === 0) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (!normA || !normB) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
