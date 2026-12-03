"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Apple, CalendarDays, Check, Clock3, Plus, Target, Trash2, Utensils } from "lucide-react";
import { toast } from "sonner";

type Entry = { id: string; date: string; meal: string; food: string; grams: number; kcal: number; protein: number; carbs: number; fat: number; createdAt: string };
type Macro = { kcal: number; protein: number; carbs: number; fat: number };
const ACTIVE: Macro = { kcal: 2250, protein: 173, carbs: 258, fat: 57 };
const REST: Macro = { kcal: 2100, protein: 173, carbs: 220, fat: 57 };
const MEALS = [
  { id: "pranzo", label: "Pranzo", share: 30 },
  { id: "merenda", label: "Merenda / pre-workout", share: 18 },
  { id: "cena", label: "Cena", share: 30 },
  { id: "pre-nanna", label: "Pre-nanna", share: 22 },
];
const EMPTY = { meal: "pranzo", food: "", grams: "100", kcal: "", protein: "", carbs: "", fat: "" };
const localDate = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
};
const round = (v: number) => Math.round(v * 10) / 10;
const fmt = (v: number) => Math.round(v).toLocaleString("it-IT");

export function Nutrition() {
  const [date, setDate] = useState(localDate);
  const [activeDay, setActiveDay] = useState(true);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const target = activeDay ? ACTIVE : REST;
  const consumed = useMemo(() => entries.reduce((s, e) => ({
    kcal:s.kcal+e.kcal, protein:s.protein+e.protein, carbs:s.carbs+e.carbs, fat:s.fat+e.fat,
  }), {kcal:0,protein:0,carbs:0,fat:0}), [entries]);
  const left = { kcal:target.kcal-consumed.kcal, protein:target.protein-consumed.protein, carbs:target.carbs-consumed.carbs, fat:target.fat-consumed.fat };
  const pendingMeals = MEALS.filter(m => !entries.some(e => e.meal === m.id));
  const divisor = pendingMeals.length || 1;
  const perMeal = { kcal:Math.max(0,left.kcal)/divisor, protein:Math.max(0,left.protein)/divisor, carbs:Math.max(0,left.carbs)/divisor, fat:Math.max(0,left.fat)/divisor };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/nutrition?date="+date, {cache:"no-store"});
      const b = await r.json();
      if (!r.ok) throw new Error(b.error || "Diario non disponibile.");
      setEntries(b.entries || []);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Errore caricamento diario."); }
    finally { setLoading(false); }
  }, [date]);
  useEffect(() => { void load(); }, [load]);

  const add = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true);
    try {
      const r = await fetch("/api/nutrition", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        date, meal:form.meal, food:form.food, grams:Number(form.grams), kcal:Number(form.kcal),
        protein:Number(form.protein), carbs:Number(form.carbs), fat:Number(form.fat),
      })});
      const b = await r.json();
      if (!r.ok) throw new Error(b.error || "Salvataggio non riuscito.");
      setEntries(v => [...v,b.entry]); setForm(EMPTY); setShowForm(false);
      toast.success("Pasto registrato: il resto della giornata è stato ricalibrato.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Errore salvataggio."); }
    finally { setSaving(false); }
  };
  const remove = async (id: string) => {
    try {
      const r = await fetch("/api/nutrition", {method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});
      const b = await r.json(); if (!r.ok) throw new Error(b.error || "Eliminazione non riuscita.");
      setEntries(v => v.filter(e => e.id !== id)); toast.success("Voce rimossa e macro ricalcolati.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Errore."); }
  };
  const cards = [
    {key:"kcal",label:"Calorie",unit:"kcal",color:"#818cf8"},
    {key:"protein",label:"Proteine",unit:"g",color:"#34d399"},
    {key:"carbs",label:"Carboidrati",unit:"g",color:"#fbbf24"},
    {key:"fat",label:"Grassi",unit:"g",color:"#fb7185"},
  ] as const;

  return <div className="mx-auto max-w-6xl space-y-6 animate-enter">
    <section className="relative overflow-hidden rounded-[28px] border p-5 md:p-7" style={{background:"var(--card)",borderColor:"var(--border)"}}>
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-15 blur-3xl" style={{background:"#34d399"}}/>
      <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div><div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-emerald-500"><Apple size={14}/> Nutrition workspace</div>
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">La tua giornata, in equilibrio.</h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed" style={{color:"var(--text-muted)"}}>Registra ciò che mangi: calorie e macro rimanenti si aggiornano subito. Se a pranzo mangi qualcosa di diverso, il sistema ricalcola il budget dei pasti successivi.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm" style={{borderColor:"var(--border)"}}><CalendarDays size={15}/><input aria-label="Giorno" type="date" value={date} onChange={e=>setDate(e.target.value)} className="bg-transparent outline-none"/></label>
          <button onClick={()=>setActiveDay(true)} className="rounded-xl px-3 py-2 text-xs font-semibold" style={{background:activeDay?"var(--accent)":"var(--surface-soft)",color:activeDay?"white":"var(--text)"}}>Attivo</button>
          <button onClick={()=>setActiveDay(false)} className="rounded-xl px-3 py-2 text-xs font-semibold" style={{background:!activeDay?"var(--accent)":"var(--surface-soft)",color:!activeDay?"white":"var(--text)"}}>Riposo</button>
        </div>
      </div>
    </section>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(card => {
        const used=consumed[card.key], goal=target[card.key], rest=goal-used, pct=Math.min(100,Math.max(0,used/goal*100));
        return <article key={card.key} className="rounded-2xl border p-4" style={{background:"var(--card)",borderColor:"var(--border)"}}>
          <div className="flex items-center justify-between"><span className="text-xs font-semibold" style={{color:"var(--text-muted)"}}>{card.label}</span><span className="h-2 w-2 rounded-full" style={{background:card.color}}/></div>
          <div className="mt-3 flex items-baseline gap-1"><strong className="text-2xl tabular-nums">{fmt(used)}</strong><span className="text-xs" style={{color:"var(--text-muted)"}}>/ {fmt(goal)} {card.unit}</span></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full" style={{background:"var(--surface-soft)"}}><div className="h-full rounded-full transition-all" style={{width:pct+"%",background:card.color}}/></div>
          <p className="mt-2 text-xs" style={{color:rest>=0?"var(--text-muted)":"#fb7185"}}>{rest>=0?fmt(rest)+" "+card.unit+" rimanenti":fmt(Math.abs(rest))+" "+card.unit+" oltre il target"}</p>
        </article>;
      })}
    </section>

    <section className="grid gap-4 lg:grid-cols-2">
      <article className="rounded-2xl border p-5" style={{background:"var(--card)",borderColor:"var(--border)"}}>
        <div className="flex items-center gap-2"><Target size={17} className="text-emerald-500"/><h3 className="font-semibold">Budget del prossimo pasto</h3></div>
        <p className="mt-1 text-xs" style={{color:"var(--text-muted)"}}>Il residuo viene redistribuito tra i pasti non ancora registrati.</p>
        {pendingMeals.length ? <div className="mt-4 grid grid-cols-2 gap-3">{[
          ["Energia",fmt(perMeal.kcal)+" kcal"],["Proteine",fmt(perMeal.protein)+" g"],["Carboidrati",fmt(perMeal.carbs)+" g"],["Grassi",fmt(perMeal.fat)+" g"]
        ].map(([label,value])=><div key={label} className="rounded-xl p-3" style={{background:"var(--surface-soft)"}}><p className="text-[10px]" style={{color:"var(--text-muted)"}}>{label}</p><p className="mt-1 text-lg font-semibold tabular-nums">{value}</p></div>)}</div> : <p className="mt-4 text-sm" style={{color:"var(--text-muted)"}}>Hai registrato tutti i pasti previsti. Puoi comunque aggiungere o correggere alimenti.</p>}
        <div className="mt-4 rounded-xl border p-3 text-xs leading-relaxed" style={{borderColor:"var(--border)"}}><strong className="text-emerald-500">Scelte pratiche:</strong> proteine magre (pollo, tacchino, pesce, skyr), carboidrati (gnocchi, riso, patate, pane, avena), verdure; regola olio e frutta secca in base ai grassi rimasti.</div>
      </article>
      <article className="rounded-2xl border p-5" style={{background:"var(--card)",borderColor:"var(--border)"}}>
        <div className="flex items-center gap-2"><Clock3 size={17} className="text-indigo-400"/><h3 className="font-semibold">Piano dei pasti</h3><Activity size={17} className="ml-auto" style={{color:"var(--text-muted)"}}/></div>
        <div className="mt-4 space-y-2">{MEALS.map(meal=>{const logged=entries.some(e=>e.meal===meal.id);return <div key={meal.id} className="flex items-center justify-between rounded-xl p-3" style={{background:"var(--surface-soft)"}}><div><p className="text-sm font-medium">{meal.label}</p><p className="text-[10px]" style={{color:"var(--text-muted)"}}>{logged ? "Registrato" : "Da pianificare"} · quota indicativa {meal.share}%</p></div>{logged?<Check size={16} className="text-emerald-500"/>:<span className="text-xs" style={{color:"var(--text-muted)"}}>In attesa</span>}</div>})}</div>
      </article>
    </section>

    <section className="rounded-2xl border p-5" style={{background:"var(--card)",borderColor:"var(--border)"}}>
      <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><Utensils size={18} className="text-emerald-500"/><h3 className="font-semibold">Diario alimentare</h3></div><button onClick={()=>setShowForm(v=>!v)} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white" style={{background:"var(--accent)"}}><Plus size={15}/> Aggiungi alimento</button></div>
      <p className="mt-1 text-xs" style={{color:"var(--text-muted)"}}>Inserisci i valori nutrizionali del pasto realmente consumato.</p>
      {showForm && <form onSubmit={add} className="mt-5 grid gap-3 rounded-xl p-4 md:grid-cols-2 xl:grid-cols-4" style={{background:"var(--surface-soft)"}}>
        <label className="text-xs font-medium">Pasto<select value={form.meal} onChange={e=>setForm(v=>({...v,meal:e.target.value}))} className="mt-1 w-full rounded-lg border p-2 text-sm" style={{background:"var(--card)",borderColor:"var(--border)"}}>{["pranzo","merenda","cena","pre-nanna","colazione","altro"].map(v=><option key={v}>{v}</option>)}</select></label>
        <label className="text-xs font-medium">Alimento / piatto<input required value={form.food} onChange={e=>setForm(v=>({...v,food:e.target.value}))} placeholder="Es. pollo e gnocchi" className="mt-1 w-full rounded-lg border p-2 text-sm" style={{background:"var(--card)",borderColor:"var(--border)"}}/></label>
        <label className="text-xs font-medium">Grammatura (g)<input required type="number" min="1" value={form.grams} onChange={e=>setForm(v=>({...v,grams:e.target.value}))} className="mt-1 w-full rounded-lg border p-2 text-sm" style={{background:"var(--card)",borderColor:"var(--border)"}}/></label>
        {(["kcal","protein","carbs","fat"] as const).map(key=><label key={key} className="text-xs font-medium">{({kcal:"Kcal",protein:"Proteine (g)",carbs:"Carboidrati (g)",fat:"Grassi (g)"} as any)[key]}<input required type="number" min="0" step="0.1" value={form[key]} onChange={e=>setForm(v=>({...v,[key]:e.target.value}))} className="mt-1 w-full rounded-lg border p-2 text-sm" style={{background:"var(--card)",borderColor:"var(--border)"}}/></label>)}
        <div className="flex items-end gap-2 xl:col-span-4"><button disabled={saving} className="rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" style={{background:"var(--accent)"}}>{saving?"Salvataggio…":"Registra pasto"}</button><button type="button" onClick={()=>setShowForm(false)} className="rounded-lg border px-4 py-2 text-sm" style={{borderColor:"var(--border)"}}>Annulla</button></div>
      </form>}
      <div className="mt-4 space-y-2">
        {loading?<p className="py-6 text-center text-sm" style={{color:"var(--text-muted)"}}>Caricamento diario…</p>:entries.length===0?<div className="rounded-xl border border-dashed p-7 text-center" style={{borderColor:"var(--border)"}}><Apple size={24} className="mx-auto text-emerald-500"/><p className="mt-2 text-sm font-medium">Nessun pasto registrato oggi</p><p className="mt-1 text-xs" style={{color:"var(--text-muted)"}}>Aggiungi ciò che hai mangiato: il budget si aggiornerà.</p></div>:entries.map(e=><div key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl p-3" style={{background:"var(--surface-soft)"}}><div><p className="text-sm font-semibold">{e.food} <span className="text-xs font-normal capitalize" style={{color:"var(--text-muted)"}}>· {e.meal} · {e.grams} g</span></p><p className="mt-1 text-xs tabular-nums" style={{color:"var(--text-muted)"}}>{fmt(e.kcal)} kcal · P {round(e.protein)} g · C {round(e.carbs)} g · G {round(e.fat)} g</p></div><button onClick={()=>remove(e.id)} aria-label={"Elimina "+e.food} className="rounded-lg p-2 text-red-400"><Trash2 size={15}/></button></div>)}
      </div>
    </section>
    <p className="text-[11px] leading-relaxed" style={{color:"var(--text-muted)"}}>I target sono impostazioni iniziali basate sul piano che hai condiviso, non prescrizioni mediche. I valori dei cibi vanno inseriti da etichetta o banca dati; per alimenti pesati a crudo, usa valori riferiti al peso a crudo. Il target a riposo riduce moderatamente i carboidrati ed è modificabile in seguito.</p>
  </div>;
}
