import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { verifyAuthToken } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

type ArchiveManifestItem = { id: string; chunkHashes: string[] };

function safeTag(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 48);
}

function sha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

async function hasValidSession(request: Request, secret: string) {
  const cookie = (request.headers.get("cookie") || "")
    .split(";")
    .map(value => value.trim())
    .find(value => value.startsWith("pog_auth="));
  return verifyAuthToken(cookie ? cookie.slice("pog_auth=".length) : undefined, secret);
}

export async function POST(request: Request) {
  const secret = process.env.APP_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Autenticazione non configurata." }, { status: 503 });
  }
  if (!(await hasValidSession(request, secret))) {
    return NextResponse.json({ error: "Sessione non valida." }, { status: 401 });
  }

  try {
    const body = await request.json();
    if (!Array.isArray(body.conversations) || body.conversations.length < 1 || body.conversations.length > 1500) {
      return NextResponse.json({ error: "Manifest non valido: numero di conversazioni fuori limite." }, { status: 400 });
    }

    const manifest = body.conversations as ArchiveManifestItem[];
    const seenIds = new Set<string>();
    let expectedChunks = 0;
    for (const item of manifest) {
      if (!item || typeof item.id !== "string" || !item.id.trim() || !Array.isArray(item.chunkHashes) || item.chunkHashes.length < 1) {
        return NextResponse.json({ error: "Il manifest contiene una conversazione non valida." }, { status: 400 });
      }
      const id = safeTag(item.id);
      if (!id || seenIds.has(id)) return NextResponse.json({ error: "Il manifest contiene identificativi mancanti o duplicati." }, { status: 400 });
      seenIds.add(id);
      if (item.chunkHashes.some(hash => typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash))) {
        return NextResponse.json({ error: "Il manifest contiene un checksum non valido." }, { status: 400 });
      }
      expectedChunks += item.chunkHashes.length;
      if (expectedChunks > 10000) return NextResponse.json({ error: "Manifest troppo grande: suddividi l'archivio." }, { status: 413 });
    }

    const existing = await db.note.findMany({
      where: { AND: [
        { tags: { contains: "#chatgpt-archive" } },
        { title: { not: { contains: "Indice allegati" } } },
        { title: { not: { contains: "Riepiloghi memoria" } } },
        { title: { not: { contains: "Manifest archivio" } } },
      ] },
      select: { tags: true, content: true },
    });
    const byMarker = new Map<string, string>();
    const markerPattern = /(?:^|\\s)(chatgpt_[a-z0-9_-]+_part_\\d+)(?=\\s|$)/g;
    for (const note of existing) {
      for (const match of note.tags.matchAll(markerPattern)) {
        if (!byMarker.has(match[1])) byMarker.set(match[1], note.content);
      }
    }

    const expectedMarkers = new Set<string>();
    const incompleteIds: string[] = [];
    let presentChunks = 0;
    let missingChunks = 0;
    let mismatchedChunks = 0;

    for (const item of manifest) {
      const archiveId = safeTag(item.id);
      let conversationIncomplete = false;
      for (let index = 0; index < item.chunkHashes.length; index++) {
        const marker = `chatgpt_${archiveId}_part_${index + 1}`;
        expectedMarkers.add(marker);
        const stored = byMarker.get(marker);
        if (!stored) {
          missingChunks++;
          conversationIncomplete = true;
          continue;
        }
        const partHeader = `Parte: ${index + 1}/${item.chunkHashes.length}`;
        const headerIndex = stored.indexOf(partHeader);
        const separatorIndex = headerIndex >= 0 ? stored.indexOf("\\n\\n", headerIndex) : -1;
        const storedChunk = separatorIndex >= 0 ? stored.slice(separatorIndex + 2) : null;
        if (storedChunk === null || sha256(storedChunk) !== item.chunkHashes[index]) {
          mismatchedChunks++;
          conversationIncomplete = true;
        } else {
          presentChunks++;
        }
      }
      if (conversationIncomplete) incompleteIds.push(item.id);
    }

    const extraChunks = [...byMarker.keys()].filter(marker => !expectedMarkers.has(marker)).length;
    return NextResponse.json({
      expectedConversations: manifest.length,
      completeConversations: manifest.length - incompleteIds.length,
      incompleteConversations: incompleteIds.length,
      expectedChunks,
      presentChunks,
      missingChunks,
      mismatchedChunks,
      extraChunks,
      incompleteIds,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("ChatGPT archive completeness audit failed:", error);
    return NextResponse.json({ error: "Non è stato possibile verificare la completezza dell'archivio." }, { status: 500 });
  }
}
