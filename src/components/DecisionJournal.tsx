"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BadgeCheck, CalendarClock, Check, ChevronDown, ChevronUp, ClipboardList, Plus, RefreshCw, Scale } from "lucide-react";
import { toast } from "sonner";

type Decision = {
  id: string;
  title: string;
  context: string;
  options: unknown;
  chosenOption: string;
  expectedOutcome: string;
  actualOutcome: string | null;
  learning: string | null;
  confidence: number;
  status: string;
  reviewAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

function formatDate(value: string | null) {
  if (!value) return "Non programmata";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Data non valida" : new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function DecisionJournal() {
  const [items, setItems] = useState<Decision[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [reviewId, setReviewId] = useState("");
  const [actualOutcome, setActualOutcome] = useState("");
  const [learning, setLearning] = useState("");
  const [title, setTitle] = useState("");
  const [context, setContext] = useState("");
  const [optionsText, setOptionsText] = useState("");
  const [chosenOption, setChosenOption] = useState("");
  const [expectedOutcome, setExpectedOutcome] = useState("");
  const [reviewDate, setReviewDate] = useState("");
  const [confidence, setConfidence] = useState(3);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/decisions", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Diario decisionale non disponibile.");
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore nel caricamento delle decisioni.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function createDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const options = optionsText.split("\n").map(value => value.trim()).filter(Boolean);
    if (!options.includes(chosenOption.trim())) {
      toast.error("Seleziona come scelta una delle alternative elencate.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/decisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title, context, options, chosenOption: chosenOption.trim(), expectedOutcome, confidence,
          reviewAt: reviewDate ? new Date(reviewDate + "T23:59:59").toISOString() : null,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Decisione non salvata.");
      setItems(current => [data.item, ...current]);
      setTitle(""); setContext(""); setOptionsText(""); setChosenOption(""); setExpectedOutcome(""); setReviewDate(""); setConfidence(3);
      setShowForm(false);
      toast.success("Decisione registrata: potrai confrontare la previsione con il risultato reale.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante il salvataggio.");
    } finally {
      setSaving(false);
    }
  }

  async function saveReview(id: string) {
    if (saving || actualOutcome.trim().length < 3) return;
    setSaving(true);
    try {
      const response = await fetch("/api/decisions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, actualOutcome, learning }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Revisione non salvata.");
      setItems(current => current.map(item => item.id === id ? data.item : item));
      setReviewId(""); setActualOutcome(""); setLearning("");
      toast.success("Revisione salvata: esito e apprendimento restano associati alla decisione.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante la revisione.");
    } finally {
      setSaving(false);
    }
  }

  const openItems = items.filter(item => item.status === "OPEN");
  const reviewedItems = items.filter(item => item.status !== "OPEN");

  return (
    <section id="decision-journal" className="space-y-4 rounded-3xl border p-5 md:p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Scale size={19}/></span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold">Diario delle decisioni</h3><span className="rounded-full px-2 py-0.5 text-[10px]" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{openItems.length} aperte</span></div>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>Registra cosa scegli, perché lo scegli e cosa ti aspetti. Alla revisione confronterai previsione e realtà.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => { setLoading(true); void load(); }} disabled={loading} aria-label="Aggiorna decisioni" className="rounded-xl border p-2" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}><RefreshCw size={14} className={loading ? "animate-spin" : ""}/></button>
          <button type="button" onClick={() => setShowForm(value => !value)} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white" style={{ background: "var(--accent)" }}><Plus size={14}/> Nuova decisione</button>
        </div>
      </div>

      {showForm && <form onSubmit={createDecision} className="space-y-3 rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}>
        <div><label htmlFor="decision-title" className="mb-1 block text-xs font-semibold">Decisione</label><input id="decision-title" required minLength={3} maxLength={160} value={title} onChange={event => setTitle(event.target.value)} placeholder="Es. Su quale competenza investire nei prossimi mesi?" className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm" style={{ borderColor: "var(--border)" }}/></div>
        <div><label htmlFor="decision-context" className="mb-1 block text-xs font-semibold">Contesto e motivo</label><textarea id="decision-context" required minLength={10} maxLength={3000} rows={2} value={context} onChange={event => setContext(event.target.value)} placeholder="Qual è la situazione? Quali vincoli contano?" className="w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm" style={{ borderColor: "var(--border)" }}/></div>
        <div><label htmlFor="decision-options" className="mb-1 block text-xs font-semibold">Alternative (una per riga, almeno due)</label><textarea id="decision-options" required rows={3} value={optionsText} onChange={event => setOptionsText(event.target.value)} placeholder={"Excel e data analysis\nSviluppo full-stack\nProduct management"} className="w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm" style={{ borderColor: "var(--border)" }}/></div>
        <div><label htmlFor="decision-chosen" className="mb-1 block text-xs font-semibold">Scelta effettuata (copia un'alternativa)</label><input id="decision-chosen" required maxLength={300} value={chosenOption} onChange={event => setChosenOption(event.target.value)} placeholder="L'alternativa scelta" className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm" style={{ borderColor: "var(--border)" }}/></div>
        <div><label htmlFor="decision-expectation" className="mb-1 block text-xs font-semibold">Risultato atteso</label><textarea id="decision-expectation" required minLength={5} maxLength={1200} rows={2} value={expectedOutcome} onChange={event => setExpectedOutcome(event.target.value)} placeholder="Come capirai se la scelta ha funzionato?" className="w-full resize-y rounded-xl border bg-transparent px-3 py-2 text-sm" style={{ borderColor: "var(--border)" }}/></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="decision-review-date" className="mb-1 block text-xs font-semibold">Quando rivederla (facoltativo)</label><input id="decision-review-date" type="date" value={reviewDate} onChange={event => setReviewDate(event.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm" style={{ borderColor: "var(--border)" }}/></div>
          <div><label htmlFor="decision-confidence" className="mb-1 block text-xs font-semibold">Fiducia nella scelta: {confidence}/5</label><input id="decision-confidence" type="range" min={1} max={5} value={confidence} onChange={event => setConfidence(Number(event.target.value))} className="w-full accent-[var(--accent)]"/></div>
        </div>
        <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setShowForm(false)} className="rounded-xl border px-3 py-2 text-xs" style={{ borderColor: "var(--border)" }}>Annulla</button><button type="submit" disabled={saving} className="rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>{saving ? "Salvataggio…" : "Registra decisione"}</button></div>
      </form>}

      {loading ? <div className="flex items-center gap-2 py-4 text-xs" style={{ color: "var(--text-muted)" }}><RefreshCw size={14} className="animate-spin"/> Caricamento decisioni…</div> : !items.length ? <div className="rounded-2xl p-5 text-center text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}><ClipboardList size={20} className="mx-auto mb-2"/>Nessuna decisione registrata. Inizia da una scelta importante, anche piccola.</div> : <div className="space-y-3">
        {openItems.map(item => <article key={item.id} className="rounded-2xl border p-4" style={{ borderColor: "var(--border)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[10px] font-semibold tracking-wider" style={{ color: "var(--accent)" }}>DECISIONE APERTA</span><span className="inline-flex items-center gap-1 text-[10px]" style={{ color: "var(--text-muted)" }}><CalendarClock size={12}/> Revisione: {formatDate(item.reviewAt)}</span></div>
          <h4 className="mt-2 text-sm font-semibold">{item.title}</h4><p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>{item.context}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2"><div className="rounded-xl p-3" style={{ background: "var(--surface-soft)" }}><div className="text-[10px] font-semibold" style={{ color: "var(--text-muted)" }}>SCELTA</div><p className="mt-1 text-xs font-medium">{item.chosenOption}</p></div><div className="rounded-xl p-3" style={{ background: "var(--surface-soft)" }}><div className="text-[10px] font-semibold" style={{ color: "var(--text-muted)" }}>RISULTATO ATTESO</div><p className="mt-1 text-xs">{item.expectedOutcome}</p></div></div>{Array.isArray(item.options) && item.options.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Alternative considerate">{item.options.filter((option): option is string => typeof option === "string").map((option, index) => <span key={option + index} className="rounded-full border px-2 py-1 text-[10px]" style={{ borderColor: "var(--border)", color: option === item.chosenOption ? "var(--accent)" : "var(--text-muted)" }}>{option === item.chosenOption ? "✓ " : ""}{option}</span>)}</div>}
          <button type="button" onClick={() => { setReviewId(reviewId === item.id ? "" : item.id); setActualOutcome(""); setLearning(""); }} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--accent)" }}>{reviewId === item.id ? <ChevronUp size={14}/> : <ChevronDown size={14}/>} Registra esito e apprendimento</button>
          {reviewId === item.id && <div className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: "var(--border)" }}><label className="block text-xs font-semibold" htmlFor={"decision-outcome-" + item.id}>Che cosa è successo davvero?</label><textarea id={"decision-outcome-" + item.id} rows={2} maxLength={2000} value={actualOutcome} onChange={event => setActualOutcome(event.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm" style={{ borderColor: "var(--border)" }}/><label className="block text-xs font-semibold" htmlFor={"decision-learning-" + item.id}>Che cosa hai imparato? (facoltativo)</label><textarea id={"decision-learning-" + item.id} rows={2} maxLength={2000} value={learning} onChange={event => setLearning(event.target.value)} className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm" style={{ borderColor: "var(--border)" }}/><div className="flex justify-end"><button type="button" onClick={() => void saveReview(item.id)} disabled={saving || actualOutcome.trim().length < 3} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}><Check size={13}/>{saving ? "Salvataggio…" : "Conferma revisione"}</button></div></div>}
        </article>)}
        {reviewedItems.length > 0 && <details className="rounded-2xl border p-4" style={{ borderColor: "var(--border)" }}><summary className="cursor-pointer text-xs font-semibold">Decisioni revisionate ({reviewedItems.length})</summary><div className="mt-3 space-y-3">{reviewedItems.map(item => <article key={item.id} className="border-t pt-3" style={{ borderColor: "var(--border)" }}><div className="flex items-center gap-2 text-[10px] font-semibold" style={{ color: "var(--text-muted)" }}><BadgeCheck size={13}/> REVISIONATA · {formatDate(item.reviewedAt)}</div><h4 className="mt-1 text-sm font-medium">{item.title}</h4><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Atteso: {item.expectedOutcome}</p><p className="mt-1 text-xs">Reale: {item.actualOutcome || "Non registrato"}</p>{item.learning && <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Apprendimento: {item.learning}</p>}</article>)}</div></details>}
      </div>}
      <p className="text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}>Le decisioni vengono salvate nel database personale. Nessuna decisione viene presa o modificata automaticamente dall'AI.</p>
    </section>
  );
}
