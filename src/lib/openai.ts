import OpenAI from "openai";
import { assertExternalAIConsent } from "@/lib/ai-consent";

type ChatParams = Parameters<OpenAI["chat"]["completions"]["create"]>[0];

const geminiKey = process.env.GEMINI_API_KEY;
const groqKey = process.env.GROQ_API_KEY;
const openRouterKey = process.env.OPENROUTER_API_KEY;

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
  openrouter: ["openrouter/free"],
} as const;

// Cooldowns are an optimization, not a correctness requirement. Provider errors
// still fall through immediately to the next provider/model.
const providerCooldowns = new Map<string, number>();

function getProviders(): Provider[] {
  const providers: Provider[] = [];
  if (geminiClient) providers.push({ name: "Gemini Free", client: geminiClient, models: [...FREE_MODELS.gemini] });
  if (groqClient) providers.push({ name: "Groq Free", client: groqClient, models: [...FREE_MODELS.groq] });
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
    case "502":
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
    "OpenRouter Free": 2,
  };
  return [...providers].sort((a, b) => (rank[a.name] ?? 9) - (rank[b.name] ?? 9));
}

async function createCompletion(params: ChatParams): Promise<any> {
  await assertExternalAIConsent();
  const providers = orderProviders(getProviders(), requestIntent(params));
  if (!providers.length) {
    throw new Error("Nessun provider AI gratuito configurato. Configura GEMINI_API_KEY, GROQ_API_KEY o OPENROUTER_API_KEY. I provider a pagamento sono disabilitati.");
  }

  const failures: string[] = [];
  for (const provider of providers) {
    for (const model of provider.models) {
      const key = `${provider.name}:${model}`;
      if ((providerCooldowns.get(key) || 0) > Date.now()) {
        failures.push(`${provider.name}: in pausa temporanea`);
        continue;
      }
      try {
        const response = await provider.client.chat.completions.create({ ...params, model } as ChatParams);
        const message = (response as any)?.choices?.[0]?.message;
        const rawContent = message?.content;
        const normalizedContent = typeof rawContent === "string"
          ? rawContent.trim()
          : Array.isArray(rawContent)
            ? rawContent.map((part: any) => typeof part?.text === "string" ? part.text : "").filter(Boolean).join("\n").trim()
            : "";
        if (!normalizedContent) {
          const emptyResponse = new Error("Risposta vuota") as Error & { status: number };
          emptyResponse.status = 502;
          throw emptyResponse;
        }
        // Normalize compatible multimodal content to the string shape expected by
        // existing application routes and prompts.
        message.content = normalizedContent;
        return response;
      } catch (error) {
        const status = statusOf(error);
        const cooldown = cooldownMs(error);
        if (cooldown) providerCooldowns.set(key, Date.now() + cooldown);
        const reason = status === "401" || status === "403" ? "chiave non autorizzata"
          : status === "429" ? "quota o rate limit raggiunto"
          : status === "502" ? "risposta vuota"
          : status === "503" || status === "529" ? "servizio sovraccarico"
          : status === "404" ? "modello non disponibile"
          : `errore ${status}`;
        failures.push(`${provider.name} (${model}): ${reason}`);
        console.error(`Provider AI ${provider.name} (model ${model}) failed with status ${status}; trying free fallback.`);
      }
    }
  }

  const summary = failures.length ? failures.join("; ") : "nessun provider disponibile";
  throw new Error(`Nessun provider AI gratuito ha completato la richiesta. ${summary}. Riprova tra poco o verifica le chiavi e le quote nelle Impostazioni.`);
}

/** Minimal live probes. Never returns keys or raw provider payloads. */
export async function runAIProviderDiagnostics() {
  const providers = getProviders();
  const results: Array<{ provider: string; model: string; status: "ok" | "error"; httpStatus?: string; message: string }> = [];
  for (const provider of providers) {
    const model = provider.models[0];
    try {
      const response = await provider.client.chat.completions.create({
        model,
        messages: [{ role: "user", content: "Rispondi esclusivamente con: OK" }],
        max_tokens: 8,
        temperature: 0,
        stream: false,
      } as ChatParams) as OpenAI.Chat.Completions.ChatCompletion;
      const answer: unknown = response.choices?.[0]?.message?.content;
      const normalizedAnswer = typeof answer === "string"
        ? answer.trim()
        : Array.isArray(answer)
          ? answer.map((part: any) => typeof part?.text === "string" ? part.text : "").join("").trim()
          : "";
      results.push({
        provider: provider.name,
        model,
        status: normalizedAnswer ? "ok" : "error",
        message: normalizedAnswer ? "Connessione e generazione verificate." : "Il provider ha risposto senza contenuto testuale.",
      });
    } catch (error) {
      const httpStatus = statusOf(error);
      results.push({
        provider: provider.name,
        model,
        status: "error",
        httpStatus,
        message: httpStatus === "401" || httpStatus === "403" ? "Chiave non valida o non autorizzata."
          : httpStatus === "429" ? "Quota gratuita o limite di frequenza raggiunto."
          : httpStatus === "503" || httpStatus === "529" ? "Servizio temporaneamente sovraccarico."
          : "Richiesta non riuscita; controllare configurazione e log.",
      });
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

/** Safe configuration snapshot; never performs network requests or exposes secrets. */
export function getAIProviderConfiguration() {
  const providers = [
    ...(geminiClient ? [{ name: "Gemini Free", models: [...FREE_MODELS.gemini] }] : []),
    ...(groqClient ? [{ name: "Groq Free", models: [...FREE_MODELS.groq] }] : []),
    ...(openRouterClient ? [{ name: "OpenRouter Free", models: [...FREE_MODELS.openrouter] }] : []),
  ];
  return { configured: providers.length, providers, paidFallbackEnabled: false, freeOnly: true };
}
