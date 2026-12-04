"use client";

import { useState } from "react";
import { ArrowUpRight, CheckCircle2, Compass, FlaskConical, Link2, Save, Sparkles, Target } from "lucide-react";

type Candidate = {
  key: string; title: string; angle: string;
  evidence: { id: string; label: string; type: string }[];
  rationale: string; experiment: string; skillGap: string | null;
  score: number; scoreExplanation: string[]; evidenceStrength: "strong" | "moderate";
};
const TYPE_LABELS: Record<string, string> = {
  INTEREST: "Interesse", CURIOSITY: "Curiosità", SKILL: "Competenza",
  PROBLEM: "Problema", PROJECT: "Progetto", GOAL: "Obiettivo",
};

export function OpportunityIntelligence() {
  const [items, setItems] = useState<Candidate[]>([]);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [savingKey, setSavingKey] = useState("");
  const [savedKeys, setSavedKeys] = useState<string[]>([]);

  async function saveCandidate(candidate: Candidate) {
    if (savingKey || savedKeys.includes(candidate.key)) return;
    setSavingKey(candidate.key); setError("");
    try {
      const response = await fetch("/api/intelligence/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: candidate.key }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Salvataggio non riuscito.");
      setSavedKeys(current => [...current, candidate.key]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Salvataggio non riuscito.");
    } finally { setSavingKey(""); }
  }

  async function analyze() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/intelligence/opportunities", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Analisi non disponibile.");
      setItems(Array.isArray(body.items) ? body.items : []);
      setLoaded(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analisi non disponibile.");
    } finally { setBusy(false); }
  }

  return (
    <section className="rounded-3xl border p-5 md:p-6 space-y-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-widest" style={{ color: "var(--accent)" }}><Compass size={14}/> OPPORTUNITY INTELLIGENCE</div>
          <h3 className="mt-2 text-lg font-semibold" style={{ color: "var(--text)" }}>Dalle connessioni alle possibilità</h3>
          <p className="mt-1 max-w-2xl text-sm" style={{ color: "var(--text-muted)" }}>Individua esperimenti possibili usando soltanto segnali dichiarati o verificati. Le proposte non vengono salvate automaticamente.</p>
        </div>
        <button onClick={analyze} disabled={busy} className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60" style={{ background: "var(--accent)" }}>
          <Sparkles size={15}/>{busy ? "Analisi in corso…" : loaded ? "Aggiorna radar" : "Analizza opportunità"}
        </button>
      </div>
      {error && <p className="text-sm" style={{ color: "var(--danger, #dc6868)" }}>{error}</p>}
      {!loaded && !busy && <div className="rounded-2xl p-4 text-sm" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>L'analisi parte soltanto quando la richiedi. È deterministica, non utilizza API AI e non modifica i tuoi dati.</div>}
      {loaded && items.length === 0 && <div className="rounded-2xl p-4 text-sm" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>Non ci sono ancora combinazioni sufficientemente fondate. Aggiungi o conferma interessi, competenze, problemi, progetti e obiettivi: il radar eviterà di inventare opportunità.</div>}
      {items.map((item, index) => <article key={item.key} className="rounded-2xl border p-4 md:p-5 space-y-4" style={{ borderColor: "var(--border)" }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10px] font-semibold tracking-wider" style={{ color: "var(--accent)" }}><span>OPPORTUNITÀ {String(index + 1).padStart(2, "0")}</span><span>·</span><span>{item.angle}</span></div>
            <h4 className="mt-1 text-base font-semibold" style={{ color: "var(--text)" }}>{item.title}</h4>
          </div>
          <span className="shrink-0 rounded-full px-3 py-1 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text-muted)" }}>{item.evidenceStrength === "strong" ? "Connessione approvata" : "Da validare"}</span>
        </div>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>{item.rationale}</p>
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--text)" }}><Link2 size={14}/> Evidenze utilizzate</div>
          <div className="flex flex-wrap gap-2">{item.evidence.map(signal => <span key={signal.id} className="rounded-lg px-2.5 py-1.5 text-xs" style={{ background: "var(--surface-soft)", color: "var(--text)" }}>{signal.label} <span style={{ color: "var(--text-muted)" }}>· {TYPE_LABELS[signal.type] || signal.type}</span></span>)}</div>
        </div>
        <div className="rounded-xl p-3" style={{ background: "var(--surface-soft)" }}>
          <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--text)" }}><FlaskConical size={14}/> Primo esperimento suggerito</div>
          <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>{item.experiment}</p>
        </div>
        {item.skillGap && <p className="text-xs" style={{ color: "var(--text-muted)" }}><Target size={13} className="mr-1 inline"/>{item.skillGap}</p>}
        <div className="flex justify-end">
          <button onClick={() => saveCandidate(item)} disabled={!!savingKey || savedKeys.includes(item.key)} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-60" style={{ borderColor: "var(--border)", color: "var(--text)" }}>
            {savedKeys.includes(item.key) ? <CheckCircle2 size={13}/> : <Save size={13}/>}
            {savedKeys.includes(item.key) ? "Salvata nelle opportunità" : savingKey === item.key ? "Salvataggio…" : "Salva opportunità"}
          </button>
        </div>
        <details className="text-xs" style={{ color: "var(--text-muted)" }}>
          <summary className="cursor-pointer">Perché questa proposta?</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">{item.scoreExplanation.map((line, i) => <li key={i}>{line}</li>)}</ul>
          <p className="mt-2">Indicatore di priorità interno: {item.score}/100. Non è una probabilità di successo.</p>
        </details>
      </article>)}
    </section>
  );
}
