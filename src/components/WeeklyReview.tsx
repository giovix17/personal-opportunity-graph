"use client";

import { useState } from "react";
import { CalendarCheck, CheckCircle2, CircleAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";

type Review = {
  headline: string;
  summary: string;
  priorities: Array<{ title: string; reason: string; action: string; horizon: "TODAY" | "THIS_WEEK" | "LATER" }>;
  stalledItems: Array<{ title: string; reason: string; suggestedMove: string }>;
  skillFocus: string;
  question: string;
};

export function WeeklyReview() {
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/weekly-review", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Revisione non disponibile.");
      setReview(data.review);
      toast.success("Revisione personale pronta.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Non è stato possibile generare la revisione.");
    } finally { setBusy(false); }
  };
  return <section className="overview-insight-card">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2"><div className="overview-small-icon"><CalendarCheck size={16}/></div><div><h3 className="text-sm font-semibold">Revisione strategica</h3><p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Priorità, ostacoli e prossime azioni basati sui tuoi dati</p></div></div>
      <button onClick={run} disabled={busy} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}><Sparkles size={13}/>{busy ? "Analisi…" : "Genera revisione"}</button>
    </div>
    {review ? <div className="mt-5 space-y-4">
      <div><h4 className="text-lg font-semibold tracking-tight">{review.headline}</h4><p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>{review.summary}</p></div>
      <div className="grid gap-2 md:grid-cols-2">{review.priorities.map((item, index) => <div key={index} className="rounded-xl border p-3" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold">{item.title}</span><span className="text-[9px] uppercase tracking-wider" style={{ color: "var(--accent)" }}>{item.horizon === "TODAY" ? "Oggi" : item.horizon === "THIS_WEEK" ? "Questa settimana" : "Più avanti"}</span></div><p className="mt-2 text-xs" style={{ color: "var(--text-muted)" }}>{item.reason}</p><p className="mt-2 text-xs"><strong>Fai questo:</strong> {item.action}</p></div>)}</div>
      {!!review.stalledItems.length && <div><div className="mb-2 flex items-center gap-2 text-xs font-semibold"><CircleAlert size={14} className="text-amber-500"/> Elementi da sbloccare</div><div className="space-y-2">{review.stalledItems.map((item,index)=><div key={index} className="rounded-lg border p-3 text-xs" style={{ borderColor:"var(--border)" }}><strong>{item.title}</strong><p className="mt-1" style={{color:"var(--text-muted)"}}>{item.reason}</p><p className="mt-1">{item.suggestedMove}</p></div>)}</div></div>}
      <div className="rounded-xl p-3 text-xs" style={{background:"var(--surface-soft)"}}><div className="mb-1 flex items-center gap-2 font-semibold"><CheckCircle2 size={13}/> Focus di crescita</div>{review.skillFocus}<div className="mt-3 border-t pt-3 font-medium" style={{borderColor:"var(--border)"}}>Domanda della settimana: {review.question}</div></div>
    </div> : <p className="mt-4 max-w-2xl text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>Genera una revisione per capire cosa merita attenzione adesso, quali elementi rischiano di restare fermi e quale competenza può sbloccare il prossimo passo. La revisione è su richiesta e non modifica i tuoi dati.</p>}
  </section>;
}
