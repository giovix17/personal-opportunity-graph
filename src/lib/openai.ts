import OpenAI from "openai";

// Provider Principale
export const openai = new OpenAI({
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
  apiKey: process.env.GEMINI_API_KEY,
});

// Provider Secondario (Groq) - Da configurare opzionalmente in .env
export const groq = new OpenAI({
  baseURL: "https://api.groq.com/openai/v1",
  apiKey: process.env.GROQ_API_KEY || "missing",
});

export async function generateAIResponse(messages: any[], requireJson = false) {
  try {
    // Prova con Gemini
    return await openai.chat.completions.create({
      model: "gemini-3.5-flash-lite",
      messages,
      response_format: requireJson ? { type: "json_object" } : undefined,
    });
  } catch (error: any) {
    // Se va in errore (es. 429), usa Groq (Llama 3)
    if (process.env.GROQ_API_KEY) {
      console.warn("Gemini fallito, uso Groq fallback...");
      return await groq.chat.completions.create({
        model: "llama3-8b-8192",
        messages,
        response_format: requireJson ? { type: "json_object" } : undefined,
      });
    }
    throw error;
  }
}