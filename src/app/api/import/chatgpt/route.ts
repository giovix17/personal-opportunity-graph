import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 60;

type ImportedConversation = {
  id: string;
  title: string;
  createTime?: number | null;
  updateTime?: number | null;
  messageCount: number;
  transcript: string;
  metadata?: Record<string, unknown>;
};

function safeTag(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 48);
}

function normalizeDatabaseText(value: string) {
  // PostgreSQL text cannot store NUL and malformed UTF-16 can break driver encoding.
  const wellFormed = value.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "\uFFFD");
  return wellFormed.replace(/\u0000/g, "").replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

function splitText(value: string, limit = 12000) {
  const safe = normalizeDatabaseText(value);
  const chunks: string[] = [];
  for (let start = 0; start < safe.length;) {
    let end = Math.min(start + limit, safe.length);
    // Never split a UTF-16 surrogate pair between two stored chunks.
    if (end < safe.length && end > start) {
      const previous = safe.charCodeAt(end - 1);
      const next = safe.charCodeAt(end);
      if (previous >= 0xD800 && previous <= 0xDBFF && next >= 0xDC00 && next <= 0xDFFF) end--;
    }
    chunks.push(safe.slice(start, end));
    start = end;
  }
  return chunks.length ? chunks : [""];
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!Array.isArray(body.conversations) || body.conversations.length > 10) {
      return NextResponse.json({ error: "Invia un lotto da 1 a 10 conversazioni." }, { status: 400 });
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    let unchanged = 0;

    for (const raw of body.conversations as ImportedConversation[]) {
      if (!raw || typeof raw.id !== "string" || typeof raw.transcript !== "string") {
        skipped++;
        continue;
      }

      const archiveId = safeTag(raw.id);
      if (!archiveId) {
        skipped++;
        continue;
      }

      const chunks = splitText(raw.transcript);
      const existingNotes = await db.note.findMany({
        where: { tags: { contains: "chatgpt_" + archiveId + "_part_" } },
        select: { id: true, title: true, content: true, tags: true },
      });
      const existingByMarker = new Map<string, typeof existingNotes[number]>();
      for (const note of existingNotes) {
        const markerToken = note.tags.split(/\\s+/).find(tag => /^chatgpt_[a-z0-9_-]+_part_\\d+$/.test(tag));
        if (markerToken && markerToken.startsWith("chatgpt_" + archiveId + "_part_")) existingByMarker.set(markerToken, note);
      }
      for (let index = 0; index < chunks.length; index++) {
        const marker = `chatgpt_${archiveId}_part_${index + 1}`;
        const titleBase = normalizeDatabaseText(raw.title || "Conversazione senza titolo").slice(0, 130);
        const title = `[ChatGPT] ${titleBase}${chunks.length > 1 ? ` · ${index + 1}/${chunks.length}` : ""}`;
        const content = [
          `Fonte: esportazione ChatGPT`,
          `ID conversazione: ${normalizeDatabaseText(raw.id)}`,
          `Data creazione: ${Number.isFinite(raw.createTime) && raw.createTime ? new Date(raw.createTime * 1000).toISOString() : "non disponibile"}`,
          `Data aggiornamento: ${Number.isFinite(raw.updateTime) && raw.updateTime ? new Date(raw.updateTime * 1000).toISOString() : "non disponibile"}`,
          `Messaggi nella conversazione: ${Number.isFinite(raw.messageCount) ? raw.messageCount : 0}`,
          `Parte: ${index + 1}/${chunks.length}`,
          "",
          chunks[index],
        ].join("\n");
        const existing = existingByMarker.get(marker);
        if (existing) {
          if (existing.content === content && existing.title === title) {
            unchanged++;
            continue;
          }
          const contentChanged = existing.content !== content;
          const preservedTags = existing.tags.split(/\s+/).filter(tag =>
            tag && !(contentChanged && (tag === "#chatgpt-analyzed" || tag === "#chatgpt-no-user-text"))
          );
          for (const tag of ["#chatgpt-archive", "#conversation", marker]) {
            if (!preservedTags.includes(tag)) preservedTags.push(tag);
          }
          await db.note.update({
            where: { id: existing.id },
            data: { title, content, tags: preservedTags.join(" ") },
          });
          updated++;
          existingByMarker.set(marker, { ...existing, title, content, tags: preservedTags.join(" ") });
        } else {
          const createdNote = await db.note.create({ data: { title, content, tags: "#chatgpt-archive #conversation " + marker }, select: { id: true, title: true, content: true, tags: true } });
          existingByMarker.set(marker, createdNote);
          created++;
        }
      }
    }

    return NextResponse.json({ ok: true, received: body.conversations.length, created, updated, skipped, unchanged });
  } catch (error) {
    console.error("ChatGPT archive import failed:", error);
    const detail = error instanceof Error ? error.message.slice(0, 500) : "Errore sconosciuto";
    return NextResponse.json({ error: `Importazione non riuscita: ${detail}. Il lotto può essere inviato di nuovo senza creare duplicati.` }, { status: 500 });
  }
}
