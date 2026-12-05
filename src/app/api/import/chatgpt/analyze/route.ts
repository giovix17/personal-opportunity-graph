import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { getEmbedding } from "@/lib/embeddings";
import { evidenceIsGrounded, extractUserMessages, scoreMemoryCandidate } from "@/lib/memory-quality";
import { ingestImportedMemoryFact } from "@/lib/memory-fact-ingestion";

export const runtime = "nodejs";
export const maxDuration = 60;

const pendingWhere = { AND: [{ tags: { contains: "#chatgpt-archive" } }, { tags: { not: { contains: "#chatgpt-analyzed" } } }, { title: { not: { contains: "Indice allegati" } } }, { title: { not: { contains: "Riepiloghi memoria" } } }, { title: { not: { contains: "Manifest archivio" } } }] };

const graphTypes: Record<string, string> = {
  interest: "INTEREST",
  skill: "SKILL",
  goal: "GOAL",
  project: "PROJECT",
  idea: "OPPORTUNITY",
  preference: "KNOWLEDGE",
  decision: "KNOWLEDGE",
  open_loop: "PROBLEM",
  profile: "KNOWLEDGE",
};

function cleanLabel(value: string) {
  const cleaned = value.trim().replace(/\s+/g, " ");
  return cleaned.length > 155 ? cleaned.slice(0, 152) + "..." : cleaned;
}

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [total, pending, extracted] = await Promise.all([
      db.note.count({ where: { tags: { contains: "#chatgpt-archive" } } }),
      db.note.count({ where: pendingWhere }),
      db.note.count({ where: { tags: { contains: "#chatgpt-insight" } } }),
    ]);
    return NextResponse.json({ total, pending, extracted });
  } catch { return NextResponse.json({ error: "Stato analisi non disponibile." }, { status: 500 }); }
}

export async function POST() {
  try {
    const sources = await db.note.findMany({ where: pendingWhere, orderBy: { createdAt: "asc" }, take: 3 });
    if (!sources.length) return NextResponse.json({ processed: 0, extracted: 0, profileAdded: 0, opportunitiesAdded: 0, pending: 0, done: true });
    const userTranscripts = sources.map(source => extractUserMessages(source.content));
    const sourcePayload = sources.map((source, index) => ({ source_index: index, title: source.title, transcript: userTranscripts[index].slice(0, 12000) }));
    const completion = await openai.chat.completions.create({
      model: "automatic", response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Sei un curatore estremamente selettivo del PROFILO PERSONALE, non un riassuntore di conversazioni. Estrai esclusivamente segnali durevoli, distintivi e utili a comprendere la persona: interessi autentici, passioni, curiosità ricorrenti, abilità dimostrate, talenti potenziali supportati da comportamenti, obiettivi personali/professionali, progetti realmente intrapresi, idee proprie, preferenze personali, sfide ricorrenti e decisioni personali. REGOLA CRITICA: il fatto che un contenuto sia scritto dall utente NON significa che descriva l utente. Escludi tassativamente appunti universitari, definizioni, teorie, modelli (es. Porter), elenchi di nozioni, riassunti di libri/lezioni, esercizi, risposte d esame, materiale copiato o riformulato per studiare e qualsiasi conoscenza disciplinare che l utente sta semplicemente apprendendo. Non trasformare un argomento studiato in passione o competenza: studiare marketing non prova che il marketing sia una passione; conoscere una definizione non prova un abilità. Una skill è ammissibile solo se ci sono prove di applicazione, pratica, risultati o uso autonomo, non la semplice esposizione a contenuti didattici. Un interesse richiede segnali personali espliciti o ricorrenza volontaria, non la presenza in appunti. Le idee devono essere proposte o sviluppate dall utente, non esempi di lezione. Distingui fatti, ipotesi e informazioni datate; non dedurre che siano attuali. Se una fonte contiene prevalentemente studio, restituisci insights vuoto. Il campo transcript contiene ESCLUSIVAMENTE messaggi USER estratti tecnicamente dalla fonte. Usa solo questi contenuti e citazioni fedeli. Non attribuire mai all utente testo non presente nel transcript. Categorie ammesse per la memoria personale: profile|interest|skill|goal|project|idea|preference|decision|open_loop. È ammessa anche la categoria knowledge, ma SOLO per nozioni, appunti o concetti disciplinari esplicitamente presenti nei messaggi USER: questi elementi devono essere salvati esclusivamente nella knowledge base come materiale consultabile e NON devono mai diventare tratti personali, competenze, interessi o nodi del profilo. Per knowledge usa statement come sintesi neutra del concetto e evidence come citazione fedele. ESCLUDI anche richieste isolate e banali: una domanda su un prodotto, una traduzione, un calcolo, una ricerca web, una richiesta di spiegazione, una configurazione tecnica, un consiglio occasionale o un singolo prompt creativo NON sono automaticamente interessi, preferenze, abilità o obiettivi. Non registrare comportamenti ovvi o dettagli contingenti. Dai priorità a dichiarazioni autobiografiche esplicite, preferenze stabili, attività ricorrenti, progetti realmente avviati e obiettivi ancora rilevanti. Per interessi e passioni cerca continuità o coinvolgimento volontario; per competenze richiedi applicazione concreta, risultati o esperienza; per obiettivi e progetti richiedi intenzione personale e stato comprensibile. Una sola domanda non dimostra un tratto. Se il segnale è generico, ovvio, isolato, datato senza conferma, contraddittorio o poco utile tra sei mesi, ESCLUDILO. Ogni evidenza deve essere una citazione letterale e rintracciabile in un messaggio USER della fonte. Massimo 4 insight per fonte. Restituisci JSON valido nella forma {\"sources\":[{\"source_index\":0,\"insights\":[{\"category\":\"profile|interest|skill|goal|project|idea|preference|decision|open_loop|knowledge\",\"statement\":\"...\",\"confidence\":\"high|medium|low\",\"evidence\":\"breve citazione fedele del messaggio USER\",\"property_key\":\"chiave atomica stabile in snake_case, ad esempio work.location o interest.music\",\"value\":\"valore fattuale atomico, senza aggiungere inferenze\",\"context\":\"contesto opzionale che distingue ambiti diversi\"}]}]}. Se non emerge un segnale personale concreto, restituisci un array vuoto. Non inventare." },
        { role: "user", content: JSON.stringify(sourcePayload) },
      ],
    });
    const raw = completion.choices?.[0]?.message?.content;
    if (typeof raw !== "string") throw new Error("Risposta AI vuota.");
    const parsed = JSON.parse(raw);
    const byIndex = new Map<number, any[]>(Array.isArray(parsed.sources) ? parsed.sources.map((item: any) => [Number(item.source_index), Array.isArray(item.insights) ? item.insights : []] as [number, any[]]) : []);
    let extracted = 0;
    let profileAdded = 0;
    let opportunitiesAdded = 0;
    let memoryFactsAdded = 0;
    let duplicateSourcesLinked = 0;

    for (let index = 0; index < sources.length; index++) {
      const source = sources[index];
      const insights = (byIndex.get(index) || []).filter((item: any) => {
        if (typeof item.statement !== "string" || !item.statement.trim()) return false;
        if (typeof item.evidence !== "string" || !evidenceIsGrounded(userTranscripts[index], item.evidence)) return false;
        if (item.category === "knowledge") return true;
        if (!["profile","interest","skill","goal","project","idea","preference","decision","open_loop"].includes(item.category)) return false;
        return scoreMemoryCandidate({
          category: item.category,
          statement: item.statement,
          evidence: item.evidence,
          confidence: item.confidence,
        }).eligible;
      }).slice(0, 4);
      const personalInsights = insights.filter((item: any) => item.category !== "knowledge");
      const knowledgeInsights = insights.filter((item: any) => item.category === "knowledge");

      if (insights.length) {
        const renderItems = (items: any[]) => items.map((item: any, i: number) =>
          [(i + 1) + ". [" + item.category + " · confidenza " + (["high","medium","low"].includes(item.confidence) ? item.confidence : "non specificata") + "] " + item.statement.trim(),
           "Evidenza USER: " + String(item.evidence || "non fornita").slice(0, 400)].join("\n")
        );
        const sections = [
          "Archivio derivato da ChatGPT. Nessun elemento è automaticamente confermato.",
          "Fonte originale: " + source.title,
          "ID nota fonte: " + source.id,
          "",
          ...(personalInsights.length ? ["PROFILO PERSONALE · ipotesi da verificare", ...renderItems(personalInsights), ""] : []),
          ...(knowledgeInsights.length ? ["KNOWLEDGE BASE · materiale/concetti emersi; NON costituisce prova di competenza personale", ...renderItems(knowledgeInsights)] : []),
        ];
        const content = sections.join("\n");
        const tag = "#chatgpt-insight #derived #source-" + source.id + (knowledgeInsights.length ? " #chatgpt-knowledge" : "");
        let derivedNote = await db.note.findFirst({ where: { tags: { contains: "#source-" + source.id } }, select: { id: true } });

        // Recover safely if a previous request saved the insight note but failed halfway through graph synchronization.
        if (!derivedNote) {
          const note = await db.note.create({ data: { title: "[Analisi AI] " + source.title.replace("[ChatGPT] ", "").slice(0, 140), content, tags: tag } });
          derivedNote = { id: note.id };
          try {
            const embedding = await getEmbedding(content);
            const vectorString = "[" + embedding.join(",") + "]";
            await db.$executeRawUnsafe('UPDATE "Note" SET embedding = $1::vector WHERE id = $2', vectorString, note.id);
          } catch { console.warn("Derived archive insight saved without embedding."); }
        }
        extracted += insights.length;

        // Only personal-profile insights are promoted to graph nodes or temporal facts.
        // Knowledge items remain searchable notes and never become personal traits.
        for (const item of personalInsights) {
          const graphType = graphTypes[item.category];
          if (!graphType) continue;
          const label = cleanLabel(item.statement);
          const sourceMarker = "chatgpt-archive:" + source.id;
          let node = await db.graphNode.findFirst({ where: { label: { equals: label, mode: "insensitive" }, source: sourceMarker }, select: { id: true } });
          const evidence = String(item.evidence || "Evidenza non disponibile").slice(0, 400);
          if (!node) {
            node = await db.graphNode.create({
              data: {
                type: graphType,
                label,
                description: ("Estratto da: " + source.title + "\nEvidenza USER: " + evidence + "\nConfidenza AI: " + (item.confidence || "non specificata") + ". Da verificare prima di considerarlo un dato attuale.").slice(0, 1900),
                source: sourceMarker,
                confidence: "HYPOTHESIS",
              },
              select: { id: true },
            });
            profileAdded++;
          }

          // Temporal facts are created only when the model supplies an explicit atomic property/value pair.
          const propertyKey = typeof item.property_key === "string" && /^[a-zA-Z0-9._-]{2,160}$/.test(item.property_key)
            ? item.property_key.toLowerCase()
            : null;
          const factValue = typeof item.value === "string" ? item.value.trim().slice(0, 2000) : "";
          if (propertyKey && factValue) {
            const confidenceScore = item.confidence === "high" ? 0.85 : item.confidence === "medium" ? 0.65 : 0.4;
            try {
              const ingested = await ingestImportedMemoryFact({
                propertyKey,
                value: factValue,
                sourceId: source.id,
                confidence: confidenceScore,
              });
              if (ingested.created) memoryFactsAdded++;
              else duplicateSourcesLinked++;
            } catch (error) {
              // Legacy graph extraction remains intact if the temporal schema has not yet been migrated.
              console.warn("Temporal memory ingestion deferred:", error instanceof Error ? error.message : "unknown error");
            }
          }

          // Only explicit idea entries become draft opportunities; ordinary interests or problems are not promoted automatically.
          if (item.category === "idea" && ["high", "medium"].includes(item.confidence)) {
            const opportunityName = cleanLabel(item.statement);
            const opportunityMarker = "[Fonte archivio: " + source.id + "]";
            const alreadyExists = await db.opportunity.findFirst({
              where: { OR: [{ name: { equals: opportunityName, mode: "insensitive" } }, { description: { contains: opportunityMarker } }] },
              select: { id: true },
            });
            if (!alreadyExists) {
              const scores = { interest: 2, fun: 2, utility: 2, originality: 2, feasibility: 2, learning: 2, commercial: 1 };
              await db.opportunity.create({
                data: {
                  name: opportunityName.slice(0, 120),
                  description: ("Idea emersa da una conversazione precedente. Da validare: non è una decisione né un progetto approvato.\n\n" + evidence + "\n\n" + opportunityMarker).slice(0, 1200),
                  problem: "Da chiarire attraverso una verifica con l'utente.",
                  target: "Da definire.",
                  solution: item.statement.trim().slice(0, 800),
                  mvpFeatures: JSON.stringify(["Chiarire il bisogno", "Verificare che il problema sia ancora attuale"]),
                  difficulty: 3,
                  mvpTimeWeeks: null,
                  scores: JSON.stringify(scores),
                  weightedScore: 1.9,
                  status: "NEW",
                  linkedNodeIds: JSON.stringify([node.id]),
                },
              });
              opportunitiesAdded++;
            }
          }
        }
      }
      await db.note.update({ where: { id: source.id }, data: { tags: source.tags + " #chatgpt-analyzed" } });
    }
    const pending = await db.note.count({ where: pendingWhere });
    return NextResponse.json({ processed: sources.length, extracted, profileAdded, memoryFactsAdded, duplicateSourcesLinked, opportunitiesAdded, pending, done: pending === 0 });
  } catch (error) {
    console.error("ChatGPT archive analysis failed:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message.slice(0, 400) : "Analisi non riuscita. Le fonti originali restano intatte." }, { status: 500 });
  }
}
