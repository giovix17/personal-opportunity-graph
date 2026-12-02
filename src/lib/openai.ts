import OpenAI from "openai";

type ChatParams = Parameters<OpenAI["chat"]["completions"]["create"]>[0];

const openAIKey = process.env.OPENAI_API_KEY;
const geminiKey = process.env.GEMINI_API_KEY;
const groqKey = process.env.GROQ_API_KEY;

const openAIClient = openAIKey
  ? new OpenAI({ apiKey: openAIKey })
  : null;

const geminiClient = geminiKey
  ? new OpenAI({
      apiKey: geminiKey,
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
    })
  : null;

export const groq = new OpenAI({
  baseURL: "https://api.groq.com/openai/v1",
  apiKey: groqKey || "missing",
});

function getProviders() {
  // OpenAI is preferred when both keys are configured; Gemini is the automatic fallback.
  const providers = [
    openAIClient && {
      name: "OpenAI",
      client: openAIClient,
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    },
    geminiClient && {
      name: "Gemini",
      client: geminiClient,
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    },
  ].filter(Boolean) as Array<{
    name: string;
    client: OpenAI;
    model: string;
  }>;

  if (providers.length === 0 && groqKey) {
    providers.push({
      name: "Groq",
      client: groq,
      model: process.env.GROQ_MODEL || "llama-3.1-8b-instant",
    });
  }

  return providers;
}

async function createCompletion(params: ChatParams): Promise<any> {
  const providers = getProviders();
  if (providers.length === 0) {
    throw new Error(
      "Nessun provider AI configurato. Inserisci OPENAI_API_KEY e/o GEMINI_API_KEY nelle variabili d'ambiente."
    );
  }

  let lastError: unknown;
  for (const provider of providers) {
    try {
      return await provider.client.chat.completions.create({
        ...params,
        model: provider.model,
      } as ChatParams);
    } catch (error) {
      lastError = error;
      console.error(`Provider AI ${provider.name} non disponibile; provo il successivo.`);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Tutti i provider AI configurati non sono al momento disponibili.");
}

// Mantiene compatibilità con tutte le API già presenti nell'app.
// Il modello viene scelto lato server: la chiave API non viene mai esposta al browser.
export const openai = {
  chat: {
    completions: {
      create: createCompletion,
    },
  },
} as unknown as OpenAI;

export async function generateAIResponse(messages: any[], requireJson = false) {
  return createCompletion({
    messages,
    response_format: requireJson ? { type: "json_object" } : undefined,
    model: "automatic",
  } as ChatParams);
}
