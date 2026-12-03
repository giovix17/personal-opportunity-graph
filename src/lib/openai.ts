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
        "gemini-3.1-flash-lite",
        "gemini-3.8-flash",
      ]),
    });
  }
  if (groqKey) {
    providers.push({
      name: "Groq",
      client: groq,
      models: uniqueModels([
        process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        "openai/gpt-oss-20b",
        "openai/gpt-oss-120b",
      ]),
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

function cooldownMs(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  if (message.includes("free-models-per-day") || message.includes("free model requests per day")) return 24 * 60 * 60 * 1000;
  switch (statusOf(error)) {
    case "401":
    case "403": return 60 * 60 * 1000;
    case "402": return 60 * 60 * 1000;
    case "404": return 24 * 60 * 60 * 1000;
    case "429": return 15 * 60 * 1000;
    case "503":
    case "529": return 45 * 1000;
    default: return 0;
  }
}

function requestIntent(params: ChatParams): "structured" | "reasoning" | "conversation" {
  const messages = Array.isArray(params.messages) ? params.messages : [];
  const prompt = messages.map((message: any) => typeof message.content === "string" ? message.content : "").join("\n").toLowerCase();
  if (params.response_format || /json valido|esclusivamente.*json|restituisci json|oggetto json|archivista personale/.test(prompt)) return "structured";
  if (/analizza|strategist|consulente esperto|product discovery|valuta.*idea|personal analyst|strategia|approfondit/.test(prompt)) return "reasoning";
  return "conversation";
}

function orderProviders(providers: Provider[], intent: ReturnType<typeof requestIntent>) {
  const rank: Record<string, number> = intent === "conversation"
    ? { Groq: 0, Gemini: 1, "OpenRouter (modelli gratuiti)": 2, "OpenAI (fallback)": 3 }
    : intent === "structured"
      ? { Gemini: 0, "OpenRouter (modelli gratuiti)": 1, Groq: 2, "OpenAI (fallback)": 3 }
      : { Gemini: 0, Groq: 1, "OpenRouter (modelli gratuiti)": 2, "OpenAI (fallback)": 3 };
  return [...providers].sort((a, b) => (rank[a.name] ?? 9) - (rank[b.name] ?? 9));
}

async function createCompletion(params: ChatParams): Promise<any> {
  const providers = orderProviders(getProviders(), requestIntent(params));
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
        const response = await provider.client.chat.completions.create({ ...params, model } as ChatParams);
        const content = (response as any)?.choices?.[0]?.message?.content;
        const nonEmpty = typeof content === "string" ? content.trim().length > 0 : Array.isArray(content) && content.some((part: any) => typeof part?.text === "string" && part.text.trim().length > 0);
        if (!nonEmpty) throw new Error(`Provider ${provider.name} returned an empty completion.`);
        return response;
      } catch (error) {
        lastError = error;
        const cooldown = cooldownMs(error);
        if (cooldown) providerCooldowns.set(key, Date.now() + cooldown);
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
    // One small probe per provider: diagnostics must not burn fallback model quota.
    for (const model of provider.models.slice(0, 1)) {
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
  return { configured: providers.length, results, paidFallbackEnabled };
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
