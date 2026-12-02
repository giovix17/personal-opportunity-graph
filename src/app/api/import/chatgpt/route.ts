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

function splitText(value: string, limit = 12000) {
  const chunks: string[] = [];
  for (let start = 0; start < value.length; start += limit) {
    chunks.push(value.slice(start, start + limit));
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
      for (let index = 0; index < chunks.length; index++) {
        const marker = `chatgpt_${archiveId}_part_${index + 1}`;
        const titleBase = (raw.title || "Conversazione senza titolo").slice(0, 130);
        const title = `[ChatGPT] ${titleBase}${chunks.length > 1 ? ` · ${index + 1}/${chunks.length}` : ""}`;
        const content = [
          `Fonte: esportazione ChatGPT`,
          `ID conversazione: ${raw.id}`,
          `Data creazione: ${raw.createTime ? new Date(raw.createTime * 1000).toISOString() : "non disponibile"}`,
          `Data aggiornamento: ${raw.updateTime ? new Date(raw.updateTime * 1000).toISOString() : "non disponibile"}`,
          `Messaggi nella conversazione: ${raw.messageCount || 0}`,
          `Parte: ${index + 1}/${chunks.length}`,
          "",
          chunks[index],
        ].join("\n");
        const existing = await db.note.findFirst({ where: { tags: { contains: marker } }, select: { id: true } });
        if (existing) {
          await db.note.update({ where: { id: existing.id }, data: { title, content, tags: `#chatgpt-archive #conversation ${marker}` } });
          updated++;
        } else {
          await db.note.create({ data: { title, content, tags: `#chatgpt-archive #conversation ${marker}` } });
          created++;
        }
      }
    }

    return NextResponse.json({ ok: true, received: body.conversations.length, created, updated, skipped });
  } catch (error) {
    console.error("ChatGPT archive import failed:", error);
    return NextResponse.json({ error: "Importazione non riuscita. Il lotto può essere inviato di nuovo senza creare duplicati." }, { status: 500 });
  }
}
