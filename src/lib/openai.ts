import OpenAI from "openai";

type ChatParams = Parameters<OpenAI["chat"]["completions"]["create"]>[0];

const openAIKey = process.env.OPENAI_API_KEY;
const geminiKey = process.env.GEMINI_API_KEY;
const groqKey = process.env.GROQ_API_KEY;

const openAIClient = openAIKey ? new OpenAI({ apiKey: openAIKey }) : null;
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

type Provider = { name: string; client: OpenAI; models: string[] };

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
    providers.push({
      name: "Gemini",
      client: geminiClient,
      // Prefer Flash-Lite: it was verified successfully in the live diagnostics.
      // Keep Flash as a secondary option in case the lighter model is unavailable.
      models: uniqueModels([
        process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
        "gemini-3.5-flash-lite",
        "gemini-3.8-flash",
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

function statusOf(error: unknown) {
  return typeof error === "object" && error !== null && "status" in error
    ? String((error as { status?: unknown }).status ?? "unknown")
    : "unknown";
}

async function createCompletion(params: ChatParams): Promise<any> {
  const providers = getProviders();
  if (!providers.length) {
    throw new Error("Nessun provider AI configurato. Inserisci OPENAI_API_KEY, GEMINI_API_KEY o GROQ_API_KEY nelle variabili d'ambiente.");
  }
  let lastError: unknown;
  for (const provider of providers) {
    for (const model of provider.models) {
      try {
        return await provider.client.chat.completions.create({ ...params, model } as ChatParams);
      } catch (error) {
        lastError = error;
        console.error(`Provider AI ${provider.name} (model ${model}) failed with status ${statusOf(error)}; trying fallback.`);
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Tutti i provider AI configurati non sono al momento disponibili.");
}

/** Performs a real, minimal completion against each configured provider/model.
 * Returns only safe diagnostics; never returns API keys or raw provider payloads.
 */
export async function runAIProviderDiagnostics() {
  const providers = getProviders();
  if (!providers.length) {
    return { configured: 0, results: [], message: "Nessun provider AI configurato." };
  }
  const results: Array<{ provider: string; model: string; status: "ok" | "error"; httpStatus?: string; message: string }> = [];
  for (const provider of providers) {
    for (const model of provider.models) {
      try {
        const response = await provider.client.chat.completions.create({
          model,
          messages: [{ role: "user", content: "Rispondi esclusivamente con: OK" }],
          max_tokens: 8,
          temperature: 0,
          stream: false,
        } as ChatParams) as OpenAI.Chat.Completions.ChatCompletion;
        const answer = response.choices?.[0]?.message?.content;
        results.push({
          provider: provider.name,
          model,
          status: answer ? "ok" : "error",
          message: answer ? "Connessione e generazione verificate." : "Il provider ha risposto senza contenuto.",
        });
      } catch (error) {
        const httpStatus = statusOf(error);
        results.push({
          provider: provider.name,
          model,
          status: "error",
          httpStatus,
          message: httpStatus === "404" ? "Modello non trovato o non disponibile per questa API key." :
            httpStatus === "401" || httpStatus === "403" ? "Credenziali non valide o senza autorizzazione." :
            httpStatus === "429" ? "Quota/budget API esaurito oppure limite di frequenza raggiunto. Controlla Usage e Billing del provider." :
            httpStatus === "503" ? "Servizio temporaneamente sovraccarico (503). Riprova più tardi o usa il modello alternativo." :
            "Richiesta non riuscita; controllare configurazione e log server.",
        });
      }
    }
  }
  return { configured: providers.length, results };
}

export const openai = {
  chat: { completions: { create: createCompletion } },
} as unknown as OpenAI;

export async function generateAIResponse(messages: any[], requireJson = false) {
  return createCompletion({
    messages,
    response_format: requireJson ? { type: "json_object" } : undefined,
    model: "automatic",
  } as ChatParams);
}
