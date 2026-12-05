const CATEGORY_EVIDENCE_PATTERNS: Record<string, RegExp> = {
  project: /\b(sto sviluppando|sto costruendo|sto realizzando|ho avviato|ho creato|progetto personale|progetto di lavoro|lavoro a|lavorando a)\b/i,
  decision: /\b(ho deciso|decido di|la mia decisione|scelgo|ho scelto|intendo adottare|da ora in poi)\b/i,
  open_loop: /\b(devo ancora|mi resta da|non ho ancora|in sospeso|da completare|sto cercando di risolvere|problema da risolvere)\b/i,
  preference: /\b(preferisco|mi piace|non mi piace|evito|prediligo|non sopporto|preferenza)\b/i,
};

export function appendUniqueTags(existing: string, ...tags: string[]) {
  const values = existing.split(/\s+/).filter(Boolean);
  const seen = new Set(values);
  for (const tag of tags.flatMap(value => value.split(/\s+/)).filter(Boolean)) {
    if (!seen.has(tag)) {
      values.push(tag);
      seen.add(tag);
    }
  }
  return values.join(" ");
}

export type MemoryCandidate = {
  category: string;
  statement: string;
  evidence: string;
  confidence?: string;
};

const LOW_SIGNAL_PATTERNS = [
  /^(l['’]utente )?(ha chiesto|chiede|vuole sapere|domanda|richiede|richiesto|cerca informazioni su)/i,
  /^(spiegare|definire|riassumere|tradurre|calcolare|confrontare)\b/i,
  /\b(per un esame|per l'esame|appunti universitari|definizione di|cos'è|che cos'è|quanto costa|come si configura)\b/i,
  /\b(una volta ha chiesto|in una conversazione ha chiesto|ha richiesto una spiegazione)\b/i,
];

const PERSONAL_CUES = /\b(io|mi|mio|mia|miei|mie|preferisco|preferisce|amo|adoro|mi piace|non mi piace|vorrei|voglio|sto lavorando|sto sviluppando|ho iniziato|il mio obiettivo|mi interessa|mi appassiona|tendo a|di solito|spesso|attualmente)\b/i;

export function normalizeMemoryText(value: string) {
  return value.normalize("NFKC").toLocaleLowerCase("it")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

type UserMessageEntry = { messageIndex: number; content: string };
export type GroundedUserEvidence = { sourceMessageIndex: number; sourceAuthor: "USER"; evidenceExcerpt: string };

/** Preserve each USER message boundary and its zero-based position within the source transcript. */
export function extractUserMessageEntries(transcript: string): UserMessageEntry[] {
  const marker = /(?:^|\n)\[([A-Z][A-Z0-9_.-]*)\]\s*/g;
  const matches = [...transcript.matchAll(marker)];
  const userMessages: UserMessageEntry[] = [];
  for (let index = 0; index < matches.length; index++) {
    const match = matches[index];
    if (match[1] !== "USER") continue;
    const start = (match.index ?? 0) + match[0].length;
    const end = index + 1 < matches.length ? (matches[index + 1].index ?? transcript.length) : transcript.length;
    const content = transcript.slice(start, end).trim();
    if (content) userMessages.push({ messageIndex: userMessages.length, content });
  }
  return userMessages;
}

function normalizeWithOffsets(value: string) {
  let normalized = "";
  const offsets: Array<{ start: number; end: number }> = [];
  for (let index = 0; index < value.length;) {
    const point = value.codePointAt(index);
    if (point === undefined) break;
    const character = String.fromCodePoint(point);
    const end = index + character.length;
    const expanded = character.normalize("NFKC").toLocaleLowerCase("it").replace(/[’‘]/g, "'");
    for (let unitIndex = 0; unitIndex < expanded.length; unitIndex++) {
      const unit = expanded[unitIndex];
      if (/\s/.test(unit)) {
        if (!normalized || normalized.endsWith(" ")) continue;
        normalized += " ";
        offsets.push({ start: index, end });
      } else {
        normalized += unit;
        offsets.push({ start: index, end });
      }
    }
    index = end;
  }
  if (normalized.endsWith(" ")) { normalized = normalized.slice(0, -1); offsets.pop(); }
  return { normalized, offsets };
}

/** Return a literal excerpt from one USER message; evidence can never be stitched across messages. */
export function findGroundedUserEvidence(transcript: string, evidence: string): GroundedUserEvidence | null {
  const quote = normalizeMemoryText(evidence);
  if (quote.length < 18) return null;
  for (const message of extractUserMessageEntries(transcript)) {
    const source = normalizeWithOffsets(message.content);
    const index = source.normalized.indexOf(quote);
    if (index < 0) continue;
    const first = source.offsets[index];
    const last = source.offsets[index + quote.length - 1];
    if (!first || !last) continue;
    return {
      sourceMessageIndex: message.messageIndex,
      sourceAuthor: "USER",
      evidenceExcerpt: message.content.slice(first.start, last.end),
    };
  }
  return null;
}

export function evidenceIsGrounded(sourceText: string, evidence: string) {
  const quote = normalizeMemoryText(evidence);
  const source = normalizeMemoryText(sourceText);
  return quote.length >= 18 && source.includes(quote);
}

export function scoreMemoryCandidate(candidate: MemoryCandidate) {
  if (!isPersonalMemoryCategory(candidate.category)) {
    return { score: 0, reasons: ["contenuto non appartenente alla memoria personale"], eligible: false };
  }
  const statement = candidate.statement.trim();
  const evidence = candidate.evidence.trim();
  const normalized = normalizeMemoryText(statement);
  const words = normalized.split(/\s+/).filter(Boolean);
  let score = 35;
  const reasons: string[] = [];

  if (statement.length >= 35) score += 10;
  else if (statement.length < 20) { score -= 10; reasons.push("formulazione troppo breve"); }

  if (words.length >= 5) score += 8;
  else if (words.length <= 3) score -= 6;

  if (PERSONAL_CUES.test(statement) || PERSONAL_CUES.test(evidence)) score += 18;
  else { score -= 8; reasons.push("manca un segnale personale esplicito"); }

  if (evidence.length >= 35) score += 12;
  else if (evidence.length >= 20) score += 4;
  else score -= 15;

  if (LOW_SIGNAL_PATTERNS.some(pattern => pattern.test(statement))) {
    score -= 45;
    reasons.push("sembra descrivere una richiesta occasionale o un argomento informativo");
  }

  if (/^(interessato a|interesse per|conosce|studia|ha studiato|utilizza|usa)\b/i.test(statement)) {
    score -= 15;
    reasons.push("l'esposizione a un argomento non dimostra un interesse o una competenza");
  }

  const categoryEvidence = CATEGORY_EVIDENCE_PATTERNS[candidate.category];
  const categoryEvidencePassed = !categoryEvidence || categoryEvidence.test(statement + " " + evidence);
  if (!categoryEvidencePassed) {
    score -= 24;
    reasons.push("manca un'evidenza specifica per questa categoria personale");
  }

  if (candidate.category === "skill" && !/\b(applic|realizz|svilupp|costru|gestit|lavorat|esperienz|progetto|pratic|risultat|utilizzat)\w*/i.test(statement + " " + evidence)) {
    score -= 22;
    reasons.push("non emerge una prova di applicazione pratica della competenza");
  }

  if (candidate.category === "interest" && !/\b(spesso|regolarmente|da anni|nel tempo|appassion|seguo|pratico|dedico|mi piace|amo|adoro)\w*/i.test(statement + " " + evidence)) {
    score -= 18;
    reasons.push("non emerge continuità o interesse personale esplicito");
  }

  if (candidate.category === "goal" && !/\b(obiettivo|voglio|vorrei|intendo|punto a|sto cercando|desidero|piano)\b/i.test(statement + " " + evidence)) {
    score -= 15;
    reasons.push("l'obiettivo non è espresso chiaramente");
  }

  if (candidate.confidence === "low") score -= 25;
  if (candidate.confidence === "high") score += 8;
  score = Math.max(0, Math.min(100, score));

  return {
    score,
    reasons,
    eligible: score >= 62 && statement.length >= 20 && evidence.length >= 20 && categoryEvidencePassed,
  };
}


/** Personal profile categories are distinct from educational or reference knowledge. */
export const PERSONAL_MEMORY_CATEGORIES = [
  "profile", "interest", "skill", "goal", "project", "idea", "preference", "decision", "open_loop",
] as const;

export function isPersonalMemoryCategory(category: unknown): category is typeof PERSONAL_MEMORY_CATEGORIES[number] {
  return typeof category === "string" && (PERSONAL_MEMORY_CATEGORIES as readonly string[]).includes(category);
}

export function isKnowledgeCategory(category: unknown): category is "knowledge" {
  return category === "knowledge";
}

/** Extract explicitly labelled USER messages; ambiguous fragments are excluded. */
export function extractUserMessages(transcript: string) {
  return extractUserMessageEntries(transcript).map(message => message.content).join("\n\n");
}
