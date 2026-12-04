import OpenAI from "openai";

type ChatParams = Parameters<OpenAI["chat"]["completions"]["create"]>[0];

const geminiKey = process.env.GEMINI_API_KEY;
const groqKey = process.env.GROQ_API_KEY;
const openRouterKey = process.env.OPENROUTER_API_KEY;
const cloudflareAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const cloudflareApiToken = process.env.CLOUDFLARE_API_TOKEN;\nconst cloudflareAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;\nconst cloudflareApiToken = process.env.CLOUDFLARE_API_TOKEN;

// Deliberately no OpenAI API client: ChatGPT subscriptions are not API credits,
// and this application must never incur token charges.
const geminiClient = geminiKey
  ? new OpenAI({
      apiKey: geminiKey,
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      timeout: 20000,
      maxRetries: 0,
    })
  : null;

const groqClient = groqKey
  ? new OpenAI({
      baseURL: "https://api.groq.com/openai/v1",
      apiKey: groqKey,
      timeout: 20000,
      maxRetries: 0,
    })
  : null;

const cloudflareClient = cloudflareAccountId && cloudflareApiToken\n  ? new OpenAI({ apiKey: cloudflareApiToken, baseURL: `https://api.cloudflare.com/client/v4/accounts/${cloudflareAccountId}/ai/v1`, timeout: 25000, maxRetries: 0 })\n  : null;\n\nconst cloudflareClient = cloudflareAccountId && cloudflareApiToken
  ? new OpenAI({
      apiKey: cloudflareApiToken,
      baseURL: `https://api.cloudflare.com/client/v4/accounts/${cloudflareAccountId}/ai/v1`,
      timeout: 25000,
      maxRetries: 0,
    })
  : null;

const openRouterClient = openRouterKey
  ? new OpenAI({
      apiKey: openRouterKey,
      baseURL: "https://openrouter.ai/api/v1",
      timeout: 20000,
      maxRetries: 0,
      defaultHeaders: {
        "HTTP-Referer": process.env.APP_URL || "https://personal-opportunity-graph.vercel.app",
        "X-Title": "Personal Opportunity Graph",
      },
    })
  : null;

type Provider = { name: string; client: OpenAI; models: string[] };

// Only models with a documented free API tier / free-model router are allowlisted.
// Do not add a model here unless its API price is explicitly $0 for this route.
const FREE_MODELS = {
  gemini: ["gemini-3.8-flash", "gemini-3.1-flash-lite"],
  groq: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"],
  cloudflare: ["@cf/zai-org/glm-4.7-flash", "@cf/google/gemma-4-26b-a4b-it"],\n  cloudflare: ["@cf/zai-org/glm-4.7-flash", "@cf/google/gemma-4-26b-a4b-it"],
  openrouter: ["openrouter/free"],
} as const;

// Cooldowns are an optimization, not a correctness requirement. Provider errors
// still fall through immediately to the next provider/model.
const providerCooldowns = new Map<string, number>();

function getProviders(): Provider[] {
  const providers: Provider[] = [];
  if (geminiClient) providers.push({ name: "Gemini Free", client: geminiClient, models: [...FREE_MODELS.gemini] });
  if (groqClient) providers.push({ name: "Groq Free", client: groqClient, models: [...FREE_MODELS.groq] });
  if (cloudflareClient) providers.push({ name: "Cloudflare Workers AI Free", client: cloudflareClient, models: [...FREE_MODELS.cloudflare] });\n  if (cloudflareClient) providers.push({ name: "Cloudflare Workers AI Free", client: cloudflareClient, models: [...FREE_MODELS.cloudflare] });
  if (openRouterClient) providers.push({ name: "OpenRouter Free", client: openRouterClient, models: [...FREE_MODELS.openrouter] });
  return providers;
}

function statusOf(error: unknown) {
  return typeof error === "object" && error !== null && "status" in error
    ? String((error as { status?: unknown }).status ?? "unknown")
    : "unknown";
}

function cooldownMs(error: unknown) {
  switch (statusOf(error)) {
    case "401":
    case "403": return 60 * 60 * 1000;
    case "402": return 24 * 60 * 60 * 1000;
    case "404": return 24 * 60 * 60 * 1000;
    case "429": return 5 * 60 * 1000;
    case "503":
    case "529": return 30 * 1000;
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
  // Gemini is the default quality-first provider for every task. Groq is the
  // first fallback; OpenRouter routes only to its free-model pool.
  const rank: Record<string, number> = {
    "Gemini Free": 0,
    "Groq Free": 1,
    "Cloudflare Workers AI Free": 2,\n    "OpenRouter Free": 3,
  };
  return [...providers].sort((a, b) => (rank[a.name] ?? 9) - (rank[b.name] ?? 9));
}

async function createCompletion(params: ChatParams): Promise<any> {
  const providers = orderProviders(getProviders(), requestIntent(params));
  if (!providers.length) {
    throw new Error("Nessun provider AI gratuito configurato. Configura GEMINI_API_KEY, GROQ_API_KEY o OPENROUTER_API_KEY. I provider a pagamento sono disabilitati.");
  }

  let lastError: unknown;
  for (const provider of providers) {
    for (const model of provider.models) {
      const key = `${provider.name}:${model}`;
      if ((providerCooldowns.get(key) || 0) > Date.now()) continue;
      try {
        const response = await provider.client.chat.completions.create({ ...params, model } as ChatParams);
        const content = (response as any)?.choices?.[0]?.message?.content;
        const nonEmpty = typeof content === "string"
          ? content.trim().length > 0
          : Array.isArray(content) && content.some((part: any) => typeof part?.text === "string" && part.text.trim().length > 0);
        if (!nonEmpty) throw new Error(`Provider ${provider.name} ha restituito una risposta vuota.`);
        return response;
      } catch (error) {
        lastError = error;
        const cooldown = cooldownMs(error);
        if (cooldown) providerCooldowns.set(key, Date.now() + cooldown);
        console.error(`Provider AI ${provider.name} (model ${model}) failed with status ${statusOf(error)}; trying free fallback.`);
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Tutti i provider AI gratuiti configurati non sono disponibili.");
}

/** Minimal live probes. Never returns keys or raw provider payloads. */
export async function runAIProviderDiagnostics() {
  const providers = getProviders();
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
        const nonEmpty = typeof answer === "string" ? answer.trim().length > 0
          : Array.isArray(answer) && answer.some((part: any) => typeof part?.text === "string" && part.text.trim().length > 0);
        results.push({ provider: provider.name, model, status: nonEmpty ? "ok" : "error", message: nonEmpty ? "Connessione e generazione verificate." : "Risposta vuota." });
      } catch (error) {
        const httpStatus = statusOf(error);
        results.push({
          provider: provider.name,
          model,
          status: "error",
          httpStatus,
          message: httpStatus === "401" || httpStatus === "403" ? "Chiave non valida, modello non autorizzato o piano non abilitato."
            : httpStatus === "402" ? "Richiesta rifiutata per fatturazione: modello non utilizzabile nel piano gratuito."
            : httpStatus === "429" ? "Quota gratuita o limite di frequenza raggiunto."
            : httpStatus === "503" || httpStatus === "529" ? "Servizio temporaneamente sovraccarico."
            : "Richiesta non riuscita; controllare configurazione e log.",
        });
      }
    }
  }
  return { configured: providers.length, results, paidFallbackEnabled: false, freeOnly: true };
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
