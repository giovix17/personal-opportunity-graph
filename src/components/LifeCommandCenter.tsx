"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, ArrowRight, CalendarDays, Check, CheckCircle2, Clock3, Plus, RefreshCw, Target, Trash2, WandSparkles } from "lucide-react";
import { toast } from "sonner";

type Item = { id: string; title: string; [key: string]: any };
type PlanBlock = { kind: string; id: string; title: string; start: string; end: string; durationMinutes: number; reason: string };
type Data = {
  date: string; timeZone: string; previewMode?: boolean; readOnly?: boolean;
  dailyBriefing?: { period: string; headline: string; subtitle: string; reflectionPrompt: string; suggestedAction: string; signals: Array<{ tone: string; title: string; detail: string }> };
  weeklyReview?: { completedTasks: number; openTasks: number; carryOverTasks: number; reviewedDecisions: number; activeGoals: number; routineRate: number | null; observations: string[]; nextWeekSuggestion: string };
  metrics: { openLifeTasks: number; carryOverTasks: number; oldOpenProjectTasks: number; eventsToday: number; dueDecisions: number; routinesDue: number; routinesDone: number; activeGoals?: number };
  tasks: Array<Item & { priority: number; overdue: boolean; carryOver: boolean; estimatedMinutes: number | null }>;
  projectTasks: Array<Item & { projectName: string; ageDays: number }>;
  events: Array<Item & { startAt: string; endAt: string; allDay: boolean; isToday: boolean; location: string | null }>;
  routines: Array<Item & { estimatedMinutes: number; todayLog: { status: string } | null }>;
  routineStats: Array<{ id: string; last7: number; streak: number; targetPerWeek: number }>;
  goals: Array<Item & { progress: number; area: string }>;
  skills: Array<Item & { currentLevel: number; targetLevel: number }>;
  decisions: Array<Item & { confidence: number; reviewAt: string | null; expectedOutcome: string }>;
  memories: Array<Item & { propertyKey: string; value: string; sourceTitle: string | null; lastVerifiedAt: string | null }>;
  dailyPlan: { availableMinutes: number; startTime: string; energy: string; schedule: PlanBlock[] } | null;
  generatedAt: string;
};
const inputClass = "w-full rounded-xl border px-3 py-2.5 text-sm outline-none";
const fieldStyle = { background: "var(--bg)", borderColor: "var(--border)" } as const;
function dayKey() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Rome";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return map.year + "-" + map.month + "-" + map.day;
}
function toIso(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? "" : date.toISOString(); }
function fmtDate(value: string, zone: string) { return new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short", timeZone: zone }).format(new Date(value)); }
function fmtTime(value: string, zone: string) { return new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: zone }).format(new Date(value)); }

export function LifeCommandCenter({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [goalTitle, setGoalTitle] = useState("");
  const [routineTitle, setRoutineTitle] = useState("");
  const [routineCadence, setRoutineCadence] = useState<"DAILY" | "WEEKDAYS" | "WEEKLY">("DAILY");
  const [eventTitle, setEventTitle] = useState("");
  const [eventStart, setEventStart] = useState("");
  const [eventEnd, setEventEnd] = useState("");
  const [showTask, setShowTask] = useState(false);
  const [showGoal, setShowGoal] = useState(false);
  const [showRoutine, setShowRoutine] = useState(false);
  const [showEvent, setShowEvent] = useState(false);
  const [minutes, setMinutes] = useState(240);
  const [startTime, setStartTime] = useState("09:00");
  const [energy, setEnergy] = useState("MEDIUM");
  const zone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Rome", []);
  const date = useMemo(() => dayKey(), []);

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/life/command-center?date=" + date + "&timeZone=" + encodeURIComponent(zone), { cache: "no-store" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Centro di comando non disponibile.");
      setData(body as Data);
      if (body.dailyPlan) { setMinutes(body.dailyPlan.availableMinutes); setStartTime(body.dailyPlan.startTime); setEnergy(body.dailyPlan.energy); }
    } catch (err) { setError(err instanceof Error ? err.message : "Caricamento non riuscito."); }
    finally { setLoading(false); }
  }, [date, zone]);
  useEffect(() => { void refresh(); }, [refresh]);

  const mutate = async (action: string, payload: Record<string, unknown> = {}) => {
    if (data?.readOnly) {
      const now = new Date().toISOString();
      setData(current => {
        if (!current) return current;
        const next = { ...current, generatedAt: now };
        if (action === "task.create") {
          const item = { id: "demo-task-" + Date.now(), title: String(payload.title || "Nuova attività"), priority: Number(payload.priority || 3), overdue: false, carryOver: false, estimatedMinutes: Number(payload.estimatedMinutes || 45) };
          next.tasks = [item, ...current.tasks];
          next.metrics = { ...current.metrics, openLifeTasks: current.metrics.openLifeTasks + 1 };
        } else if (action === "task.update") {
          const id = String(payload.id || "");
          if (payload.status === "COMPLETED") {
            const task = current.tasks.find(item => item.id === id);
            next.tasks = current.tasks.filter(item => item.id !== id);
            next.metrics = { ...current.metrics, openLifeTasks: Math.max(0, current.metrics.openLifeTasks - (task ? 1 : 0)), carryOverTasks: Math.max(0, current.metrics.carryOverTasks - (task?.carryOver ? 1 : 0)) };
          } else {
            next.tasks = current.tasks.map(item => item.id === id ? { ...item, carryOver: Boolean(payload.carryOver) || item.carryOver, overdue: false } : item);
            if (payload.carryOver) next.metrics = { ...current.metrics, carryOverTasks: current.metrics.carryOverTasks + 1 };
          }
        } else if (action === "goal.create") {
          next.goals = [{ id: "demo-goal-" + Date.now(), title: String(payload.title || "Nuovo obiettivo"), progress: 0, area: "PERSONAL" }, ...current.goals];
          next.metrics = { ...current.metrics, activeGoals: (current.metrics.activeGoals || 0) + 1 };
        } else if (action === "goal.update") {
          next.goals = current.goals.map(item => item.id === payload.id ? { ...item, progress: Number(payload.progress || 0) } : item);
        } else if (action === "routine.create") {
          const id = "demo-routine-" + Date.now();
          next.routines = [...current.routines, { id, title: String(payload.title || "Nuova routine"), estimatedMinutes: 15, targetPerWeek: Number(payload.targetPerWeek || 5), todayLog: null }];
          next.routineStats = [...current.routineStats, { id, last7: 0, streak: 0, targetPerWeek: Number(payload.targetPerWeek || 5) }];
          next.metrics = { ...current.metrics, routinesDue: current.metrics.routinesDue + 1 };
        } else if (action === "routine.log") {
          const id = String(payload.routineId || "");
          const status = String(payload.status || "DONE");
          const routine = current.routines.find(item => item.id === id);
          const wasDone = routine?.todayLog?.status === "DONE";
          next.routines = current.routines.map(item => item.id === id ? { ...item, todayLog: { status } } : item);
          next.routineStats = current.routineStats.map(item => item.id === id ? { ...item, last7: item.last7 + (status === "DONE" && !wasDone ? 1 : 0), streak: status === "DONE" ? item.streak + (wasDone ? 0 : 1) : item.streak } : item);
          if (status === "DONE" && !wasDone) next.metrics = { ...current.metrics, routinesDone: current.metrics.routinesDone + 1 };
        } else if (action === "event.create") {
          const startAt = String(payload.startAt || now);
          const endAt = String(payload.endAt || now);
          next.events = [...current.events, { id: "demo-event-" + Date.now(), title: String(payload.title || "Nuovo impegno"), startAt, endAt, allDay: false, isToday: startAt.slice(0, 10) === current.date, location: null }];
          next.metrics = { ...current.metrics, eventsToday: current.metrics.eventsToday + (startAt.slice(0, 10) === current.date ? 1 : 0) };
        } else if (action === "event.delete") {
          const event = current.events.find(item => item.id === payload.id);
          next.events = current.events.filter(item => item.id !== payload.id);
          if (event?.isToday) next.metrics = { ...current.metrics, eventsToday: Math.max(0, current.metrics.eventsToday - 1) };
        } else if (action === "projectTask.complete") {
          next.projectTasks = current.projectTasks.filter(item => item.id !== payload.id);
          next.metrics = { ...current.metrics, oldOpenProjectTasks: Math.max(0, current.metrics.oldOpenProjectTasks - 1) };
        } else if (action === "plan.generate") {
          next.dailyPlan = { ...(current.dailyPlan || { schedule: [] }), availableMinutes: Number(payload.availableMinutes || minutes), startTime: String(payload.startTime || startTime), energy: String(payload.energy || energy) };
        }
        return next;
      });
      toast.success("Demo aggiornata. Le modifiche restano solo in questa sessione.");
      return { ok: true, preview: true };
    }
    setBusy(action);
    try {
      const response = await fetch("/api/life/command-center", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...payload }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Operazione non riuscita.");
      await refresh();
      return body;
    } catch (err) { toast.error(err instanceof Error ? err.message : "Operazione non riuscita."); return null; }
    finally { setBusy(""); }
  };
  const submitTask = async (event: React.FormEvent) => { event.preventDefault(); if (!taskTitle.trim()) return; if (await mutate("task.create", { title: taskTitle.trim(), priority: 3, estimatedMinutes: 45 })) { setTaskTitle(""); setShowTask(false); toast.success("Attività aggiunta."); } };
  const submitGoal = async (event: React.FormEvent) => { event.preventDefault(); if (!goalTitle.trim()) return; if (await mutate("goal.create", { title: goalTitle.trim() })) { setGoalTitle(""); setShowGoal(false); toast.success("Obiettivo registrato."); } };
  const submitRoutine = async (event: React.FormEvent) => { event.preventDefault(); if (!routineTitle.trim()) return; if (await mutate("routine.create", { title: routineTitle.trim(), cadence: routineCadence, weekdays: routineCadence === "WEEKLY" ? [1] : [1,2,3,4,5], targetPerWeek: routineCadence === "DAILY" ? 7 : routineCadence === "WEEKDAYS" ? 5 : 1, estimatedMinutes: 15, energy: "ANY" })) { setRoutineTitle(""); setShowRoutine(false); toast.success("Routine creata."); } };
  const submitEvent = async (event: React.FormEvent) => {
    event.preventDefault();
    const startAt = toIso(eventStart), endAt = toIso(eventEnd);
    if (!eventTitle.trim() || !startAt || !endAt || new Date(endAt) <= new Date(startAt)) { toast.error("Controlla titolo e orari."); return; }
    if (await mutate("event.create", { title: eventTitle.trim(), startAt, endAt })) { setEventTitle(""); setEventStart(""); setEventEnd(""); setShowEvent(false); toast.success("Impegno aggiunto."); }
  };
  const generatePlan = async () => { if (await mutate("plan.generate", { localDate: date, timeZone: zone, energy, availableMinutes: minutes, startTime })) toast.success("Piano giornaliero salvato."); };
  const completed = data?.routines.filter(item => item.todayLog?.status === "DONE").length || 0;
  const greeting = new Date().getHours() < 12 ? "Buongiorno" : new Date().getHours() < 18 ? "Buon pomeriggio" : "Buonasera";

  if (loading && !data) return <section className="rounded-3xl border p-6 animate-pulse" style={{ background: "var(--card)", borderColor: "var(--border)" }}><div className="h-6 w-52 rounded" style={{ background: "var(--surface-soft)" }}/><div className="mt-4 h-40 rounded-2xl" style={{ background: "var(--surface-soft)" }}/></section>;

  return <section className="space-y-5" aria-labelledby="life-command-title">
    <div className="rounded-3xl border p-5 md:p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2 text-[10px] font-semibold tracking-[.18em]" style={{ color: "var(--accent)" }}><Activity size={13}/> PERSONAL LIFE COMMAND CENTER</div><h2 id="life-command-title" className="mt-2 text-2xl font-semibold">{greeting}. Ecco cosa conta oggi.</h2><p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>{data ? fmtDate(data.date + "T12:00:00", data.timeZone) : date}. Un piano realistico, non una lista infinita.</p></div><button type="button" onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold" style={{ borderColor: "var(--border)" }}><RefreshCw size={13}/>Aggiorna</button></div>
      {error && <p role="alert" className="mt-3 rounded-xl p-3 text-xs" style={{ background: "var(--surface-soft)" }}>{error}</p>}
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[["Attività aperte", data?.metrics.openLifeTasks ?? 0, ListTodoIcon],["Da recuperare", (data?.metrics.carryOverTasks ?? 0)+(data?.metrics.oldOpenProjectTasks ?? 0), Clock3],["Impegni oggi", data?.metrics.eventsToday ?? 0, CalendarDays],["Routine completate", completed+"/"+(data?.metrics.routinesDue ?? 0), CheckCircle2]].map(([label,value,Icon]: any) => <div key={label} className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}><Icon size={15} style={{ color: "var(--accent)" }}/><div className="mt-2 text-xl font-semibold tabular-nums">{value}</div><div className="text-[10px]" style={{ color: "var(--text-muted)" }}>{label}</div></div>)}
      </div>
    </div>

    {data?.previewMode && <div role="status" className="rounded-2xl border p-3 text-xs" style={{ background: "var(--surface-soft)", borderColor: "var(--border)" }}><strong>Modalità demo interattiva.</strong> Puoi provare attività, obiettivi, routine, agenda e pianificazione. Le modifiche sono temporanee, restano solo in questa scheda e non vengono inviate a Neon.</div>}

    <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-3xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <div className="flex items-center gap-2 text-[10px] font-semibold tracking-widest" style={{ color: "var(--accent)" }}><Activity size={13}/> BRIEFING PROATTIVO</div>
        <h3 className="mt-2 text-lg font-semibold">{data?.dailyBriefing?.headline || "Cosa merita attenzione oggi?"}</h3>
        <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{data?.dailyBriefing?.subtitle}</p>
        <div className="mt-4 space-y-2">{data?.dailyBriefing?.signals.map((signal,index)=><article key={signal.title+index} className="rounded-2xl p-3" style={{ background: "var(--surface-soft)" }}><div className="text-xs font-semibold">{signal.title}</div><p className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>{signal.detail}</p></article>)}</div>
        <div className="mt-3 rounded-2xl border p-3" style={{ borderColor: "var(--border)" }}><div className="text-[9px] font-semibold tracking-widest" style={{ color: "var(--accent)" }}>PROSSIMA AZIONE SUGGERITA</div><p className="mt-1 text-xs">{data?.dailyBriefing?.suggestedAction}</p></div>
        <p className="mt-3 text-xs italic" style={{ color: "var(--text-muted)" }}>“{data?.dailyBriefing?.reflectionPrompt}”</p>
      </section>
      <section className="rounded-3xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <div className="flex items-center gap-2 text-[10px] font-semibold tracking-widest" style={{ color: "var(--accent)" }}><Target size={13}/> REVIEW SETTIMANALE</div>
        <h3 className="mt-2 text-lg font-semibold">Progressi, non perfezione</h3>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {[["Completate",data?.weeklyReview?.completedTasks ?? 0],["Ancora aperte",data?.weeklyReview?.openTasks ?? 0],["Da recuperare",data?.weeklyReview?.carryOverTasks ?? 0],["Decisioni riviste",data?.weeklyReview?.reviewedDecisions ?? 0]].map(([label,value])=><div key={label} className="rounded-xl p-3" style={{background:"var(--surface-soft)"}}><div className="text-lg font-semibold tabular-nums">{value}</div><div className="text-[10px]" style={{color:"var(--text-muted)"}}>{label}</div></div>)}
        </div>
        {data?.weeklyReview?.routineRate !== null && data?.weeklyReview?.routineRate !== undefined && <div className="mt-3"><div className="flex justify-between text-[10px]"><span>Costanza delle routine</span><strong>{data.weeklyReview.routineRate}%</strong></div><div className="mt-1 h-2 overflow-hidden rounded-full" style={{background:"var(--surface-soft)"}}><div className="h-full" style={{width:data.weeklyReview.routineRate+"%",background:"var(--accent)"}}/></div></div>}
        <div className="mt-3 space-y-2">{data?.weeklyReview?.observations.map((observation,index)=><p key={index} className="text-xs" style={{color:"var(--text-muted)"}}>• {observation}</p>)}</div>
        <div className="mt-3 rounded-2xl border p-3" style={{borderColor:"var(--border)"}}><div className="text-[9px] font-semibold tracking-widest" style={{color:"var(--accent)"}}>SUGGERIMENTO PER LA PROSSIMA SETTIMANA</div><p className="mt-1 text-xs">{data?.weeklyReview?.nextWeekSuggestion}</p></div>
      </section>
    </div>

    <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-3xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between"><div><div className="text-[10px] font-semibold tracking-widest" style={{ color: "var(--accent)" }}>FOCUS DI OGGI</div><h3 className="mt-1 text-lg font-semibold">Le prossime azioni</h3></div><button type="button" onClick={() => setShowTask(v => !v)} className="rounded-xl border px-3 py-2 text-xs" style={{ borderColor: "var(--border)" }}><Plus size={13} className="inline"/> Nuova</button></div>
        {showTask && <form onSubmit={submitTask} className="mt-3 flex gap-2"><input autoFocus value={taskTitle} onChange={e => setTaskTitle(e.target.value)} placeholder="Cosa devi fare?" className={inputClass} style={fieldStyle}/><button className="rounded-xl px-3 text-xs font-semibold text-white" style={{ background: "var(--accent)" }}>Aggiungi</button></form>}
        <div className="mt-4 space-y-2">{data?.tasks.slice(0,7).map(task => <article key={task.id} className="flex items-start gap-3 rounded-2xl border p-3" style={{ borderColor: "var(--border)" }}><button type="button" onClick={() => void mutate("task.update",{id:task.id,status:"COMPLETED"})} aria-label={"Completa "+task.title} className="mt-0.5 rounded-full border p-1" style={{ borderColor: "var(--border)" }}><Check size={12}/></button><div className="min-w-0 flex-1"><div className="text-sm font-medium">{task.title}</div><div className="mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>Priorità {task.priority}/5 {task.estimatedMinutes ? "· "+task.estimatedMinutes+" min" : ""}</div>{(task.overdue||task.carryOver)&&<span className="mt-1 inline-block text-[9px] font-semibold" style={{color:"var(--accent)"}}>{task.overdue?"SCADUTA":"DA RECUPERARE"}</span>}</div><button type="button" title="Sposta a domani" onClick={() => {const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);tomorrow.setHours(9,0,0,0);void mutate("task.update",{id:task.id,scheduledFor:tomorrow.toISOString(),carryOver:true});}} className="rounded-lg p-2" style={{color:"var(--text-muted)"}}><Clock3 size={14}/></button></article>)}{!data?.tasks.length&&<p className="rounded-2xl p-4 text-xs" style={{background:"var(--surface-soft)",color:"var(--text-muted)"}}>Nessuna attività personale aperta. Puoi aggiungere un piccolo passo oppure dedicarti a un obiettivo.</p>}</div>
        {!!data?.projectTasks.length&&<div className="mt-4 border-t pt-3" style={{borderColor:"var(--border)"}}><div className="mb-2 text-[10px] font-semibold tracking-widest" style={{color:"var(--text-muted)"}}>ATTIVITÀ DI PROGETTO DA NON PERDERE</div>{data.projectTasks.slice(0,3).map(task=><div key={task.id} className="flex justify-between gap-2 py-2 text-xs"><span>{task.title} · {task.projectName} · {task.ageDays}g</span><button type="button" onClick={()=>onNavigate("work")} style={{color:"var(--accent)"}}>Apri</button></div>)}</div>}
      </section>

      <section className="rounded-3xl border p-5" style={{background:"var(--card)",borderColor:"var(--border)"}}>
        <div className="flex items-center justify-between"><div><div className="text-[10px] font-semibold tracking-widest" style={{color:"var(--accent)"}}>ROUTINE & ABITUDINI</div><h3 className="mt-1 text-lg font-semibold">Continuità, senza perfezionismo</h3></div><button type="button" onClick={()=>setShowRoutine(v=>!v)} className="rounded-xl border p-2" style={{borderColor:"var(--border)"}}><Plus size={14}/></button></div>
        {showRoutine&&<form onSubmit={submitRoutine} className="mt-3 flex gap-2"><input autoFocus value={routineTitle} onChange={e=>setRoutineTitle(e.target.value)} placeholder="Es. Leggere 15 minuti" className={inputClass} style={fieldStyle}/><select aria-label="Frequenza routine" value={routineCadence} onChange={e=>setRoutineCadence(e.target.value as typeof routineCadence)} className={inputClass} style={fieldStyle}><option value="DAILY">Ogni giorno</option><option value="WEEKDAYS">Lun–Ven</option><option value="WEEKLY">Una volta a settimana</option></select><button className="rounded-xl px-3 text-xs text-white" style={{background:"var(--accent)"}}>Crea</button></form>}
        <div className="mt-4 space-y-2">{data?.routines.map(routine=>{const done=routine.todayLog?.status==="DONE",skipped=routine.todayLog?.status==="SKIPPED",stat=data.routineStats.find(x=>x.id===routine.id);return <article key={routine.id} className="rounded-2xl border p-3" style={{borderColor:"var(--border)"}}><div className="flex justify-between gap-2"><div><div className="text-sm font-medium">{routine.title}</div><div className="mt-1 text-[10px]" style={{color:"var(--text-muted)"}}>{routine.estimatedMinutes} min · {stat?.last7??0}/{routine.targetPerWeek} settimana · {stat?.streak??0} giorni consecutivi</div></div><span className="text-[9px] font-semibold" style={{color:"var(--accent)"}}>{done?"FATTO":skipped?"SALTATO":"DA FARE"}</span></div><div className="mt-3 flex gap-2"><button type="button" disabled={done||!!busy} onClick={()=>void mutate("routine.log",{routineId:routine.id,dayKey:date,status:"DONE"})} className="flex-1 rounded-xl py-2 text-xs font-semibold text-white disabled:opacity-50" style={{background:"var(--accent)"}}>Segna completata</button><button type="button" disabled={done||skipped||!!busy} onClick={()=>void mutate("routine.log",{routineId:routine.id,dayKey:date,status:"SKIPPED"})} className="rounded-xl border px-3 text-xs" style={{borderColor:"var(--border)"}}>Oggi no</button></div></article>})}{!data?.routines.length&&<p className="rounded-2xl p-4 text-xs" style={{background:"var(--surface-soft)",color:"var(--text-muted)"}}>Inizia con una sola abitudine semplice e ripetibile.</p>}</div>
      </section>
    </div>

    <section className="rounded-3xl border p-5" style={{background:"var(--card)",borderColor:"var(--border)"}}>
      <div className="flex flex-wrap justify-between gap-3"><div><div className="text-[10px] font-semibold tracking-widest" style={{color:"var(--accent)"}}>AGENDA & TEMPO</div><h3 className="mt-1 text-lg font-semibold">I tuoi impegni</h3><p className="mt-1 text-xs" style={{color:"var(--text-muted)"}}>Appuntamenti fissi e blocchi di lavoro come vincoli di pianificazione.</p></div><button type="button" onClick={()=>setShowEvent(v=>!v)} className="rounded-xl border px-3 py-2 text-xs" style={{borderColor:"var(--border)"}}><Plus size={13} className="inline"/> Aggiungi</button></div>
      {showEvent&&<form onSubmit={submitEvent} className="mt-3 grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto]"><input value={eventTitle} onChange={e=>setEventTitle(e.target.value)} placeholder="Titolo" className={inputClass} style={fieldStyle}/><input type="datetime-local" value={eventStart} onChange={e=>setEventStart(e.target.value)} className={inputClass} style={fieldStyle}/><input type="datetime-local" value={eventEnd} onChange={e=>setEventEnd(e.target.value)} className={inputClass} style={fieldStyle}/><button className="rounded-xl px-3 text-xs text-white" style={{background:"var(--accent)"}}>Salva</button></form>}
      <div className="mt-4 space-y-2">{data?.events.slice(0,8).map(event=><article key={event.id} className="flex items-center gap-3 rounded-2xl border p-3" style={{borderColor:"var(--border)"}}><div className="w-16 shrink-0 text-xs font-semibold" style={{color:"var(--accent)"}}>{event.allDay?"Tutto il dì":fmtTime(event.startAt,data.timeZone)}</div><div className="min-w-0 flex-1"><div className="text-sm font-medium">{event.title}</div><div className="text-[10px]" style={{color:"var(--text-muted)"}}>{event.isToday?"Oggi":fmtDate(event.startAt,data.timeZone)}{event.location?" · "+event.location:""}</div></div><button type="button" onClick={()=>{if(window.confirm("Eliminare questo impegno?"))void mutate("event.delete",{id:event.id});}} aria-label={"Elimina "+event.title} className="p-2" style={{color:"var(--text-muted)"}}><Trash2 size={13}/></button></article>)}{!data?.events.length&&<p className="text-xs" style={{color:"var(--text-muted)"}}>Nessun impegno nei prossimi giorni.</p>}</div>
    </section>

    <section className="rounded-3xl border p-5" style={{background:"var(--card)",borderColor:"var(--border)"}}>
      <div className="flex flex-wrap justify-between gap-3"><div><div className="text-[10px] font-semibold tracking-widest" style={{color:"var(--accent)"}}>PIANO ADATTIVO</div><h3 className="mt-1 text-lg font-semibold">Una giornata fattibile</h3><p className="mt-1 text-xs" style={{color:"var(--text-muted)"}}>Recupera attività, rispetta gli appuntamenti e considera energia e routine.</p></div><button type="button" onClick={()=>void generatePlan()} disabled={!!busy} className="rounded-xl px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50" style={{background:"var(--accent)"}}><WandSparkles size={14} className="mr-1 inline"/>{busy==="plan.generate"?"Pianifico…":"Genera piano di oggi"}</button></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3"><label className="text-xs">Tempo<select value={minutes} onChange={e=>setMinutes(Number(e.target.value))} className={inputClass+" mt-1"} style={fieldStyle}><option value={120}>2 ore</option><option value={180}>3 ore</option><option value={240}>4 ore</option><option value={300}>5 ore</option><option value={360}>6 ore</option><option value={480}>8 ore</option></select></label><label className="text-xs">Inizio<input type="time" value={startTime} onChange={e=>setStartTime(e.target.value)} className={inputClass+" mt-1"} style={fieldStyle}/></label><label className="text-xs">Energia<select value={energy} onChange={e=>setEnergy(e.target.value)} className={inputClass+" mt-1"} style={fieldStyle}><option value="HIGH">Alta</option><option value="MEDIUM">Media</option><option value="LOW">Bassa</option></select></label></div>
      {data?.dailyPlan?.schedule?.length?<div className="mt-4 space-y-2">{data.dailyPlan.schedule.map((block,index)=><article key={block.kind+block.id+index} className="flex gap-3 rounded-2xl border p-3" style={{borderColor:"var(--border)"}}><div className="w-24 shrink-0 text-xs font-semibold" style={{color:"var(--accent)"}}>{block.start}–{block.end}</div><div className="min-w-0 flex-1"><div className="text-[9px] font-semibold tracking-widest" style={{color:"var(--text-muted)"}}>{block.kind} · {block.durationMinutes?block.durationMinutes+" min":"Impegno"}</div><div className="mt-1 text-sm font-medium">{block.title}</div><p className="mt-1 text-[10px]" style={{color:"var(--text-muted)"}}>{block.reason}</p></div>{block.kind==="PROJECT_TASK"&&<button type="button" onClick={()=>void mutate("projectTask.complete",{id:block.id})} className="self-center rounded-lg border p-2" style={{borderColor:"var(--border)"}} aria-label={"Completa "+block.title}><Check size={14}/></button>}{block.kind==="TASK"&&<button type="button" onClick={()=>void mutate("task.update",{id:block.id,status:"COMPLETED"})} className="self-center rounded-lg border p-2" style={{borderColor:"var(--border)"}} aria-label={"Completa "+block.title}><Check size={14}/></button>}{block.kind==="ROUTINE"&&<button type="button" onClick={()=>void mutate("routine.log",{routineId:block.id,dayKey:date,status:"DONE"})} className="self-center rounded-lg border p-2" style={{borderColor:"var(--border)"}} aria-label={"Completa "+block.title}><Check size={14}/></button>}{block.kind==="DECISION"&&<button type="button" onClick={()=>onNavigate("decisions")} className="self-center rounded-lg border p-2" style={{borderColor:"var(--border)"}} aria-label="Apri diario decisionale"><ArrowRight size={14}/></button>}</article>)}</div>:<p className="mt-4 rounded-2xl p-4 text-xs" style={{background:"var(--surface-soft)",color:"var(--text-muted)"}}>Genera il piano per ottenere una proposta basata sui tuoi dati reali.</p>}
    </section>

    <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-3xl border p-5" style={{background:"var(--card)",borderColor:"var(--border)"}}><div className="flex items-center justify-between"><div><div className="text-[10px] font-semibold tracking-widest" style={{color:"var(--accent)"}}>OBIETTIVI DI VITA</div><h3 className="mt-1 text-lg font-semibold">Direzione, non solo attività</h3></div><button type="button" onClick={()=>setShowGoal(v=>!v)} className="rounded-xl border p-2" style={{borderColor:"var(--border)"}}><Plus size={14}/></button></div>
        {showGoal&&<form onSubmit={submitGoal} className="mt-3 flex gap-2"><input autoFocus value={goalTitle} onChange={e=>setGoalTitle(e.target.value)} placeholder="Un obiettivo importante per te" className={inputClass} style={fieldStyle}/><button className="rounded-xl px-3 text-xs text-white" style={{background:"var(--accent)"}}>Crea</button></form>}
        <div className="mt-4 space-y-3">{data?.goals.map(goal=><article key={goal.id} className="rounded-2xl border p-3" style={{borderColor:"var(--border)"}}><div className="flex justify-between text-sm"><span className="font-medium">{goal.title}</span><span>{goal.progress}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full" style={{background:"var(--surface-soft)"}}><div className="h-full" style={{width:goal.progress+"%",background:"var(--accent)"}}/></div><div className="mt-2 flex justify-between text-[10px]"><span style={{color:"var(--text-muted)"}}>{goal.area}</span><span className="flex gap-2"><button type="button" disabled={goal.progress<=0} onClick={()=>void mutate("goal.update",{id:goal.id,progress:Math.max(0,goal.progress-10),status:"ACTIVE"})}>−10</button><button type="button" disabled={goal.progress>=100} onClick={()=>void mutate("goal.update",{id:goal.id,progress:Math.min(100,goal.progress+10),status:goal.progress+10>=100?"COMPLETED":"ACTIVE"})}>+10</button></span></div></article>)}{!data?.goals.length&&<p className="text-xs" style={{color:"var(--text-muted)"}}>Definisci un obiettivo significativo e misurane i progressi.</p>}</div>
      </section>
      <section className="rounded-3xl border p-5" style={{background:"var(--card)",borderColor:"var(--border)"}}><div className="text-[10px] font-semibold tracking-widest" style={{color:"var(--accent)"}}>DECISIONI & CRESCITA</div><h3 className="mt-1 text-lg font-semibold">Cosa merita attenzione</h3><div className="mt-3 space-y-2">{data?.decisions.slice(0,3).map(item=><article key={item.id} className="rounded-2xl border p-3" style={{borderColor:"var(--border)"}}><div className="text-sm font-medium">{item.title}</div><div className="mt-1 text-[10px]" style={{color:"var(--text-muted)"}}>Fiducia {item.confidence}/5 · {item.reviewAt?fmtDate(item.reviewAt,data.timeZone):"Da rivedere"}</div><p className="mt-2 text-xs" style={{color:"var(--text-muted)"}}>{item.expectedOutcome}</p></article>)}{!data?.decisions.length&&<p className="text-xs" style={{color:"var(--text-muted)"}}>Nessuna decisione in revisione.</p>}</div><div className="mt-4 border-t pt-3" style={{borderColor:"var(--border)"}}><div className="mb-2 flex justify-between"><span className="text-[10px] font-semibold tracking-widest" style={{color:"var(--text-muted)"}}>COMPETENZE DA SVILUPPARE</span><button type="button" onClick={()=>onNavigate("growth")} style={{color:"var(--accent)"}} className="text-[10px]">Apri crescita <ArrowRight size={11} className="inline"/></button></div>{data?.skills.slice(0,4).map(skill=><div key={skill.id} className="flex justify-between py-1.5 text-xs"><span>{skill.name}</span><span style={{color:"var(--text-muted)"}}>{skill.currentLevel}/5 → {skill.targetLevel}/5</span></div>)}</div></section>
    </div>

    <section className="rounded-3xl border p-5" style={{background:"var(--card)",borderColor:"var(--border)"}}><div className="flex justify-between gap-3"><div><div className="text-[10px] font-semibold tracking-widest" style={{color:"var(--accent)"}}>MEMORIA A LUNGO TERMINE</div><h3 className="mt-1 text-lg font-semibold">Ciò che vale la pena ricordare</h3><p className="mt-1 text-xs" style={{color:"var(--text-muted)"}}>Fatti confermati, con provenienza e verifica.</p></div><button type="button" onClick={()=>onNavigate("graph")} className="text-xs font-semibold" style={{color:"var(--accent)"}}>Mappa <ArrowRight size={12} className="inline"/></button></div><div className="mt-4 grid gap-2 md:grid-cols-2">{data?.memories.slice(0,6).map(memory=><article key={memory.id} className="rounded-2xl border p-3" style={{borderColor:"var(--border)"}}><div className="text-[9px] font-semibold tracking-widest" style={{color:"var(--accent)"}}>{memory.propertyKey}</div><p className="mt-1 text-xs">{memory.value}</p><div className="mt-2 text-[10px]" style={{color:"var(--text-muted)"}}>{memory.sourceTitle||"Fonte non specificata"}{memory.lastVerifiedAt?" · verificata "+fmtDate(memory.lastVerifiedAt,data.timeZone):" · verifica non disponibile"}</div></article>)}{!data?.memories.length&&<p className="text-xs" style={{color:"var(--text-muted)"}}>La memoria confermata è ancora vuota: le nuove informazioni vanno verificate prima di diventare fatti persistenti.</p>}</div></section>
    <div className="flex flex-wrap justify-between gap-2 text-[10px]" style={{color:"var(--text-muted)"}}><span>Le modifiche ai tuoi dati richiedono un'azione esplicita.</span><span>{data?"Aggiornato "+new Intl.DateTimeFormat("it-IT",{hour:"2-digit",minute:"2-digit",timeZone:data.timeZone}).format(new Date(data.generatedAt)):""}</span></div>
  </section>;
}
function ListTodoIcon(props: { size?: number; style?: React.CSSProperties }) { return <Target {...props}/>; }
