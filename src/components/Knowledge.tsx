"use client";
import { useEffect, useRef, useState } from "react";
import { Plus, FileText, Search, Sparkles, Tag, Archive, BrainCircuit, BookOpen } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";
import { toast } from "sonner";

export function Knowledge({ focusNoteId, onClearFocus }: { focusNoteId?: string; onClearFocus?: () => void }) {
  const [notes, setNotes] = useState<any[]>([]);
  const [title, setTitle] = useState(""); const [content, setContent] = useState("");
  const [searchQuery, setSearchQuery] = useState(""); const [searchResults, setSearchResults] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [searching, setSearching] = useState(false);
  const [scope, setScope] = useState<"personal" | "archive" | "insights">("personal");
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchMode, setSearchMode] = useState<"semantic" | "keyword" | null>(null);
  const listRequestRef = useRef(0);
  const loadMoreRequestRef = useRef(0);
  const searchRequestRef = useRef(0);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;

  const load = async (nextScope = scope) => {
    const requestId = ++listRequestRef.current;
    try {
      const response = await fetch(`/api/notes?scope=${nextScope}&offset=0`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Note non disponibili.");
      if (requestId !== listRequestRef.current) return;
      setNotes(Array.isArray(data.items) ? data.items : []);
      setTotal(data.total || 0);
      setHasMore(Boolean(data.hasMore));
      setSearchResults([]);
      setHasSearched(false);
      setSearchMode(null);
    } catch (error) { if (requestId === listRequestRef.current) toast.error(error instanceof Error ? error.message : "Errore nel caricamento delle note."); }
  };
  useEffect(() => { void load(); return () => { listRequestRef.current += 1; loadMoreRequestRef.current += 1; searchRequestRef.current += 1; }; }, []);

  useEffect(() => {
    if (!focusNoteId) return;
    const requestId = ++listRequestRef.current;
    loadMoreRequestRef.current += 1;
    searchRequestRef.current += 1;
    setLoadingMore(false);
    setSearching(true);
    setHasSearched(false);
    setNotes([]);
    setSearchResults([]);
    setTotal(0);
    setHasMore(false);

    const loadFocusedNote = async () => {
      try {
        const response = await fetch(`/api/notes?id=${encodeURIComponent(focusNoteId)}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Nota non disponibile.");
        if (requestId !== listRequestRef.current) return;
        const note = Array.isArray(data.items) ? data.items[0] : null;
        if (!note || note.id !== focusNoteId) throw new Error("Nota non trovata.");
        const tags = typeof note.tags === "string" ? note.tags : "";
        const nextScope = tags.includes("#chatgpt-archive") ? "archive" : tags.includes("#chatgpt-insight") ? "insights" : "personal";
        scopeRef.current = nextScope;
        setScope(nextScope);
        setNotes([note]);
        setSearchResults([]);
        setHasSearched(false);
        setSearchMode(null);
        setTotal(1);
        setHasMore(false);
        setSearchQuery(typeof note.title === "string" ? note.title : "");
      } catch (error) {
        if (requestId === listRequestRef.current) toast.error(error instanceof Error ? error.message : "Errore nel caricamento della nota.");
      } finally {
        if (requestId === listRequestRef.current) setSearching(false);
      }
    };
    void loadFocusedNote();
    return () => {
      if (requestId === listRequestRef.current) listRequestRef.current += 1;
    };
  }, [focusNoteId]);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    const requestId = ++loadMoreRequestRef.current;
    const requestedScope = scope;
    const requestedOffset = notes.length;
    setLoadingMore(true);
    try { const response = await fetch(`/api/notes?scope=${requestedScope}&offset=${requestedOffset}`, { cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Altri contenuti non disponibili."); if (requestId !== loadMoreRequestRef.current || scopeRef.current !== requestedScope) return; setNotes(current => [...current, ...(Array.isArray(data.items) ? data.items : [])]); setHasMore(Boolean(data.hasMore)); }
    catch (error) { if (requestId === loadMoreRequestRef.current && scopeRef.current === requestedScope) toast.error(error instanceof Error ? error.message : "Errore nel caricamento."); } finally { if (requestId === loadMoreRequestRef.current) setLoadingMore(false); }
  };
  const changeScope = (next: "personal" | "archive" | "insights") => { scopeRef.current = next; loadMoreRequestRef.current += 1; searchRequestRef.current += 1; setLoadingMore(false); setSearching(false); setScope(next); setSearchQuery(""); setHasSearched(false); setSearchResults([]); void load(next); };

  const save = async () => {
    if (!title.trim() || !content.trim()) return toast.error("Titolo e contenuto obbligatori.");
    setSaving(true);
    try {
      const response = await fetch("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, content }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Salvataggio non riuscito.");
      setTitle(""); setContent("");
      scopeRef.current = "personal";
      setScope("personal");
      searchRequestRef.current += 1;
      loadMoreRequestRef.current += 1;
      setSearching(false);
      setLoadingMore(false);
      await load("personal");
      toast.success("Nota salvata. Tag ed eventuale indice semantico sono stati aggiornati.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore durante il salvataggio."); }
    finally { setSaving(false); }
  };

  const semanticSearch = async () => {
    const query = searchQuery.trim();
    if (!query) return load();
    if (query.length < 2) return toast.error("Inserisci almeno 2 caratteri per cercare.");
    const requestedScope = scope;
    const requestId = ++searchRequestRef.current;
    listRequestRef.current += 1;
    loadMoreRequestRef.current += 1;
    setLoadingMore(false);
    setSearching(true);
    try {
      const r = await fetch("/api/notes/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, scope: requestedScope }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Ricerca non riuscita.");
      if (requestId !== searchRequestRef.current || scopeRef.current !== requestedScope) return;
      setSearchResults(Array.isArray(d.results) ? d.results : []);
      setHasSearched(true);
      setSearchMode(d.mode || "keyword");
    } catch (error) { if (requestId === searchRequestRef.current && scopeRef.current === requestedScope) toast.error(error instanceof Error ? error.message : "Errore durante la ricerca."); }
    finally { if (requestId === searchRequestRef.current) setSearching(false); }
  };

  const displayNotes = hasSearched ? searchResults : notes;

  return (
    <div className="workspace-page animate-enter">
      <SectionHeader eyebrow="Memoria e ricerca" title="Note e conoscenza" description="Raccogli ciò che vuoi ricordare, ritrova informazioni per argomento e distingui le tue note dalle fonti importate." icon={<BookOpen size={20}/>}/>
      {focusNoteId && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3" style={{ background: "var(--surface-soft)", borderColor: "var(--border)" }}>
        <div className="min-w-0"><p className="text-sm font-semibold">Nota aperta dalla ricerca globale</p><p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>Stai visualizzando il contenuto selezionato. Puoi tornare all’elenco completo in qualsiasi momento.</p></div>
        <button type="button" onClick={() => { onClearFocus?.(); void load(scope); }} className="shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--border)", color: "var(--text)" }}>Torna all’elenco</button>
      </div>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="md:col-span-1 p-6 rounded-xl border flex flex-col gap-4 glass-panel" style={{ borderColor: "var(--border)" }}>
        <h3 className="font-semibold flex items-center gap-2"><Plus size={18} /> Nuova Nota</h3>
        <label htmlFor="knowledge-note-title" className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Titolo</label>
        <input id="knowledge-note-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={180} required placeholder="Dai un titolo alla nota…" className="px-3 py-2 rounded-md text-sm border outline-none" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
        <label htmlFor="knowledge-note-content" className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>Contenuto</label>
        <textarea id="knowledge-note-content" value={content} onChange={e => setContent(e.target.value)} maxLength={20000} required placeholder="Scrivi qui le informazioni da conservare…" rows={7} className="px-3 py-2 rounded-md text-sm border outline-none resize-y" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
        <div className="text-right text-[10px] tabular-nums" aria-live="polite" style={{ color: "var(--text-muted)" }}>{content.length.toLocaleString("it-IT")} / 20.000 caratteri</div>
        <button type="button" onClick={save} disabled={saving || !title.trim() || !content.trim()} className="px-4 py-2 rounded-md text-sm font-medium text-white shadow-sm disabled:opacity-50" style={{ background: "var(--accent)" }}>{saving ? "Salvataggio…" : "Salva nota"}</button>
      </div>
      
      <div className="md:col-span-2 flex flex-col gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtra categorie della conoscenza">
          <button type="button" aria-pressed={scope === "personal"} onClick={() => changeScope("personal")} className="px-3 py-2 rounded-lg text-xs font-semibold border" style={{ borderColor: scope === "personal" ? "var(--accent)" : "var(--border)", color: scope === "personal" ? "var(--accent)" : "var(--text-muted)" }}><FileText size={14} className="inline mr-1.5"/>Note personali</button>
          <button type="button" aria-pressed={scope === "archive"} onClick={() => changeScope("archive")} className="px-3 py-2 rounded-lg text-xs font-semibold border" style={{ borderColor: scope === "archive" ? "var(--accent)" : "var(--border)", color: scope === "archive" ? "var(--accent)" : "var(--text-muted)" }}><Archive size={14} className="inline mr-1.5"/>Archivio ChatGPT</button>
          <button type="button" aria-pressed={scope === "insights"} onClick={() => changeScope("insights")} className="px-3 py-2 rounded-lg text-xs font-semibold border" style={{ borderColor: scope === "insights" ? "var(--accent)" : "var(--border)", color: scope === "insights" ? "var(--accent)" : "var(--text-muted)" }}><BrainCircuit size={14} className="inline mr-1.5"/>Estrazioni AI</button>
        </div>
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>{scope === "personal" ? "Note create e curate da te, separate dalle conversazioni importate." : scope === "archive" ? "Trascrizioni originali consultabili e ricercabili, senza confonderle con il tuo profilo personale." : "Sintesi generate dall’AI: interpretazioni derivate, da considerare con cautela."} · {total} elementi</p>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-3 text-zinc-500" />
            <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} onKeyDown={e => e.key === "Enter" && semanticSearch()} aria-label="Cerca nelle note" placeholder="Cerca per concetto (es. 'strategie di marketing')..." className="w-full pl-9 pr-4 py-2 rounded-lg border outline-none text-sm glass-panel" style={{ borderColor: "var(--border)" }} />
          </div>
          <button type="button" onClick={semanticSearch} disabled={saving || searching} className="px-4 py-2 rounded-lg text-sm font-medium text-white shadow-sm flex items-center gap-2 disabled:opacity-50" style={{ background: "var(--accent)" }}><Sparkles size={16}/> {searching ? "Ricerca…" : "Cerca"}</button>
        </div>

        {hasSearched && <div className="text-xs" style={{ color: "var(--text-muted)" }}>{searchMode === "semantic" ? "Risultati per significato" : "Risultati per parole chiave"}</div>}
        {displayNotes.map(n => (
          <div key={n.id} className="p-5 rounded-xl border glass-panel" style={{ borderColor: "var(--border)" }}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 font-semibold"><FileText size={16} className="text-indigo-400" /> {n.title}</div>
              {n.tags && <div className="flex gap-1">{n.tags.split(" ").map((t: string, i: number) => <span key={i} className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 flex items-center gap-1"><Tag size={10}/> {t}</span>)}</div>}
            </div>
            <p className="text-sm whitespace-pre-wrap" style={{ color: "var(--text-muted)" }}>{n.content}</p>
            {n.score && <div className="mt-2 text-xs font-mono text-emerald-500">Rilevanza Semantica: {(n.score * 100).toFixed(1)}%</div>}
          </div>
        ))}
        {!hasSearched && hasMore && <button onClick={loadMore} disabled={loadingMore} className="w-full rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-50" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>{loadingMore ? "Caricamento…" : `Carica altri elementi · ${Math.max(0,total-notes.length)} rimanenti`}</button>}
        {displayNotes.length === 0 && <div className="text-sm text-center py-10" style={{ color: "var(--text-muted)" }}>{hasSearched ? "Nessuna nota corrisponde alla ricerca." : "Ancora nessuna nota. Cattura un'idea o un'informazione da ritrovare in futuro."}</div>}
      </div>
      </div>
    </div>
  );
}