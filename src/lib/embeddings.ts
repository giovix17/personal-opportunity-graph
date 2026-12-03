import OpenAI from "openai";

const openAIClient = process.env.OPENAI_API_KEY && process.env.ALLOW_PAID_AI_FALLBACK === "true"
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;
const geminiKey = process.env.GEMINI_API_KEY;
const openRouterKey = process.env.OPENROUTER_API_KEY;
const EMBEDDING_DIMENSIONS = 1536;
const OPENROUTER_FREE_EMBEDDING_MODEL = "nvidia/nemotron-3.5-embed-1b:free";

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
      console.error("Gemini embeddings unavailable; trying OpenAI fallback.", error);
      if (!openAIClient) throw error;
    }
  }

  // OpenRouter free multilingual embeddings; truncate the supported 2048-dim output
  // to the existing vector(1536) schema, consistently for documents and queries.
  if (openRouterKey) {
    try {
      const response = await fetch("https://openrouter.ai/api/v1/embeddings", {
        method: "POST",
        headers: { Authorization: `Bearer ${openRouterKey}`, "Content-Type": "application/json", "HTTP-Referer": process.env.APP_URL || "https://personal-opportunity-graph.vercel.app", "X-Title": "Personal Opportunity Graph" },
        body: JSON.stringify({ model: OPENROUTER_FREE_EMBEDDING_MODEL, input: text, encoding_format: "float" }),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw new Error(`OpenRouter embeddings unavailable (HTTP ${response.status}).`);
      const result = await response.json();
      const values = result.data?.[0]?.embedding;
      if (!Array.isArray(values) || values.length < EMBEDDING_DIMENSIONS || values.some((value: unknown) => typeof value !== "number" || !Number.isFinite(value))) throw new Error("OpenRouter returned an invalid embedding.");
      return values.slice(0, EMBEDDING_DIMENSIONS);
    } catch (error) {
      console.error("OpenRouter free embeddings unavailable.", error);
      if (!openAIClient) throw error;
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

  throw new Error("Per la ricerca semantica configura GEMINI_API_KEY. L’uso di OpenAI a pagamento richiede ALLOW_PAID_AI_FALLBACK=true.");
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
