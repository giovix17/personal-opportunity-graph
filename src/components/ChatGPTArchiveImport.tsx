"use client";

import { useEffect, useRef, useState } from "react";
import { Archive, CheckCircle2, FileUp, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";

type ZipEntry = { name: string; compressedSize: number; method: number; localOffset: number };

function findZipEntries(bytes: Uint8Array, baseOffset = 0): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const min = Math.max(0, bytes.length - 65557);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= min; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Il file non sembra essere un archivio ZIP valido.");
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true) - baseOffset;
  const decoder = new TextDecoder();
  const entries: ZipEntry[] = [];
  for (let i = 0; i < count; i++) {
    if (view.getUint32(offset, true) !== 0x02014b50) throw new Error("Indice ZIP non valido.");
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = decoder.decode(bytes.slice(offset + 46, offset + 46 + nameLength));
    entries.push({ name, compressedSize, method, localOffset });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

async function extractZipEntry(file: File, entry: ZipEntry): Promise<Uint8Array> {
  const header = new DataView(await file.slice(entry.localOffset, entry.localOffset + 30).arrayBuffer());
  if (header.getUint32(0, true) !== 0x04034b50) throw new Error("File ZIP non valido.");
  const nameLength = header.getUint16(26, true);
  const extraLength = header.getUint16(28, true);
  const start = entry.localOffset + 30 + nameLength + extraLength;
  const compressed = new Uint8Array(await file.slice(start, start + entry.compressedSize).arrayBuffer());
  if (entry.method === 0) return compressed;
  if (entry.method !== 8 || typeof DecompressionStream === "undefined") {
    throw new Error("Questo browser non supporta la decompressione necessaria per l'archivio.");
  }
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw" as CompressionFormat));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function getText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === null || value === undefined || typeof value === "number" || typeof value === "boolean") return "";
  if (Array.isArray(value)) return value.map(getText).filter(Boolean).join("\n");
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.text === "string") return obj.text;
    if (Array.isArray(obj.parts)) return getText(obj.parts);
    if (typeof obj.caption === "string") return obj.caption;
    if (typeof obj.transcript === "string") return obj.transcript;
  }
  return "";
}

function normalizeDatabaseText(value: string) {
  const wellFormed = value.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "\uFFFD");
  return wellFormed.replace(/\u0000/g, "").replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

function splitText(value: string, limit = 12000) {
  const safe = normalizeDatabaseText(value);
  const chunks: string[] = [];
  for (let start = 0; start < safe.length;) {
    let end = Math.min(start + limit, safe.length);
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

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}


type DatabaseDiagnostic = {
  checkedAt: string;
  deploymentContext: string;
  target: { host: string; database: string; fingerprint: string } | null;
  counts: Record<string, number>;
  archive: Record<string, number> | null;
  graph: Record<string, number> | null;
  migrationTracking: boolean;
  extensions: string[];
  tables: { present: string[]; missing: string[]; missingTemporal: string[] };
  safety: { schemaMigrationRequired: boolean; temporalMemoryAvailable: boolean; note: string };
};

type PendingArchiveRecovery = {
  importQueue: any[];
  auxiliaryRecords: Array<{ id: string; title: string; transcript: string }>;
  alreadyComplete: number;
  total: number;
};

type ArchiveAuditSummary = {
  expectedConversations: number;
  completeConversations: number;
  incompleteConversations: number;
  expectedChunks: number;
  presentChunks: number;
  missingChunks: number;
  mismatchedChunks: number;
  extraChunks: number;
};

export function ChatGPTArchiveImport() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, created: 0, updated: 0 });
  const [status, setStatus] = useState("");
  const [finished, setFinished] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [indexStats, setIndexStats] = useState({ total: 0, indexed: 0, pending: 0 });
  const [analysisStats, setAnalysisStats] = useState({ total: 0, pending: 0, extracted: 0 });
  const [auditSummary, setAuditSummary] = useState<ArchiveAuditSummary | null>(null);
  const [databaseDiagnostic, setDatabaseDiagnostic] = useState<DatabaseDiagnostic | null>(null);
  const [diagnosticLoading, setDiagnosticLoading] = useState(false);
  const [diagnosticError, setDiagnosticError] = useState("");
  const [auditReady, setAuditReady] = useState(false);
  const [pendingRecoveryCount, setPendingRecoveryCount] = useState(0);
  const pendingRecoveryRef = useRef<PendingArchiveRecovery | null>(null);
  const [automatic, setAutomatic] = useState(false);
  const automaticRunning = useRef(false);
  const stopAutomatic = useRef(false);

  const refreshIndexStats = async () => {
    try {
      const response = await fetch("/api/import/chatgpt/index", { cache: "no-store" });
      if (response.ok) setIndexStats(await response.json());
    } catch { /* keep the last known progress */ }
  };

  const refreshDatabaseDiagnostic = async () => {
    setDiagnosticLoading(true);
    setDiagnosticError("");
    try {
      const response = await fetch("/api/diagnostics/database", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Diagnostica non disponibile.");
      setDatabaseDiagnostic(result);
    } catch (error) {
      setDiagnosticError(error instanceof Error ? error.message : "Errore durante la diagnostica.");
    } finally {
      setDiagnosticLoading(false);
    }
  };

  const refreshAnalysisStats = async () => {
    try { const response = await fetch("/api/import/chatgpt/analyze", { cache: "no-store" }); if (response.ok) setAnalysisStats(await response.json()); } catch { /* retain last state */ }
  };

  useEffect(() => {
    void Promise.all([refreshIndexStats(), refreshAnalysisStats(), refreshDatabaseDiagnostic()]);
  }, []);

  const runAutomaticProcessing = async () => {
    if (automaticRunning.current) return;
    automaticRunning.current = true;
    stopAutomatic.current = false;
    setAutomatic(true);
    setStatus("Estrazione delle informazioni personali in corso…");
    let indexingPaused = false;
    let indexingMessage = "";
    let latestPending = analysisStats.pending;
    try {
      for (let round = 0; round < 40 && !stopAutomatic.current; round++) {
        let processedThisRound = 0;
        for (let i = 0; i < 10 && !stopAutomatic.current; i++) {
          const response = await fetch("/api/import/chatgpt/analyze", { method: "POST" });
          const result = await response.json();
          if (!response.ok) {
            const message = result.error || "Estrazione automatica non riuscita.";
            if (response.status === 429 || /free-models-per-day|quota gratuita|rate limit/i.test(message)) {
              throw new Error("Quota gratuita AI esaurita. Ho fermato l’elaborazione per evitare altri tentativi inutili. Le informazioni già salvate sono al sicuro; riprendi quando sarà disponibile un altro provider o si rinnoverà la quota.");
            }
            throw new Error(message);
          }
          processedThisRound += result.processed || 0;
          if (Number.isFinite(result.pending)) latestPending = result.pending;
          setStatus("Estrazione in corso: " + latestPending.toLocaleString("it-IT") + " parti ancora da analizzare · " + (result.profileAdded || 0) + " nuovi elementi nell’ultimo lotto.");
          if (result.done || !result.processed) break;
        }
        await refreshAnalysisStats();

        // Embeddings are optional retrieval infrastructure: their provider must never block source analysis.
        if (!indexingPaused && !stopAutomatic.current) {
          for (let i = 0; i < 5; i++) {
            const indexResponse = await fetch("/api/import/chatgpt/index", { method: "POST" });
            const indexResult = await indexResponse.json();
            if (!indexResponse.ok) {
              indexingPaused = true;
              indexingMessage = indexResult.error || "Provider embedding non disponibile; indicizzazione sospesa.";
              break;
            }
            if (indexResult.done) break;
            if (!indexResult.processed || ((indexResult.indexed || 0) === 0 && (indexResult.pending || 0) > 0)) {
              indexingPaused = true;
              indexingMessage = "Indicizzazione senza avanzamento; riproverà più tardi.";
              break;
            }
          }
          await refreshIndexStats();
        }
        if (processedThisRound === 0) break;
      }
      if (stopAutomatic.current) setStatus("Estrazione sospesa. Puoi riprenderla con il pulsante Avvia / riprendi.");
      else if (indexingPaused) setStatus("Estrazione eseguita; " + latestPending.toLocaleString("it-IT") + " parti restano da analizzare. " + indexingMessage + " Le due attività sono indipendenti.");
      else setStatus("Lotto terminato. Se restano parti, premi Avvia / riprendi per continuare.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Errore durante l’elaborazione automatica.";
      setStatus(message + " Il lavoro già salvato è conservato e potrà riprendere.");
      toast.error(message);
    } finally {
      automaticRunning.current = false;
      setAutomatic(false);
      await refreshIndexStats();
      await refreshAnalysisStats();
    }
  };

  const indexNextBatch = async () => {
    setIndexing(true);
    try {
      let remaining = 5;
      let totalIndexed = 0;
      while (remaining-- > 0) {
        const response = await fetch("/api/import/chatgpt/index", { method: "POST" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Indicizzazione non riuscita.");
        totalIndexed += result.indexed || 0;
        setIndexStats(current => ({ total: current.total || (result.indexed || 0) + (result.pending || 0), indexed: (current.indexed || 0) + (result.indexed || 0), pending: result.pending ?? current.pending }));
        if (result.done) break;
        if (!result.processed || ((result.indexed || 0) === 0 && (result.pending || 0) > 0)) throw new Error(result.error || "Indicizzazione senza avanzamento: i dati sono conservati, riprova più tardi.");
      }
      await refreshIndexStats();
      toast.success(totalIndexed ? `Indicizzate ${totalIndexed} conversazioni/parti.` : "L'indice semantico è già aggiornato.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante l'indicizzazione.");
    } finally { setIndexing(false); }
  };

  const importArchive = async (file?: File) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".zip")) {
      toast.error("Seleziona il file ZIP originale dell’esportazione ChatGPT.");
      return;
    }
    setBusy(true);
    setFinished(false);
    setAuditReady(false);
    setPendingRecoveryCount(0);
    pendingRecoveryRef.current = null;
    setAuditSummary(null);
    setStatus("Lettura dell’indice dell’archivio…");
    setProgress({ done: 0, total: 0, created: 0, updated: 0 });
    try {
      const tailStart = Math.max(0, file.size - 65557);
      const tail = new Uint8Array(await file.slice(tailStart).arrayBuffer());
      const entries = findZipEntries(tail, tailStart);
      const byName = new Map(entries.map(entry => [entry.name, entry]));
      const conversationFiles = [...byName.keys()].filter(name => /^conversations-\d+\.json$/i.test(name)).sort();
      if (!conversationFiles.length) throw new Error("Non trovo i file conversations-000.json nell’archivio.");
      const assetEntry = byName.get("conversation_asset_file_names.json");
      const summaryEntry = byName.get("conversation_summaries.json");
      const manifestEntry = byName.get("export_manifest.json");
      let assetNames: Record<string, string> = {};
      if (assetEntry) assetNames = JSON.parse(new TextDecoder().decode(await extractZipEntry(file, assetEntry)));
      const summaryText = summaryEntry ? new TextDecoder().decode(await extractZipEntry(file, summaryEntry)) : "";
      const manifestText = manifestEntry ? new TextDecoder().decode(await extractZipEntry(file, manifestEntry)) : "";
      const conversations: any[] = [];
      for (const name of conversationFiles) {
        setStatus("Lettura " + name + "…");
        const entry = byName.get(name)!;
        const parsed = JSON.parse(new TextDecoder().decode(await extractZipEntry(file, entry)));
        if (Array.isArray(parsed)) conversations.push(...parsed);
      }

      const prepared = conversations.map((conversation: any) => {
        const nodes = Object.values(conversation.mapping || {}) as any[];
        const messages = nodes.filter(node => node?.message).map(node => node.message).sort((a, b) => (a.create_time || 0) - (b.create_time || 0));
        const lines = messages.map(message => {
          const role = message.author?.role || message.author?.name || "unknown";
          const messageText = getText(message.content?.parts ?? message.content);
          const attachmentRefs = JSON.stringify(message).match(/file-[A-Za-z0-9_-]+\.dat/g) || [];
          const attachmentNames = [...new Set(attachmentRefs)].map(id => assetNames[id] ? id + " → " + assetNames[id] : id);
          const attachments = attachmentNames.length ? "\n[Allegati: " + attachmentNames.join(", ") + "]" : "";
          return messageText.trim() ? "[" + role.toUpperCase() + "] " + messageText.trim() + attachments : attachmentNames.length ? "[" + role.toUpperCase() + "] [Messaggio con allegato: " + attachmentNames.join(", ") + "]" : "";
        }).filter(Boolean);
        return {
          id: String(conversation.conversation_id || conversation.id || ""),
          title: String(conversation.title || "Conversazione senza titolo"),
          createTime: conversation.create_time || null,
          updateTime: conversation.update_time || null,
          messageCount: messages.length,
          transcript: lines.join("\n\n"),
          metadata: { isArchived: !!conversation.is_archived, defaultModel: conversation.default_model_slug || null },
        };
      }).filter(item => item.id);
      if (!prepared.length) throw new Error("L’archivio non contiene conversazioni importabili.");

      setStatus("Verifica della completezza rispetto al database…");
      const auditManifest = await Promise.all(prepared.map(async item => ({
        id: item.id,
        chunkHashes: await Promise.all(splitText(item.transcript).map(sha256)),
      })));
      const auditResponse = await fetch("/api/import/chatgpt/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversations: auditManifest }),
      });
      const audit = await auditResponse.json();
      if (!auditResponse.ok) throw new Error(audit.error || "Verifica di completezza non riuscita.");
      setAuditSummary({
        expectedConversations: audit.expectedConversations,
        completeConversations: audit.completeConversations,
        incompleteConversations: audit.incompleteConversations,
        expectedChunks: audit.expectedChunks,
        presentChunks: audit.presentChunks,
        missingChunks: audit.missingChunks,
        mismatchedChunks: audit.mismatchedChunks,
        extraChunks: audit.extraChunks,
      });

      const incompleteIds = new Set<string>(audit.incompleteIds || []);
      const importQueue = prepared.filter(item => incompleteIds.has(item.id));
      const auxiliaryRecords = [
        { id: "archive-conversation-summaries", title: "Riepiloghi memoria esportazione ChatGPT", transcript: summaryText },
        { id: "archive-asset-index", title: "Indice allegati esportazione ChatGPT", transcript: JSON.stringify(assetNames, null, 2) },
        { id: "archive-export-manifest", title: "Manifest archivio esportazione ChatGPT", transcript: manifestText },
      ].filter(record => record.transcript);
      const alreadyComplete = prepared.length - importQueue.length;
      pendingRecoveryRef.current = { importQueue, auxiliaryRecords, alreadyComplete, total: prepared.length };
      setPendingRecoveryCount(importQueue.length);
      setAuditReady(true);
      setProgress({ done: alreadyComplete, total: prepared.length, created: 0, updated: 0 });
      if (importQueue.length) {
        setStatus("Verifica completata senza modifiche: " + alreadyComplete + " conversazioni complete, " + importQueue.length + " da recuperare. L’importazione partirà solo dopo una tua conferma.");
        toast.success("Audit completato: individuate le parti da recuperare.");
      } else {
        setStatus("Archivio già completo: tutte le " + prepared.length + " conversazioni sono verificate. Nessun dato è stato modificato.");
        setFinished(true);
        pendingRecoveryRef.current = null;
        toast.success("Archivio già completo: nessun import necessario.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Verifica archivio non riuscita.";
      setStatus(message);
      toast.error(message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const applyArchiveRecovery = async () => {
    const pending = pendingRecoveryRef.current;
    if (!pending || pending.importQueue.length === 0 || busy) return;
    setBusy(true);
    setFinished(false);
    setStatus("Recupero delle sole conversazioni mancanti o modificate…");
    let created = 0;
    let updated = 0;
    try {
      const batchSize = 2;
      for (let start = 0; start < pending.importQueue.length; start += batchSize) {
        const batch = pending.importQueue.slice(start, start + batchSize);
        const response = await fetch("/api/import/chatgpt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversations: batch }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Errore durante il salvataggio del lotto.");
        created += result.created || 0;
        updated += result.updated || 0;
        const done = pending.alreadyComplete + Math.min(start + batch.length, pending.importQueue.length);
        setProgress({ done, total: pending.total, created, updated });
        setStatus("Recupero archivio: " + done.toLocaleString("it-IT") + " di " + pending.total.toLocaleString("it-IT") + " conversazioni verificate…");
      }

      if (pending.auxiliaryRecords.length) {
        const response = await fetch("/api/import/chatgpt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversations: pending.auxiliaryRecords.map(record => ({ ...record, messageCount: 0 })) }),
        });
        if (!response.ok) throw new Error("Conversazioni recuperate, ma non è stato possibile aggiornare gli indici ausiliari.");
      }

      setStatus("Recupero completato: " + pending.importQueue.length + " conversazioni riallineate. Le fonti identiche già analizzate sono state preservate. L’estrazione AI resta separata e può essere avviata quando vuoi.");
      setFinished(true);
      setAuditReady(false);
      setPendingRecoveryCount(0);
      pendingRecoveryRef.current = null;
      toast.success("Archivio riallineato senza duplicare le fonti esistenti.");
      await Promise.all([refreshIndexStats(), refreshAnalysisStats(), refreshDatabaseDiagnostic()]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Recupero archivio non riuscito.";
      setStatus(message + " Puoi riprovare: le parti già salvate sono idempotenti.");
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const percent = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <section className="p-6 rounded-xl border shadow-sm" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <h2 className="font-bold text-lg mb-2 flex items-center gap-2"><Archive size={20} className="text-indigo-500" /> Importa archivio ChatGPT</h2>
      <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>
        Importa le conversazioni direttamente dal file ZIP. L'archivio viene letto nel browser: i file binari originali non vengono caricati in blocco sul server. Prima del salvataggio, identificativi e checksum verificano quali parti mancano o sono cambiate; le fonti identiche già analizzate non vengono riscritte.
      </p>
      <div className="flex items-start gap-2 text-xs mb-4" style={{ color: "var(--text-muted)" }}>
        <ShieldCheck size={16} className="shrink-0 mt-0.5 text-emerald-500" />
        Le conversazioni vengono conservate come fonti consultabili. L'estrazione di profilo, conoscenze e opportunità sarà una fase separata, così da non confondere i messaggi originali con le informazioni elaborate dall'AI.
      </div>
      <input ref={inputRef} type="file" accept=".zip,application/zip" className="hidden" onChange={event => importArchive(event.target.files?.[0])} />
      <div className="flex items-center justify-between gap-3 mt-4 mb-2">
        <div>
          <p className="text-sm font-semibold">Stato reale del database</p>
          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Controllo autenticato e solo in lettura di tabelle, archivio, grafo e memoria temporale.</p>
        </div>
        <button type="button" onClick={refreshDatabaseDiagnostic} disabled={diagnosticLoading} className="shrink-0 px-3 py-2 rounded-lg text-xs font-medium border disabled:opacity-50" style={{ borderColor: "var(--border)" }}>
          {diagnosticLoading ? "Verifica…" : "Verifica database"}
        </button>
      </div>
      {diagnosticError && <p role="alert" className="text-xs text-red-500 mb-3">{diagnosticError}</p>}
      {databaseDiagnostic && <div className="rounded-lg border p-3 mb-4 space-y-3 text-xs" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong>Diagnostica completata · sola lettura</strong>
          <span style={{ color: "var(--text-muted)" }}>{new Date(databaseDiagnostic.checkedAt).toLocaleString("it-IT")}</span>
        </div>
        <p style={{ color: "var(--text-muted)" }}>Ambiente: {databaseDiagnostic.deploymentContext} · Database: {databaseDiagnostic.target ? databaseDiagnostic.target.host + " / " + databaseDiagnostic.target.database + " · ID " + databaseDiagnostic.target.fingerprint : "destinazione non identificabile"}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {[
            ["Note", databaseDiagnostic.counts.Note],
            ["Nodi grafo", databaseDiagnostic.graph?.nodes],
            ["Relazioni", databaseDiagnostic.graph?.edges],
            ["Competenze", databaseDiagnostic.counts.Skill],
            ["Progetti", databaseDiagnostic.counts.Project],
            ["Attività", databaseDiagnostic.counts.Task],
            ["Opportunità", databaseDiagnostic.counts.Opportunity],
            ["Fatti temporali", databaseDiagnostic.counts.MemoryFact],
            ["Eventi", databaseDiagnostic.counts.MemoryEvent],
            ["Relazioni memoria", databaseDiagnostic.counts.MemoryRelation],
            ["Contraddizioni", databaseDiagnostic.counts.Contradiction],
            ["Decisioni", databaseDiagnostic.counts.DecisionRecord],
            ["Parti archivio", databaseDiagnostic.archive?.conversation_chunks],
            ["Da analizzare", databaseDiagnostic.archive?.pending_analysis],
            ["Analizzate", databaseDiagnostic.archive?.analyzed_chunks],
            ["Con embedding", databaseDiagnostic.archive?.embedded_chunks],
            ["Embedding mancanti", databaseDiagnostic.archive?.pending_embeddings],
          ].map(([label, value]) => <div key={String(label)} className="rounded-md p-2" style={{ background: "var(--card)" }}>
            <div style={{ color: "var(--text-muted)" }}>{label}</div>
            <div className="font-semibold tabular-nums mt-1">{typeof value === "number" ? value.toLocaleString("it-IT") : "—"}</div>
          </div>)}
        </div>
        {!databaseDiagnostic.migrationTracking && <p className="text-amber-600">Cronologia Prisma _prisma_migrations assente: nessuna migrazione automatica deve essere applicata prima di una verifica dello schema.</p>}
        {databaseDiagnostic.tables.missingTemporal.length > 0 && <p className="text-amber-600">Memoria temporale non disponibile: mancano {databaseDiagnostic.tables.missingTemporal.join(", ")}.</p>}
        {databaseDiagnostic.graph && <p style={{ color: "var(--text-muted)" }}>Grafo: {databaseDiagnostic.graph.trusted_nodes ?? 0} affidabili · {databaseDiagnostic.graph.hypotheses ?? 0} ipotesi · {databaseDiagnostic.graph.rejected_nodes ?? 0} respinti · {databaseDiagnostic.graph.approved_edges ?? 0} relazioni approvate.</p>}
        <p style={{ color: "var(--text-muted)" }}>{databaseDiagnostic.safety.note}</p>
      </div>}

      <div className="mt-5 pt-4 border-t" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between gap-3 mb-2">
          <div>
            <p className="text-sm font-semibold">Memoria consultabile dall'assistente</p>
            <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Crea l'indice semantico delle conversazioni importate. Dopo l'indicizzazione, l'assistente potrà recuperare le chat pertinenti alle tue domande.</p>
          </div>
          <button onClick={indexNextBatch} disabled={indexing || indexStats.pending === 0} className="shrink-0 px-3 py-2 rounded-lg text-xs font-medium text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>
            {indexing ? "Indicizzazione…" : "Indicizza prossimo lotto"}
          </button>
        </div>
        <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--bg)" }}>
          <div className="h-full rounded-full" style={{ width: indexStats.total ? `${Math.round(indexStats.indexed / indexStats.total * 100)}%` : "0%", background: "var(--accent)" }} />
        </div>
        <p className="text-xs mt-2" style={{ color: "var(--text-muted)" }}>{indexStats.indexed.toLocaleString("it-IT")} indicizzate · {indexStats.pending.toLocaleString("it-IT")} da indicizzare</p>
      </div>
      <button onClick={() => inputRef.current?.click()} disabled={busy} className="px-4 py-2 rounded-lg font-medium text-white flex items-center gap-2 disabled:opacity-60" style={{ background: "var(--accent)" }}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <FileUp size={16} />}
        {busy ? "Verifica / recupero in corso…" : "Verifica archivio ZIP"}
      </button>
      {auditReady && pendingRecoveryCount > 0 && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
        <div className="text-xs">
          <p className="font-semibold">{pendingRecoveryCount.toLocaleString("it-IT")} conversazioni da recuperare</p>
          <p className="mt-1" style={{ color: "var(--text-muted)" }}>La verifica non ha modificato il database. Il recupero scriverà soltanto le parti mancanti o diverse dall’archivio.</p>
        </div>
        <button type="button" onClick={applyArchiveRecovery} disabled={busy} className="px-3 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>
          {busy ? "Recupero…" : "Conferma recupero"}
        </button>
      </div>}
      {auditReady && pendingRecoveryCount === 0 && <p className="mt-3 text-xs text-emerald-600">Archivio completo: non è necessario scrivere altri dati.</p>}
      <div className="mt-5 pt-4 border-t" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between gap-3 mb-2">
          <div>
            <p className="text-sm font-semibold">Estrai conoscenze e opportunità</p>
            <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>L AI analizza i tuoi messaggi, salva le evidenze e aggiunge automaticamente interessi, competenze, obiettivi, progetti e conoscenze al grafo come ipotesi da verificare. Le idee esplicite possono diventare opportunità in bozza.</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button onClick={() => { stopAutomatic.current = true; }} disabled={!automatic} className="px-3 py-2 rounded-lg text-xs font-medium border disabled:opacity-40" style={{ borderColor: "var(--border)" }}>Pausa</button>
            <button onClick={runAutomaticProcessing} disabled={automatic || analysisStats.pending === 0} className="px-3 py-2 rounded-lg text-xs font-medium text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>
              {automatic ? "Elaborazione…" : "Avvia / riprendi"}
            </button>
          </div>
        </div>
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>{analysisStats.extracted.toLocaleString("it-IT")} informazioni estratte · {analysisStats.pending.toLocaleString("it-IT")} parti da analizzare</p>
      </div>
      {(busy || status) && <div className="mt-4">
        <div className="flex justify-between text-xs mb-2"><span>{status}</span>{progress.total > 0 && <span>{percent}%</span>}</div>
        {progress.total > 0 && <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--bg)" }}><div className="h-full rounded-full" style={{ width: `${percent}%`, background: "var(--accent)" }} /></div>}
        {progress.total > 0 && <p className="text-xs mt-2" style={{ color: "var(--text-muted)" }}>{progress.done.toLocaleString("it-IT")} / {progress.total.toLocaleString("it-IT")} {auditReady ? "conversazioni verificate" : "conversazioni importate"} · {progress.created.toLocaleString("it-IT")} nuove parti · {progress.updated.toLocaleString("it-IT")} aggiornate</p>}
      </div>}
      {auditSummary && <div className="mt-4 rounded-lg border p-3 text-xs space-y-2" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold">Verifica completezza archivio</span>
          <span className="font-semibold tabular-nums">{auditSummary.completeConversations.toLocaleString("it-IT")} / {auditSummary.expectedConversations.toLocaleString("it-IT")} conversazioni complete</span>
        </div>
        <p style={{ color: "var(--text-muted)" }}>{auditSummary.presentChunks.toLocaleString("it-IT")} / {auditSummary.expectedChunks.toLocaleString("it-IT")} parti verificate · {auditSummary.missingChunks.toLocaleString("it-IT")} mancanti · {auditSummary.mismatchedChunks.toLocaleString("it-IT")} da aggiornare</p>
        {auditSummary.extraChunks > 0 && <p style={{ color: "var(--text-muted)" }}>{auditSummary.extraChunks.toLocaleString("it-IT")} parti aggiuntive non presenti nell’esportazione corrente: conservate, non eliminate.</p>}
      </div>}
      {finished && <p className="text-sm mt-3 flex items-center gap-2 text-emerald-600"><CheckCircle2 size={16} /> {auditSummary && auditSummary.incompleteConversations === 0 ? "Archivio verificato: già completo." : "Recupero completato."}</p>}
      {!busy && status && !finished && <p className="text-sm mt-3 flex items-center gap-2 text-red-500"><XCircle size={16} /> Puoi riprovare: i lotti già salvati non verranno duplicati.</p>}
    </section>
  );
}
