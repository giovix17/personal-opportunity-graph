import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { openai } from "@/lib/openai";
import { getEmbedding } from "@/lib/embeddings";
import { appendUniqueTags, extractUserMessages, findGroundedUserEvidence, normalizeMemoryText, scoreMemoryCandidate } from "@/lib/memory-quality";
import { ingestImportedMemoryFact } from "@/lib/memory-fact-ingestion";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const pendingWhere = { AND: [{ tags: { contains: "#chatgpt-archive" } }, { tags: { not: { contains: "#chatgpt-analyzed" } } }, { title: { not: { contains: "Indice allegati" } } }, { title: { not: { contains: "Riepiloghi memoria" } } }, { title: { not: { contains: "Manifest archivio" } } }] };

const graphTypes: Record<string, string> = {
  interest: "INTEREST",
  skill: "SKILL",
  goal: "GOAL",
  project: "PROJECT",
  idea: "IDEA",
  preference: "PREFERENCE",
  decision: "DECISION",
  open_loop: "OPEN_LOOP",
  profile: "PROFILE",
};

const TEMPORAL_CANDIDATES_MARKER = "<!-- POG_TEMPORAL_CANDIDATES_V1:";
function parseCachedTemporalCandidates(content: string): any[] | null {
  const start = content.indexOf(TEMPORAL_CANDIDATES_MARKER);
  if (start < 0) return null;
  const jsonStart = start + TEMPORAL_CANDIDATES_MARKER.length;
  const end = content.indexOf(" -->", jsonStart);
  if (end < 0) return null;
  try {
    const parsed = JSON.parse(content.slice(jsonStart, end));
    return Array.isArray(parsed) ? parsed : null;
  } catch { return null; }
}
function serializeTemporalCandidates(insights: any[]) {
  const payload = insights.map(item => ({
    category: item.category,
    statement: item.statement,
    property_key: item.property_key || null,
    value: item.value || null,
    context: item.context || null,
    confidence: item.confidence || null,
    evidence: item.evidence,
    sourceMessageIndex: item.sourceMessageIndex,
  }));
  // Avoid terminating the HTML comment if an evidence quote contains a double hyphen.
  return TEMPORAL_CANDIDATES_MARKER + JSON.stringify(payload).replace(/--/g, "\\u002d\\u002d") + " -->";
}

function cleanLabel(value: string) {
  const cleaned = value.trim().replace(/\s+/g, " ");
  return cleaned.length > 155 ? cleaned.slice(0, 152) + "..." : cleaned;
}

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
    if (!sources.length) return NextResponse.json({ processed:0, extracted:0, profileAdded:0, memoryFactsAdded:0, duplicateSourcesLinked:0, opportunitiesAdded:0, skippedNoUserText:0, pending:0, done:true });
    const userTranscripts = sources.map(source => extractUserMessages(source.content));
    for (let index = 0; index < sources.length; index++) {
      if (!userTranscripts[index].trim()) {
        await db.note.update({
          where: { id: sources[index].id },
          data: { tags: appendUniqueTags(sources[index].tags, "#chatgpt-analyzed", "#chatgpt-no-user-text") },
        });
      }
    }
    const skippedNoUserText = userTranscripts.filter(text => !text.trim()).length;
    if (skippedNoUserText === sources.length) {
      const pending = await db.note.count({ where: pendingWhere });
      return NextResponse.json({ processed:sources.length, extracted:0, profileAdded:0, memoryFactsAdded:0, duplicateSourcesLinked:0, opportunitiesAdded:0, skippedNoUserText, pending, done:pending===0 });
    }

    // Fail before calling an AI provider if temporal memory is not ready. This prevents extracting
    // and marking sources as analyzed while the durable fact store is unavailable.
    try { await db.memoryFact.count(); }
    catch {
      return NextResponse.json({ error:"La memoria temporale non è ancora attiva. L'analisi non è partita e non sono state usate quote AI." }, { status:503 });
    }

    const existingDerivedNotes = await Promise.all(sources.map(source =>
      db.note.findFirst({ where:{ tags:{ contains:"#source-"+source.id } }, select:{ id:true,content:true,tags:true } })
    ));
    const cachedByIndex = new Map<number, any[]>();
    const sourcePayload = sources.flatMap((source,index) => {
      if (!userTranscripts[index].trim()) return [];
      const cached = existingDerivedNotes[index] ? parseCachedTemporalCandidates(existingDerivedNotes[index]!.content) : null;
      if (cached) { cachedByIndex.set(index,cached); return []; }
      return [{ source_index:index, title:source.title, transcript:userTranscripts[index].slice(0,12000) }];
    });

    let byIndex = new Map<number, any[]>();
    if (sourcePayload.length > 0) {
      const completion = await openai.chat.completions.create({
        model: "automatic", response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Sei un curatore estremamente selettivo del PROFILO PERSONALE, non un riassuntore di conversazioni. Estrai esclusivamente segnali durevoli, distintivi e utili a comprendere la persona: interessi autentici, passioni, curiosità ricorrenti, abilità dimostrate, talenti potenziali supportati da comportamenti, obiettivi personali/professionali, progetti realmente intrapresi, idee proprie, preferenze personali, sfide ricorrenti e decisioni personali. REGOLA CRITICA: il fatto che un contenuto sia scritto dall utente NON significa che descriva l utente. Escludi tassativamente dal PROFILO PERSONALE appunti universitari, definizioni, teorie, modelli (es. Porter), elenchi di nozioni, riassunti di libri/lezioni, esercizi, risposte d esame, materiale copiato o riformulato per studiare e qualsiasi conoscenza disciplinare che l utente sta semplicemente apprendendo. Se questi contenuti hanno valore come materiale consultabile, classificali esclusivamente come knowledge: non rappresentano automaticamente ciò che la persona sa, padroneggia o considera un interesse. Non trasformare un argomento studiato in passione o competenza: studiare marketing non prova che il marketing sia una passione; conoscere una definizione non prova un abilità. Una skill è ammissibile solo se ci sono prove di applicazione, pratica, risultati o uso autonomo, non la semplice esposizione a contenuti didattici. Un interesse richiede segnali personali espliciti o ricorrenza volontaria, non la presenza in appunti. Le idee devono essere proposte o sviluppate dall utente, non esempi di lezione. Distingui fatti, ipotesi e informazioni datate; non dedurre che siano attuali. Se una fonte contiene prevalentemente studio, non produrre insight personali; puoi estrarre al massimo 4 elementi knowledge utili e distinti, solo quando esiste una citazione USER fedele e il concetto è chiaramente presente. Usa solo evidenze USER e citazioni fedeli. Categorie ammesse per il profilo personale: profile|interest|skill|goal|project|idea|preference|decision|open_loop. È ammessa anche la categoria knowledge esclusivamente per concetti disciplinari, appunti o nozioni presenti nei messaggi USER: salvali come materiale consultabile nella knowledge base, senza mai interpretarli come tratti personali, interessi o competenze. Le knowledge non devono essere trasformate in nodi del profilo. ESCLUDI anche richieste isolate e banali: una domanda su un prodotto, una traduzione, un calcolo, una ricerca web, una richiesta di spiegazione, una configurazione tecnica, un consiglio occasionale o un singolo prompt creativo NON sono automaticamente interessi, preferenze, abilità o obiettivi. Non registrare comportamenti ovvi o dettagli contingenti. Dai priorità a dichiarazioni autobiografiche esplicite, preferenze stabili, attività ricorrenti, progetti realmente avviati e obiettivi ancora rilevanti. Per interessi e passioni cerca continuità o coinvolgimento volontario; per competenze richiedi applicazione concreta, risultati o esperienza; per obiettivi e progetti richiedi intenzione personale e stato comprensibile. Una sola domanda non dimostra un tratto. Se il segnale è generico, ovvio, isolato, datato senza conferma, contraddittorio o poco utile tra sei mesi, ESCLUDILO. Ogni evidenza deve essere una citazione letterale e rintracciabile in un singolo messaggio USER. Per ogni insight personale devi produrre property_key stabile e specifica della categoria (es. profile.location, preference.food, skill.excel, goal.career, project.app), value atomico e letterale contenuto nell evidenza, e context solo se anch esso compare esplicitamente nell evidenza. Non inventare property_key, value o context; se value non è ricavabile letteralmente, non creare il fatto. Per knowledge lascia i campi strutturati vuoti. Massimo 4 insight per fonte. Restituisci JSON valido nella forma {\"sources\":[{\"source_index\":0,\"insights\":[{\"category\":\"profile|interest|skill|goal|project|idea|preference|decision|open_loop|knowledge\",\"statement\":\"...\",\"property_key\":\"profile.location\",\"value\":\"Roma\",\"context\":\"\",\"confidence\":\"high|medium|low\",\"evidence\":\"breve citazione fedele del singolo messaggio USER\"}]}]}. Se non emerge un segnale personale concreto, restituisci un array vuoto. Non inventare." },
          { role: "user", content: JSON.stringify(sourcePayload) },
        ],
      });
      const raw = completion.choices?.[0]?.message?.content;
      if (typeof raw !== "string") throw new Error("Risposta AI vuota.");
      const parsed = JSON.parse(raw);
      byIndex = new Map<number, any[]>(Array.isArray(parsed.sources) ? parsed.sources.map((item:any)=>[Number(item.source_index),Array.isArray(item.insights)?item.insights:[]] as [number,any[]]) : []);
    }
    let extracted = 0;
    let profileAdded = 0;
    let opportunitiesAdded = 0;
    let memoryFactsAdded = 0;
    let duplicateSourcesLinked = 0;

    for (let index = 0; index < sources.length; index++) {
      const source = sources[index];
      const rawInsights = cachedByIndex.get(index) ?? byIndex.get(index) ?? [];
      const insights = rawInsights.flatMap((item: any) => {
        if (typeof item.statement !== "string" || !item.statement.trim()) return [];
        if (typeof item.evidence !== "string") return [];
        const grounded = findGroundedUserEvidence(source.content, item.evidence);
        if (!grounded) return [];
        const groundedItem = { ...item, evidence: grounded.evidenceExcerpt, sourceMessageIndex: grounded.sourceMessageIndex };
        if (item.category === "knowledge") return [groundedItem];
        if (!["profile","interest","skill","goal","project","idea","preference","decision","open_loop"].includes(item.category)) return [];
        const quality = scoreMemoryCandidate({
          category: item.category,
          statement: item.statement,
          evidence: grounded.evidenceExcerpt,
          confidence: item.confidence,
        });
        return quality.eligible ? [groundedItem] : [];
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
        const temporalMarker = serializeTemporalCandidates(insights);
        const content = sections.join("\n") + "\n\n" + temporalMarker;
        const tag = "#chatgpt-insight #derived #source-" + source.id + (knowledgeInsights.length ? " #chatgpt-knowledge" : "");
        let derivedNote = existingDerivedNotes[index] ? { id: existingDerivedNotes[index]!.id } : null;

        // Persist structured candidates before graph/memory indexing. Retries reuse this payload and do not spend AI quota again.
        if (!derivedNote) {
          const note = await db.note.create({ data: { title: "[Analisi AI] " + source.title.replace("[ChatGPT] ", "").slice(0, 140), content, tags: tag } });
          derivedNote = { id: note.id };
          try {
            const embedding = await getEmbedding(content);
            const vectorString = "[" + embedding.join(",") + "]";
            await db.$executeRawUnsafe('UPDATE "Note" SET embedding = $1::vector WHERE id = $2', vectorString, note.id);
          } catch { console.warn("Derived archive insight saved without embedding."); }
        } else {
          await db.note.update({ where:{id:derivedNote.id}, data:{content,tags:appendUniqueTags(existingDerivedNotes[index]!.tags,tag)} });
        }
        extracted += insights.length;

        // Only personal-profile insights enter the graph. Study knowledge remains a tagged note.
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

          // Temporal facts remain PROPOSED until the user confirms them. Their exact USER excerpt and message position are retained.
          const propertyPrefixes: Record<string, string> = {
            profile: "profile.", interest: "interest.", skill: "skill.", goal: "goal.",
            project: "project.", preference: "preference.", decision: "decision.", open_loop: "open_loop.",
          };
          const expectedPrefix = propertyPrefixes[item.category];
          const candidatePropertyKey = typeof item.property_key === "string" ? item.property_key.trim().toLowerCase() : "";
          const propertyKey = expectedPrefix && candidatePropertyKey.startsWith(expectedPrefix)
            && /^[a-z0-9._-]{2,160}$/.test(candidatePropertyKey) ? candidatePropertyKey : null;
          const factValue = typeof item.value === "string" ? item.value.trim().slice(0, 2000) : "";
          const valueIsGrounded = Boolean(factValue) && normalizeMemoryText(evidence).includes(normalizeMemoryText(factValue));
          if (propertyKey && factValue && valueIsGrounded) {
            const contextCandidate = typeof item.context === "string" ? item.context.trim() : "";
            const contextKey = contextCandidate && normalizeMemoryText(evidence).includes(normalizeMemoryText(contextCandidate))
              ? contextCandidate.slice(0, 160)
              : null;
            const confidenceScore = item.confidence === "high" ? 0.85 : item.confidence === "medium" ? 0.65 : 0.4;
            const ingested = await ingestImportedMemoryFact({
              propertyKey,
              value: factValue,
              sourceId: source.id,
              contextKey,
              confidence: confidenceScore,
              evidenceExcerpt: evidence,
              sourceMessageIndex: Number.isInteger(item.sourceMessageIndex) ? item.sourceMessageIndex : 0,
              graphNodeId: node.id,
            });
            if (ingested.created) memoryFactsAdded++;
            else if (!ingested.duplicateSource) duplicateSourcesLinked++;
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
      await db.note.update({
        where: { id: source.id },
        data: { tags: appendUniqueTags(source.tags, "#chatgpt-analyzed", !userTranscripts[index].trim() ? "#chatgpt-no-user-text" : "") },
      });
    }
    const pending = await db.note.count({ where: pendingWhere });
    return NextResponse.json({
      processed: sources.length, extracted, profileAdded, memoryFactsAdded, duplicateSourcesLinked, opportunitiesAdded,
      skippedNoUserText: userTranscripts.filter(text => !text.trim()).length,
      pending, done: pending === 0,
    });
  } catch (error) {
    console.error("ChatGPT archive analysis failed:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message.slice(0, 400) : "Analisi non riuscita. Le fonti originali restano intatte." }, { status: 500 });
  }
}
