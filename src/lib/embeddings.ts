import OpenAI from "openai";

const openAIClient = process.env.OPENAI_API_KEY && process.env.ALLOW_PAID_AI_FALLBACK === "true"
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;
const geminiKey = process.env.GEMINI_API_KEY;
const EMBEDDING_DIMENSIONS = 1536;

export async function getEmbedding(input: string): Promise<number[]> {
  const text = input.trim().slice(0, 12000);
  if (!text) throw new Error("Testo vuoto: impossibile creare l'embedding.");

  // Gemini is the primary embedding provider so semantic search keeps working
  // even when the OpenAI prepaid balance is exhausted.
  if (geminiKey) {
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
      if (!response.ok) throw new Error(`Servizio embeddings Gemini non disponibile (HTTP ${response.status}).`);
      const result = await response.json();
      const values = result.embedding?.values;
      if (Array.isArray(values) && values.length === EMBEDDING_DIMENSIONS) return values;
      throw new Error("Dimensione embedding Gemini non valida.");
    } catch (error) {
      console.error("Gemini embeddings unavailable; trying the next configured provider.", error);
    }
  }

  if (openAIClient) {
    const result = await openAIClient.embeddings.create({
      model: process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small",
      input: text,
      dimensions: EMBEDDING_DIMENSIONS,
    });
    const values = result.data[0]?.embedding;
    if (values?.length === EMBEDDING_DIMENSIONS) return values;
    throw new Error("Dimensione embedding OpenAI non valida.");
  }

  throw new Error("Il provider di embeddings Gemini non è disponibile o ha raggiunto il limite gratuito. Riprova più tardi. Gli embeddings di provider diversi non vengono mescolati per preservare la coerenza della ricerca semantica.");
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
