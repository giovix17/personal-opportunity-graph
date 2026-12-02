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

type Provider = {
  name: string;
  client: OpenAI;
  models: string[];
};

function uniqueModels(models: string[]) {
  return [...new Set(models.map((model) => model.trim()).filter(Boolean))];
}

function getProviders(): Provider[] {
  const providers: Provider[] = [];

  if (openAIClient) {
    providers.push({
      name: "OpenAI",
      client: openAIClient,
      models: uniqueModels([process.env.OPENAI_MODEL || "gpt-4o-mini"]),
    });
  }

  if (geminiClient) {
    // Gemini 2.5 access is restricted for some API projects. Prefer the
    // current generally available Flash model and retain safe model fallbacks.
    providers.push({
      name: "Gemini",
      client: geminiClient,
      models: uniqueModels([
        process.env.GEMINI_MODEL || "gemini-3.8-flash",
        "gemini-3.8-flash",
        "gemini-3.5-flash-lite",
      ]),
    });
  }

  if (groqKey) {
    providers.push({
      name: "Groq",
      client: groq,
      models: uniqueModels([process.env.GROQ_MODEL || "llama-3.1-8b-instant"]),
    });
  }

  return providers;
}

async function createCompletion(params: ChatParams): Promise<any> {
  const providers = getProviders();
  if (providers.length === 0) {
    throw new Error(
      "Nessun provider AI configurato. Inserisci OPENAI_API_KEY, GEMINI_API_KEY o GROQ_API_KEY nelle variabili d'ambiente."
    );
  }

  let lastError: unknown;
  for (const provider of providers) {
    for (const model of provider.models) {
      try {
        return await provider.client.chat.completions.create({
          ...params,
          model,
        } as ChatParams);
      } catch (error) {
        lastError = error;
        const status =
          typeof error === "object" && error !== null && "status" in error
            ? String((error as { status?: unknown }).status ?? "unknown")
            : "unknown";
        console.error(
          `Provider AI ${provider.name} (model ${model}) failed with status ${status}; trying the next available model/provider.`
        );
      }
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
