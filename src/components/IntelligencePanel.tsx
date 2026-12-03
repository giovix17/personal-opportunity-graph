"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, ArrowRight, Check, Compass, GitBranch, RefreshCw, Sparkles, Target, X } from "lucide-react";
import { toast } from "sonner";

type Profile = {
  completeness: number;
  totals: { nodes: number; declared: number; inferred: number; connections: number; skills: number; activeProjects: number; openOpportunities: number; notes: number; ideas: number; openTasks: number };
  topInterests: Array<{ id: string; type: string; label: string; confidence: string }>;
  skillGaps: Array<{ id: string; name: string; currentLevel: number; targetLevel: number; gap: number }>;
  quality: { declaredRatio: number; hasEnoughData: boolean };
};
type Connection = { id: string; type: string; motivation: string | null; relevance: number; source: { id: string; label: string; type: string }; target: { id: string; label: string; type: string } };

export function IntelligencePanel() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [busyId, setBusyId] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [profileResponse, connectionsResponse] = await Promise.all([
        fetch("/api/intelligence/profile", { cache: "no-store" }),
        fetch("/api/intelligence/connections", { cache: "no-store" }),
      ]);
      if (profileResponse.ok) {
        const data = await profileResponse.json();
        setProfile(data.profile || null);
      }
      if (connectionsResponse.ok) {
        const data = await connectionsResponse.json();
        setConnections(Array.isArray(data.items) ? data.items : []);
      }
    } catch {
      toast.error("Non è stato possibile aggiornare l'intelligenza del profilo.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const generate = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      const response = await fetch("/api/intelligence/connections", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ limit: 5 }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Generazione non riuscita.");
      setConnections(Array.isArray(data.items) ? data.items : []);
      toast.success(data.message || "Analisi delle connessioni completata.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Non è stato possibile generare connessioni.");
    } finally { setGenerating(false); }
  };

  const decide = async (item: Connection, approved: boolean) => {
    setBusyId(item.id);
    try {
      const response = approved
        ? await fetch("/api/intelligence/connections", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id, approved: true }) })
        : await fetch("/api/intelligence/connections", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Operazione non riuscita.");
      setConnections(current => current.filter(connection => connection.id !== item.id));
      toast.success(approved ? "Connessione confermata e aggiunta alla mappa." : "Suggerimento rimosso.");
      if (approved) void refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Non è stato possibile salvare la scelta.");
    } finally { setBusyId(""); }
  };

  if (loading) return <div className="h-44 animate-pulse rounded-2xl" style={{ background: "var(--surface-soft)" }} />;

  return (
    <section className="grid gap-4 xl:grid-cols-[.9fr_1.1fr]">
      <article className="overview-insight-card">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><div className="overview-small-icon"><Compass size={16}/></div><div><h3 className="text-sm font-semibold">Profilo in evoluzione</h3><p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Una fotografia basata sui dati che hai inserito</p></div></div>
          <span className="text-xs font-semibold tabular-nums" style={{ color: "var(--accent)" }}>{profile?.completeness ?? 0}%</span>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full" style={{ background: "var(--surface-soft)" }}><div className="h-full rounded-full transition-all" style={{ width: `${profile?.completeness ?? 0}%`, background: "linear-gradient(90deg,var(--accent),#22d3ee)" }}/></div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[["Dichiarati", profile?.totals.declared ?? 0], ["Inferiti", profile?.totals.inferred ?? 0], ["Connessioni", profile?.totals.connections ?? 0]].map(([label, value]) => <div key={String(label)} className="rounded-xl p-3" style={{ background: "var(--surface-soft)" }}><div className="text-xl font-semibold tabular-nums">{value}</div><div className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{label}</div></div>)}
        </div>
        <div className="mt-4 flex items-center gap-2 text-[11px]" style={{ color: "var(--text-muted)" }}><Activity size={13}/>{profile?.quality.hasEnoughData ? `${profile?.totals.skills ?? 0} competenze · ${profile?.totals.activeProjects ?? 0} progetti attivi · ${profile?.totals.openTasks ?? 0} attività aperte` : "Aggiungi interessi, competenze e conoscenze per rendere l'analisi più significativa."}</div>
        {!!profile?.topInterests.length && <div className="mt-4 flex flex-wrap gap-2">{profile.topInterests.slice(0, 5).map(item => <span key={item.id} className="rounded-full border px-2.5 py-1 text-[10px]" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>{item.label}</span>)}</div>}
        {!!profile?.skillGaps.length && <div className="mt-4 border-t pt-3" style={{ borderColor: "var(--border)" }}><div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}><Target size={12}/> Margini di crescita</div>{profile.skillGaps.slice(0, 3).map(skill => <div key={skill.id} className="mb-2 flex items-center justify-between gap-3 text-xs"><span>{skill.name}</span><span className="tabular-nums" style={{ color: "var(--text-muted)" }}>{skill.currentLevel}/5 → {skill.targetLevel}/5</span></div>)}</div>}
      </article>

      <article className="overview-insight-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2"><div className="overview-small-icon"><GitBranch size={16}/></div><div><h3 className="text-sm font-semibold">Connessioni da valutare</h3><p className="text-[11px]" style={{ color: "var(--text-muted)" }}>L'AI propone; sei tu a decidere cosa entra nella mappa</p></div></div>
          <button onClick={generate} disabled={generating} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--border)" }}><Sparkles size={13}/>{generating ? "Analisi…" : "Trova connessioni"}<RefreshCw size={12} className={generating ? "animate-spin" : ""}/></button>
        </div>
        <div className="mt-4 space-y-2">
          {connections.length ? connections.slice(0, 4).map(item => <div key={item.id} className="rounded-xl border p-3" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}>
            <div className="flex items-center gap-2 text-xs font-semibold"><span className="min-w-0 truncate">{item.source.label}</span><ArrowRight size={13} className="shrink-0" style={{ color: "var(--accent)" }}/><span className="min-w-0 truncate">{item.target.label}</span></div>
            <p className="mt-2 text-[11px] leading-relaxed" style={{ color: "var(--text-muted)" }}>{item.motivation || "Relazione individuata tra gli elementi del profilo."}</p>
            <div className="mt-3 flex items-center justify-between gap-3"><span className="text-[10px] tabular-nums" style={{ color: "var(--text-muted)" }}>Rilevanza {Math.round(item.relevance * 100)}%</span><div className="flex gap-2"><button onClick={() => decide(item, false)} disabled={busyId === item.id} aria-label="Rimuovi suggerimento" className="rounded-lg border p-2" style={{ borderColor: "var(--border)" }}><X size={13}/></button><button onClick={() => decide(item, true)} disabled={busyId === item.id} aria-label="Conferma connessione" className="rounded-lg p-2 text-white disabled:opacity-50" style={{ background: "var(--accent)" }}><Check size={13}/></button></div></div>
          </div>) : <div className="flex min-h-28 flex-col items-center justify-center rounded-xl text-center" style={{ background: "var(--surface-soft)" }}><GitBranch size={20} style={{ color: "var(--text-muted)" }}/><p className="mt-2 max-w-sm text-xs" style={{ color: "var(--text-muted)" }}>Nessun suggerimento in attesa. Avvia l'analisi per cercare relazioni non ancora presenti nella tua mappa.</p></div>}
        </div>
      </article>
    </section>
  );
}
