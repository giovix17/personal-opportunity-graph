"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight, BookOpen, Command, FileText, FolderKanban, GraduationCap, Lightbulb,
  LoaderCircle, Network, Plus, Search, Sparkles, TrendingUp, Utensils, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const MAX_SEARCH_LENGTH = 120;

const destinations = [
  { id: "overview", label: "Panoramica", hint: "La tua giornata e le prossime priorità", icon: Sparkles },
  { id: "creation", label: "Idee e cattura", hint: "Raccogli pensieri e nuove intuizioni", icon: Lightbulb },
  { id: "work", label: "Progetti e attività", hint: "Organizza e porta avanti il lavoro", icon: FolderKanban },
  { id: "growth", label: "Competenze e crescita", hint: "Capacità e percorsi di apprendimento", icon: GraduationCap },
  { id: "opportunities", label: "Opportunità", hint: "Valuta possibilità e nuovi progetti", icon: TrendingUp },
  { id: "graph", label: "Mappa personale", hint: "Esplora connessioni e conoscenze", icon: Network },
  { id: "knowledge", label: "Note e conoscenza", hint: "Cerca e organizza le tue informazioni", icon: BookOpen },
  { id: "thesis", label: "Tesi e ricerca", hint: "Organizza il lavoro accademico", icon: FileText },
  { id: "market", label: "Analisi di mercato", hint: "Ricerca e opportunità di mercato", icon: TrendingUp },
  { id: "insights", label: "Progressi e analisi", hint: "Metriche e andamento personale", icon: Sparkles },
  { id: "nutrition", label: "Diario alimentare", hint: "Registra e consulta i pasti", icon: Utensils },
  { id: "chat", label: "Assistente", hint: "Parla con il tuo assistente", icon: Command },
] as const;

type SearchResult = {
  id: string;
  label: string;
  section: "graph" | "work" | "knowledge";
  kind: "node" | "project" | "note";
};

type Entry = {
  key: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  action: () => void;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readSearchResults(value: unknown): SearchResult[] {
  if (!isRecord(value)) return [];
  const results: SearchResult[] = [];
  const collections = [
    { field: "nodes", section: "graph", kind: "node", labelField: "label" },
    { field: "projects", section: "work", kind: "project", labelField: "name" },
    { field: "notes", section: "knowledge", kind: "note", labelField: "title" },
  ] as const;

  for (const collection of collections) {
    const items = value[collection.field];
    if (!Array.isArray(items)) continue;
    for (const item of items) {
      if (!isRecord(item) || typeof item.id !== "string") continue;
      const labelValue = item[collection.labelField];
      if (typeof labelValue !== "string") continue;
      const label = labelValue.trim();
      if (!label) continue;
      results.push({
        id: item.id,
        label,
        section: collection.section,
        kind: collection.kind,
      });
    }
  }
  return results;
}

export function CommandPalette({ isOpen, onClose, onNavigate, onQuickAdd }: {
  isOpen: boolean; onClose: () => void; onNavigate: (id: string, focus?: { id: string; kind: SearchResult["kind"] }) => void; onQuickAdd: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const commands = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("it-IT");
    return normalized ? destinations.filter(item => `${item.label} ${item.hint}`.toLocaleLowerCase("it-IT").includes(normalized)) : destinations;
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      window.cancelAnimationFrame(frame);
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
      previousFocusRef.current = null;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex='-1'])"
      );
      if (!focusable?.length) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleDialogKeys);
    return () => document.removeEventListener("keydown", handleDialogKeys);
  }, [isOpen, onClose]);

  useEffect(() => {
    const normalized = query.trim();
    if (!isOpen || normalized.length < 2) {
      setResults([]);
      setLoading(false);
      setSearchError(false);
      return;
    }

    const controller = new AbortController();
    setResults([]);
    setLoading(true);
    setSearchError(false);

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(normalized)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Ricerca non disponibile");
        const payload: unknown = await response.json();
        if (controller.signal.aborted) return;
        setResults(readSearchResults(payload));
      } catch {
        if (!controller.signal.aborted) {
          setResults([]);
          setSearchError(true);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, query]);

  const entries = useMemo<Entry[]>(() => {
    const navigate = (id: string, focus?: { id: string; kind: SearchResult["kind"] }) => () => { onNavigate(id, focus); onClose(); };
    if (query.trim().length >= 2) return [
      ...results.map(result => ({
        key: `${result.kind}:${result.id}`,
        label: result.label,
        hint: result.kind === "node" ? "Elemento della mappa" : result.kind === "project" ? "Progetto" : "Nota",
        icon: result.kind === "node" ? Network : result.kind === "project" ? FolderKanban : FileText,
        action: navigate(result.section, { id: result.id, kind: result.kind }),
      })),
      ...commands.map(item => ({ key: item.id, label: item.label, hint: item.hint, icon: item.icon, action: navigate(item.id) })),
    ];
    return [
      { key: "quick-add", label: "Cattura rapida", hint: "Salva subito un pensiero o un'idea", icon: Plus, action: () => { onQuickAdd(); onClose(); } },
      ...commands.map(item => ({ key: item.id, label: item.label, hint: item.hint, icon: item.icon, action: navigate(item.id) })),
    ];
  }, [commands, onClose, onNavigate, onQuickAdd, query, results]);

  useEffect(() => { setActiveIndex(0); }, [query]);
  useEffect(() => { setActiveIndex(index => Math.min(index, Math.max(entries.length - 1, 0))); }, [entries.length]);

  if (!isOpen) return null;
  const searching = query.trim().length >= 2;

  return (
    <div className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-md flex items-start justify-center p-4 pt-[12vh]" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="command-palette-title" className="w-full max-w-2xl overflow-hidden rounded-2xl border shadow-2xl animate-enter" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <h2 id="command-palette-title" className="sr-only">Cerca e naviga</h2>
        <div className="flex items-center gap-3 px-5 py-4 border-b" style={{ borderColor: "var(--border)" }}>
          <Search size={19} style={{ color: "var(--accent)" }}/>
          <input
            ref={inputRef}
            value={query}
            maxLength={MAX_SEARCH_LENGTH}
            onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key === "ArrowDown") { event.preventDefault(); if (entries.length) setActiveIndex(index => Math.min(index + 1, entries.length - 1)); }
              else if (event.key === "ArrowUp") { event.preventDefault(); if (entries.length) setActiveIndex(index => Math.max(index - 1, 0)); }
              else if (event.key === "Enter") { event.preventDefault(); entries[activeIndex]?.action(); }
              else if (event.key === "Escape") { event.preventDefault(); onClose(); }
            }}
            placeholder="Cerca contenuti o digita un'area da aprire…"
            className="min-w-0 flex-1 bg-transparent outline-none text-sm"
            aria-label="Cerca o naviga"
            aria-controls="command-results"
            aria-activedescendant={entries[activeIndex] ? `command-result-${activeIndex}` : undefined}
          />
          {loading && <LoaderCircle size={16} className="animate-spin" style={{ color: "var(--text-muted)" }} aria-label="Ricerca in corso"/>}
          {query && <button type="button" onClick={() => { setQuery(""); inputRef.current?.focus(); }} aria-label="Cancella ricerca" className="rounded-lg p-1.5 hover:bg-white/5"><X size={15}/></button>}
          <kbd className="hidden sm:inline-flex rounded-md border px-2 py-1 text-[10px]" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>ESC</kbd>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="rounded-lg p-1.5 hover:bg-white/5"><X size={17}/></button>
        </div>
        <div className="max-h-[min(60vh,520px)] overflow-y-auto p-2">
          <div className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[.16em]" style={{ color: "var(--text-muted)" }}>
            {searching ? "Risultati e destinazioni" : "Azioni e aree di lavoro"}
          </div>
          {searching && (
            <p className="px-3 pb-2 text-xs" role="status" aria-live="polite" style={{ color: searchError ? "var(--danger, #ef4444)" : "var(--text-muted)" }}>
              {loading ? "Ricerca in corso…" : searchError ? "Ricerca non disponibile. Puoi comunque aprire una sezione." : results.length === 0 ? "Nessun contenuto trovato. Prova con un altro termine o apri una sezione." : `${results.length} risultati trovati.`}
            </p>
          )}
          <div id="command-results" role="listbox" aria-label="Risultati di ricerca">
            {entries.map((entry, index) => {
              const Icon = entry.icon;
              return (
                <button key={entry.key} id={`command-result-${index}`} role="option" aria-selected={activeIndex === index} type="button" onMouseEnter={() => setActiveIndex(index)} onClick={entry.action} className="w-full flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors" style={{ background: activeIndex === index ? "var(--surface-soft)" : "transparent" }}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--accent) 12%, transparent)", color: "var(--accent)" }}><Icon size={17}/></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{entry.label}</span><span className="block truncate text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{entry.hint}</span></span>
                  {activeIndex === index ? <ArrowRight size={16} style={{ color: "var(--accent)" }}/> : <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>↵</span>}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-[10px]" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
          <span>↑ ↓ per muoverti · Invio per aprire</span><span className="hidden sm:inline">CTRL / ⌘ + K</span>
        </div>
      </section>
    </div>
  );
}
