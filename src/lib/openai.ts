import OpenAI from "openai";

type ChatParams = Parameters<OpenAI["chat"]["completions"]["create"]>[0];

const openAIKey = process.env.OPENAI_API_KEY;
const geminiKey = process.env.GEMINI_API_KEY;
const groqKey = process.env.GROQ_API_KEY;
const openRouterKey = process.env.OPENROUTER_API_KEY;

const paidFallbackEnabled = process.env.ALLOW_PAID_AI_FALLBACK === "true";
const openAIClient = openAIKey && paidFallbackEnabled ? new OpenAI({ apiKey: openAIKey, timeout: 25000, maxRetries: 0 }) : null;
const geminiClient = geminiKey
  ? new OpenAI({
      apiKey: geminiKey,
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      timeout: 25000,
      maxRetries: 0,
    })
  : null;

export const groq = new OpenAI({
  baseURL: "https://api.groq.com/openai/v1",
  apiKey: groqKey || "missing",
  timeout: 25000,
  maxRetries: 0,
});

const openRouterClient = openRouterKey
  ? new OpenAI({
      apiKey: openRouterKey,
      baseURL: "https://openrouter.ai/api/v1",
      timeout: 25000,
      maxRetries: 0,
      defaultHeaders: {
        "HTTP-Referer": process.env.APP_URL || "https://personal-opportunity-graph.vercel.app",
        "X-Title": "Personal Opportunity Graph",
      },
    })
  : null;

type Provider = { name: string; client: OpenAI; models: string[] };

function uniqueModels(models: string[]) {
  return [...new Set(models.map((model) => model.trim()).filter(Boolean))];
}

// Temporarily skip providers that just returned quota, rate-limit or availability errors.
// This avoids wasting a request on a provider that is already known to be unavailable.
const providerCooldowns = new Map<string, number>();

function getProviders(): Provider[] {
  const providers: Provider[] = [];

  // Free providers are preferred. Paid OpenAI usage is disabled by default
  // and requires the explicit ALLOW_PAID_AI_FALLBACK=true opt-in.
  if (geminiClient) {
    providers.push({
      name: "Gemini",
      client: geminiClient,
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
  if (openRouterClient) {
    providers.push({
      name: "OpenRouter (modelli gratuiti)",
      client: openRouterClient,
      models: ["openrouter/free"],
    });
  }
  if (openAIClient) {
    providers.push({
      name: "OpenAI (fallback)",
      client: openAIClient,
      models: uniqueModels([process.env.OPENAI_MODEL || "gpt-4o-mini"]),
    });
  }
  return providers;
}

function statusOf(error: unknown) {
  return typeof error === "object" && error !== null && "status" in error
    ? String((error as { status?: unknown }).status ?? "unknown")
    : "unknown";
}

function shouldCooldown(error: unknown) {
  const status = statusOf(error);
  return status === "402" || status === "429" || status === "503" || status === "529";
}

async function createCompletion(params: ChatParams): Promise<any> {
  const providers = getProviders();
  if (!providers.length) {
    throw new Error("Nessun provider AI gratuito configurato. Inserisci GEMINI_API_KEY, GROQ_API_KEY o OPENROUTER_API_KEY nelle variabili d'ambiente. OpenAI a pagamento è disabilitato per impostazione predefinita.");
  }
  let lastError: unknown;
  for (const provider of providers) {
    for (const model of provider.models) {
      const key = `${provider.name}:${model}`;
      const cooldownUntil = providerCooldowns.get(key) || 0;
      if (cooldownUntil > Date.now()) continue;
      try {
        return await provider.client.chat.completions.create({ ...params, model } as ChatParams);
      } catch (error) {
        lastError = error;
        if (shouldCooldown(error)) {
          // 429/402 may mean exhausted free quota or credits; 503/529 usually mean overload.
          // Keep the provider out of the hot path briefly and continue with the next one.
          providerCooldowns.set(key, Date.now() + 15 * 60 * 1000);
        }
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
          message: httpStatus === "402" ? "Saldo o budget insufficiente: questo provider potrebbe richiedere crediti." :
            httpStatus === "404" ? "Modello non trovato o non disponibile per questa API key." :
            httpStatus === "401" || httpStatus === "403" ? "Credenziali non valide o senza autorizzazione." :
            httpStatus === "429" ? "Quota gratuita esaurita oppure limite di frequenza raggiunto. Il sistema proverà il provider successivo." :
            httpStatus === "503" || httpStatus === "529" ? "Servizio temporaneamente sovraccarico. Il sistema proverà il provider successivo." :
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
