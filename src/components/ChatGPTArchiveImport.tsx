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

export function ChatGPTArchiveImport() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, created: 0, updated: 0 });
  const [status, setStatus] = useState("");
  const [finished, setFinished] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [indexStats, setIndexStats] = useState({ total: 0, indexed: 0, pending: 0 });
  const [analysisStats, setAnalysisStats] = useState({ total: 0, pending: 0, extracted: 0 });
  const [automatic, setAutomatic] = useState(false);
  const automaticStarted = useRef(false);
  const stopAutomatic = useRef(false);

  const refreshIndexStats = async () => {
    try {
      const response = await fetch("/api/import/chatgpt/index", { cache: "no-store" });
      if (response.ok) setIndexStats(await response.json());
    } catch { /* keep the last known progress */ }
  };

  const refreshAnalysisStats = async () => {
    try { const response = await fetch("/api/import/chatgpt/analyze", { cache: "no-store" }); if (response.ok) setAnalysisStats(await response.json()); } catch { /* retain last state */ }
  };

  useEffect(() => {
    void (async () => {
      await Promise.all([refreshIndexStats(), refreshAnalysisStats()]);
      if (automaticStarted.current) return;
      automaticStarted.current = true;
      void runAutomaticProcessing();
    })();
  }, []);

  const runAutomaticProcessing = async () => {
    if (automatic) return;
    stopAutomatic.current = false;
    setAutomatic(true);
    setStatus("Estrazione delle informazioni personali in corso…");
    try {
      // Profile extraction is independent from vector indexing. A Gemini embedding
      // quota failure must never prevent the archive from being analyzed by chat models.
      let analysisDone = false;
      for (let round = 0; round < 40 && !stopAutomatic.current; round++) {
        let processedThisRound = 0;
        for (let i = 0; i < 10 && !stopAutomatic.current; i++) {
          const response = await fetch("/api/import/chatgpt/analyze", { method: "POST" });
          const result = await response.json();
          if (!response.ok) {
            const message = result.error || "Estrazione automatica non riuscita.";
            if (response.status === 429 || /free-models-per-day|quota gratuita|rate limit/i.test(message)) {
              throw new Error("Quota gratuita AI esaurita. Ho fermato l'estrazione per evitare altri tentativi inutili. Le fonti originali e i risultati già salvati sono al sicuro; riprendi quando sarà disponibile un provider.");
            }
            throw new Error(message);
          }
          processedThisRound += result.processed || 0;
          setStatus("Estrazione in corso: " + (result.pending ?? "…") + " parti ancora da analizzare · " + (result.profileAdded || 0) + " nuovi elementi nell'ultimo lotto.");
          if (result.done || !result.processed) {
            analysisDone = Boolean(result.done);
            break;
          }
        }
        await refreshAnalysisStats();
        if (analysisDone || processedThisRound === 0) break;
      }

      // Embeddings improve semantic ranking, but remain an optional enhancement.
      // Try them after extraction so a provider outage cannot starve the profile.
      let indexingNotice = "";
      if (!stopAutomatic.current) {
        for (let i = 0; i < 5 && !stopAutomatic.current; i++) {
          const response = await fetch("/api/import/chatgpt/index", { method: "POST" });
          const result = await response.json();
          if (!response.ok) {
            indexingNotice = result.error || "Indicizzazione semantica temporaneamente non disponibile.";
            break;
          }
          if (result.done || !result.processed || ((result.indexed || 0) === 0 && (result.pending || 0) > 0)) break;
        }
      }

      await Promise.all([refreshAnalysisStats(), refreshIndexStats()]);
      if (stopAutomatic.current) {
        setStatus("Elaborazione sospesa. Le fonti e i risultati già salvati sono conservati.");
      } else if (indexingNotice) {
        setStatus("Estrazione del profilo completata o aggiornata. L'indice semantico resta in sospeso: " + indexingNotice + " Le conversazioni restano comunque recuperabili tramite ricerca testuale.");
      } else {
        setStatus("Elaborazione completata. Estrazione personale e indicizzazione aggiornate.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Errore durante l'elaborazione automatica.";
      setStatus(message + " Il lavoro già salvato è conservato e potrà riprendere.");
      toast.error(message);
    } finally {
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
      toast.error("Seleziona il file ZIP originale dell'esportazione ChatGPT.");
      return;
    }
    setBusy(true);
    setFinished(false);
    setStatus("Lettura dell'indice dell'archivio…");
    setProgress({ done: 0, total: 0, created: 0, updated: 0 });
    try {
      const tailStart = Math.max(0, file.size - 65557);
      const tail = new Uint8Array(await file.slice(tailStart).arrayBuffer());
      const entries = findZipEntries(tail, tailStart);
      const byName = new Map(entries.map(entry => [entry.name, entry]));
      const conversationFiles = [...byName.keys()].filter(name => /^conversations-\d+\.json$/i.test(name)).sort();
      if (!conversationFiles.length) throw new Error("Non trovo i file conversations-000.json nell'archivio.");
      const assetEntry = byName.get("conversation_asset_file_names.json");
      const summaryEntry = byName.get("conversation_summaries.json");
      const manifestEntry = byName.get("export_manifest.json");
      let assetNames: Record<string, string> = {};
      if (assetEntry) assetNames = JSON.parse(new TextDecoder().decode(await extractZipEntry(file, assetEntry)));
      const summaryText = summaryEntry ? new TextDecoder().decode(await extractZipEntry(file, summaryEntry)) : "";
      const manifestText = manifestEntry ? new TextDecoder().decode(await extractZipEntry(file, manifestEntry)) : "";
      const conversations: any[] = [];
      for (const name of conversationFiles) {
        setStatus(`Lettura ${name}…`);
        const entry = byName.get(name)!;
        const parsed = JSON.parse(new TextDecoder().decode(await extractZipEntry(file, entry)));
        if (Array.isArray(parsed)) conversations.push(...parsed);
      }
      setProgress({ done: 0, total: conversations.length, created: 0, updated: 0 });
      let created = 0;
      let updated = 0;
      const batchSize = 2;
      for (let start = 0; start < conversations.length; start += batchSize) {
        const batch = conversations.slice(start, start + batchSize).map((conversation: any) => {
          const nodes = Object.values(conversation.mapping || {}) as any[];
          const messages = nodes
            .filter(node => node?.message)
            .map(node => node.message)
            .sort((a, b) => (a.create_time || 0) - (b.create_time || 0));
          const lines = messages.map(message => {
            const role = message.author?.role || message.author?.name || "unknown";
            const text = getText(message.content?.parts ?? message.content);
            const metadata = message.metadata || {};
            const attachmentRefs = JSON.stringify(message).match(/file-[A-Za-z0-9_-]+\.dat/g) || [];
            const attachmentNames = [...new Set(attachmentRefs)].map(id => assetNames[id] ? `${id} → ${assetNames[id]}` : id);
            const attachments = attachmentNames.length ? `\n[Allegati: ${attachmentNames.join(", ")}]` : "";
            return text.trim() ? `[${role.toUpperCase()}] ${text.trim()}${attachments}` : attachmentNames.length ? `[${role.toUpperCase()}] [Messaggio con allegato: ${attachmentNames.join(", ")}]` : "";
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
        const response = await fetch("/api/import/chatgpt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversations: batch }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Errore durante il salvataggio del lotto.");
        created += result.created || 0;
        updated += result.updated || 0;
        const done = Math.min(start + batch.length, conversations.length);
        setProgress({ done, total: conversations.length, created, updated });
        setStatus(`Importate ${done} di ${conversations.length} conversazioni…`);
      }
      const auxiliaryRecords = [
        { id: "archive-conversation-summaries", title: "Riepiloghi memoria esportazione ChatGPT", transcript: summaryText },
        { id: "archive-asset-index", title: "Indice allegati esportazione ChatGPT", transcript: JSON.stringify(assetNames, null, 2) },
        { id: "archive-export-manifest", title: "Manifest archivio esportazione ChatGPT", transcript: manifestText },
      ].filter(record => record.transcript);
      if (auxiliaryRecords.length) {
        const response = await fetch("/api/import/chatgpt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversations: auxiliaryRecords.map(record => ({ ...record, messageCount: 0 })) }),
        });
        if (!response.ok) throw new Error("Conversazioni importate, ma non è stato possibile salvare gli indici ausiliari.");
      }
      setStatus("Importazione completata. Le conversazioni sono ora consultabili nella sezione Conoscenza.");
      setFinished(true);
      toast.success("Archivio ChatGPT importato. Avvio elaborazione automatica.");
      void runAutomaticProcessing();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Importazione non riuscita.";
      setStatus(message);
      toast.error(message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const percent = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <section className="p-6 rounded-xl border shadow-sm" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <h2 className="font-bold text-lg mb-2 flex items-center gap-2"><Archive size={20} className="text-indigo-500" /> Importa archivio ChatGPT</h2>
      <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>
        Importa le conversazioni direttamente dal file ZIP. L'archivio viene letto nel browser: i file binari originali non vengono caricati in blocco sul server. Le conversazioni vengono salvate in lotti ripetibili, senza duplicarle se ripeti l'importazione.
      </p>
      <div className="flex items-start gap-2 text-xs mb-4" style={{ color: "var(--text-muted)" }}>
        <ShieldCheck size={16} className="shrink-0 mt-0.5 text-emerald-500" />
        Le conversazioni vengono conservate come fonti consultabili. L'estrazione di profilo, conoscenze e opportunità sarà una fase separata, così da non confondere i messaggi originali con le informazioni elaborate dall'AI.
      </div>
      <input ref={inputRef} type="file" accept=".zip,application/zip" className="hidden" onChange={event => importArchive(event.target.files?.[0])} />
      <div className="mt-5 pt-4 border-t" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between gap-3 mb-2">
          <div>
            <p className="text-sm font-semibold">Memoria consultabile dall'assistente</p>
            <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Migliora il recupero semantico delle conversazioni. Non è un prerequisito per estrarre il profilo: se il servizio embedding è indisponibile, l'analisi continua e l'assistente usa anche la ricerca testuale.</p>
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
        {busy ? "Importazione in corso…" : "Seleziona archivio ZIP"}
      </button>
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
        {progress.total > 0 && <p className="text-xs mt-2" style={{ color: "var(--text-muted)" }}>{progress.done.toLocaleString("it-IT")} / {progress.total.toLocaleString("it-IT")} conversazioni · {progress.created.toLocaleString("it-IT")} nuove parti · {progress.updated.toLocaleString("it-IT")} aggiornate</p>}
      </div>}
      {finished && <p className="text-sm mt-3 flex items-center gap-2 text-emerald-600"><CheckCircle2 size={16} /> Importazione completata.</p>}
      {!busy && status && !finished && <p className="text-sm mt-3 flex items-center gap-2 text-red-500"><XCircle size={16} /> Puoi riprovare: i lotti già salvati non verranno duplicati.</p>}
    </section>
  );
}
