"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Apple, CalendarDays, Search, Target, Trash2, Utensils, ChefHat, ArrowLeftRight, Save, X, RefreshCw } from "lucide-react";
import { toast } from "sonner";

type Macro = { kcal: number; protein: number; carbs: number; fat: number };
type Food = { id: string; name: string; brand?: string; quantity?: string; per100: Macro; source: string };
type Entry = { id: string; date: string; meal: string; food: string; grams: number; kcal: number; protein: number; carbs: number; fat: number; createdAt: string };
type Ingredient = Food & { grams: number };
type Recipe = { id: string; name: string; ingredients: Ingredient[]; totals: Macro; instructions: string };
const ACTIVE: Macro = { kcal: 2250, protein: 173, carbs: 258, fat: 57 };
const MEALS = [{id:"pranzo",label:"Pranzo"},{id:"merenda",label:"Merenda / pre-workout"},{id:"cena",label:"Cena"},{id:"pre-nanna",label:"Pre-nanna"}];
const localDate = () => { const d=new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"); };
const round = (v:number) => Math.round(v*10)/10;
const fmt = (v:number) => Math.round(v).toLocaleString("it-IT");
const scaleFood = (food:Food, grams:number):Macro => ({kcal:food.per100.kcal*grams/100,protein:food.per100.protein*grams/100,carbs:food.per100.carbs*grams/100,fat:food.per100.fat*grams/100});
const addMacros = (a:Macro,b:Macro):Macro => ({kcal:a.kcal+b.kcal,protein:a.protein+b.protein,carbs:a.carbs+b.carbs,fat:a.fat+b.fat});
const ZERO:Macro = {kcal:0,protein:0,carbs:0,fat:0};

export function Nutrition() {
  const [date,setDate]=useState(localDate);
  const [activeDay,setActiveDay]=useState(true);
  const [entries,setEntries]=useState<Entry[]>([]);
  const [recipes,setRecipes]=useState<Recipe[]>([]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [tab,setTab]=useState<"diary"|"recipes">("diary");
  const [query,setQuery]=useState("");
  const [foods,setFoods]=useState<Food[]>([]);
  const [searching,setSearching]=useState(false);
  const [searchError,setSearchError]=useState("");
  const [selectedFood,setSelectedFood]=useState<Food|null>(null);
  const [grams,setGrams]=useState("100");
  const [meal,setMeal]=useState("pranzo");
  const [manual,setManual]=useState(false);
  const [manualFood,setManualFood]=useState({name:"",grams:"100",kcal:"",protein:"",carbs:"",fat:""});
  const [recipeName,setRecipeName]=useState("");
  const [recipeQuery,setRecipeQuery]=useState("");
  const [recipeFoods,setRecipeFoods]=useState<Food[]>([]);
  const [recipeSearching,setRecipeSearching]=useState(false);
  const [recipeIngredients,setRecipeIngredients]=useState<Ingredient[]>([]);
  const [recipeInstructions,setRecipeInstructions]=useState("");
  const [targets,setTargets]=useState<Macro>(ACTIVE);
  const [editingTargets,setEditingTargets]=useState(false);

  const target=activeDay?targets:{...targets,kcal:Math.max(1500,targets.kcal-150),protein:targets.protein,carbs:Math.max(0,targets.carbs-38),fat:targets.fat};
  const consumed=useMemo(()=>entries.reduce((s,e)=>addMacros(s,{kcal:e.kcal,protein:e.protein,carbs:e.carbs,fat:e.fat}),ZERO),[entries]);
  const left={kcal:target.kcal-consumed.kcal,protein:target.protein-consumed.protein,carbs:target.carbs-consumed.carbs,fat:target.fat-consumed.fat};
  const pendingMeals=MEALS.filter(m=>!entries.some(e=>e.meal===m.id));
  const suggestedBudget={kcal:Math.max(0,left.kcal)/(pendingMeals.length||1),protein:Math.max(0,left.protein)/(pendingMeals.length||1),carbs:Math.max(0,left.carbs)/(pendingMeals.length||1),fat:Math.max(0,left.fat)/(pendingMeals.length||1)};
  const recipeTotals=useMemo(()=>recipeIngredients.reduce((s,i)=>addMacros(s,scaleFood(i,i.grams)),ZERO),[recipeIngredients]);

  const load=useCallback(async()=>{
    setLoading(true);
    try{const r=await fetch("/api/nutrition?date="+date,{cache:"no-store"});const b=await r.json();if(!r.ok)throw new Error(b.error||"Diario non disponibile.");setEntries(b.entries||[]);setRecipes(b.recipes||[]);}
    catch(e){toast.error(e instanceof Error?e.message:"Errore caricamento diario.");}
    finally{setLoading(false);}
  },[date]);
  useEffect(()=>{void load();},[load]);
  useEffect(()=>{
    try{const saved=localStorage.getItem("pog-nutrition-targets");if(saved)setTargets({...ACTIVE,...JSON.parse(saved)});
    }catch{}
  },[date]);
  const searchFoods=async(q:string,forRecipe=false)=>{
    if(q.trim().length<2){if(forRecipe)setRecipeFoods([]);else setFoods([]);return;}
    if(forRecipe)setRecipeSearching(true);else setSearching(true);setSearchError("");
    try{const r=await fetch("/api/nutrition/foods?q="+encodeURIComponent(q.trim()));const b=await r.json();if(!r.ok)throw new Error(b.error||"Ricerca non disponibile.");if(forRecipe)setRecipeFoods(b.foods||[]);else setFoods(b.foods||[]);}
    catch(e){const msg=e instanceof Error?e.message:"Ricerca non riuscita.";setSearchError(msg);toast.error(msg);}
    finally{if(forRecipe)setRecipeSearching(false);else setSearching(false);}
  };
  const selectFood=(food:Food)=>{setSelectedFood(food);setGrams("100");setManual(false);setFoods([]);setQuery(food.name);};
  const saveEntry=async(name:string,g:number,m:Macro)=>{
    setSaving(true);
    try{const r=await fetch("/api/nutrition",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({date,meal,food:name,grams:g,...m})});const b=await r.json();if(!r.ok)throw new Error(b.error||"Salvataggio non riuscito.");
      setEntries(v=>[...v,b.entry]);setSelectedFood(null);setQuery("");setFoods([]);setManualFood({name:"",grams:"100",kcal:"",protein:"",carbs:"",fat:""});toast.success("Registrato: obiettivi e pasti residui aggiornati.");
    }catch(e){toast.error(e instanceof Error?e.message:"Errore salvataggio.");}finally{setSaving(false);}
  };
  const addFood=async()=>{if(!selectedFood)return;const g=Number(grams);if(!Number.isFinite(g)||g<=0){toast.error("Inserisci una grammatura valida.");return;}await saveEntry(selectedFood.name,g,scaleFood(selectedFood,g));};
  const saveManual=async()=>{const g=Number(manualFood.grams),m={kcal:Number(manualFood.kcal),protein:Number(manualFood.protein),carbs:Number(manualFood.carbs),fat:Number(manualFood.fat)};if(!manualFood.name.trim()||!manualFood.grams||g<=0||![manualFood.kcal,manualFood.protein,manualFood.carbs,manualFood.fat].every(v=>v.trim()!=="")||!Object.values(m).every(Number.isFinite)){toast.error("Completa tutti i valori nutrizionali.");return;}await saveEntry(manualFood.name,g,m);setManual(false);};
  const remove=async(id:string)=>{try{const r=await fetch("/api/nutrition",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});const b=await r.json();if(!r.ok)throw new Error(b.error||"Eliminazione non riuscita.");setEntries(v=>v.filter(e=>e.id!==id));toast.success("Voce rimossa: macro ricalcolati.");}catch(e){toast.error(e instanceof Error?e.message:"Errore.");}};
  const addRecipeIngredient=(food:Food)=>{setRecipeIngredients(v=>[...v,{...food,grams:100}]);setRecipeFoods([]);setRecipeQuery("");};
  const saveRecipe=async()=>{if(!recipeName.trim()||!recipeIngredients.length){toast.error("Inserisci nome e almeno un ingrediente.");return;}setSaving(true);try{const r=await fetch("/api/nutrition",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"recipe",name:recipeName,ingredients:recipeIngredients,totals:recipeTotals,instructions:recipeInstructions})});const b=await r.json();if(!r.ok)throw new Error(b.error||"Ricetta non salvata.");setRecipes(v=>[b.recipe,...v]);setRecipeName("");setRecipeIngredients([]);setRecipeInstructions("");toast.success("Ricetta salvata nella tua raccolta.");}catch(e){toast.error(e instanceof Error?e.message:"Errore.");}finally{setSaving(false);}};
  const addRecipeToDiary=async(recipe:Recipe)=>{await saveEntry(recipe.name,recipe.ingredients.reduce((s,i)=>s+i.grams,0),recipe.totals);};
  const deleteRecipe=async(id:string)=>{try{const r=await fetch("/api/nutrition",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,kind:"recipe"})});if(!r.ok)throw new Error("Non è stato possibile eliminare la ricetta.");setRecipes(v=>v.filter(x=>x.id!==id));}catch(e){toast.error(e instanceof Error?e.message:"Errore.");}};
  const saveTargets=()=>{localStorage.setItem("pog-nutrition-targets",JSON.stringify(targets));setEditingTargets(false);toast.success("Obiettivi nutrizionali aggiornati.");};
  const cards=[{key:"kcal",label:"Calorie",unit:"kcal",color:"#818cf8"},{key:"protein",label:"Proteine",unit:"g",color:"#34d399"},{key:"carbs",label:"Carboidrati",unit:"g",color:"#fbbf24"},{key:"fat",label:"Grassi",unit:"g",color:"#fb7185"}] as const;
  const macroLine=(m:Macro)=><span>{fmt(m.kcal)} kcal · P {round(m.protein)} g · C {round(m.carbs)} g · G {round(m.fat)} g</span>;
  const foodResults=(items:Food[],onPick:(f:Food)=>void)=><div className="mt-2 max-h-64 space-y-1 overflow-y-auto rounded-xl border p-2" style={{borderColor:"var(--border)",background:"var(--card)"}}>{items.map(f=><button type="button" key={f.id} onClick={()=>onPick(f)} className="flex w-full items-center justify-between gap-3 rounded-lg p-2 text-left hover:bg-black/5 dark:hover:bg-white/5"><span className="min-w-0"><span className="block truncate text-sm font-medium">{f.name}</span><span className="block text-[10px]" style={{color:"var(--text-muted)"}}>{f.brand||f.source} · per 100 g</span></span><span className="shrink-0 text-right text-xs tabular-nums">{fmt(f.per100.kcal)} kcal<br/><span style={{color:"var(--text-muted)"}}>P {round(f.per100.protein)} · C {round(f.per100.carbs)} · G {round(f.per100.fat)}</span></span></button>)}</div>;

  return <div className="mx-auto max-w-6xl space-y-5 animate-enter">
    <section className="relative overflow-hidden rounded-[28px] border p-5 md:p-7" style={{background:"var(--card)",borderColor:"var(--border)"}}>
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-15 blur-3xl" style={{background:"#34d399"}}/>
      <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between"><div><div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-emerald-500"><Apple size={14}/> Nutrition workspace</div><h2 className="text-2xl font-semibold tracking-tight md:text-3xl">La tua giornata, in equilibrio.</h2><p className="mt-2 max-w-xl text-sm leading-relaxed" style={{color:"var(--text-muted)"}}>Database alimentare, diario e ricette: registra un alimento in pochi secondi e il piano residuo si adatta a quello che hai davvero mangiato.</p></div>
        <div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 rounded-xl border px-3 py-2 text-sm" style={{borderColor:"var(--border)"}}><CalendarDays size={15}/><input aria-label="Giorno" type="date" value={date} onChange={e=>setDate(e.target.value)} className="bg-transparent outline-none"/></label><button onClick={()=>setActiveDay(true)} className="rounded-xl px-3 py-2 text-xs font-semibold" style={{background:activeDay?"var(--accent)":"var(--surface-soft)",color:activeDay?"white":"var(--text)"}}>Attivo</button><button onClick={()=>setActiveDay(false)} className="rounded-xl px-3 py-2 text-xs font-semibold" style={{background:!activeDay?"var(--accent)":"var(--surface-soft)",color:!activeDay?"white":"var(--text)"}}>Riposo</button></div>
      </div>
    </section>
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex gap-2 rounded-xl p-1" style={{background:"var(--surface-soft)"}}><button onClick={()=>setTab("diary")} className="rounded-lg px-4 py-2 text-sm font-semibold" style={{background:tab==="diary"?"var(--card)":"transparent",boxShadow:tab==="diary"?"var(--shadow-soft)":"none"}}>Diario e piano</button><button onClick={()=>setTab("recipes")} className="rounded-lg px-4 py-2 text-sm font-semibold" style={{background:tab==="recipes"?"var(--card)":"transparent",boxShadow:tab==="recipes"?"var(--shadow-soft)":"none"}}>Ricette e sostituzioni</button></div><button onClick={()=>setEditingTargets(v=>!v)} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium" style={{borderColor:"var(--border)"}}><Target size={14}/> Personalizza target</button></div>
    {editingTargets&&<section className="rounded-2xl border p-4" style={{background:"var(--card)",borderColor:"var(--border)"}}><h3 className="font-semibold">Obiettivi giorno attivo</h3><div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">{(["kcal","protein","carbs","fat"] as const).map(k=><label key={k} className="text-xs capitalize">{({kcal:"Calorie (kcal)",protein:"Proteine (g)",carbs:"Carboidrati (g)",fat:"Grassi (g)"} as any)[k]}<input type="number" min="0" value={targets[k]} onChange={e=>setTargets(v=>({...v,[k]:Number(e.target.value)}))} className="mt-1 w-full rounded-lg border p-2" style={{background:"var(--surface-soft)",borderColor:"var(--border)"}}/></label>)}</div><div className="mt-3 flex gap-2"><button onClick={saveTargets} className="rounded-lg px-4 py-2 text-xs font-semibold text-white" style={{background:"var(--accent)"}}>Salva target</button><button onClick={()=>{setTargets(ACTIVE);localStorage.setItem("pog-nutrition-targets",JSON.stringify(ACTIVE));setEditingTargets(false);}} className="rounded-lg border px-4 py-2 text-xs" style={{borderColor:"var(--border)"}}>Ripristina</button></div></section>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(card=>{const used=consumed[card.key],goal=target[card.key],rest=goal-used,pct=Math.min(100,Math.max(0,used/Math.max(1,goal)*100));return <article key={card.key} className="rounded-2xl border p-4" style={{background:"var(--card)",borderColor:"var(--border)"}}><div className="flex items-center justify-between"><span className="text-xs font-semibold" style={{color:"var(--text-muted)"}}>{card.label}</span><span className="h-2 w-2 rounded-full" style={{background:card.color}}/></div><div className="mt-3 flex items-baseline gap-1"><strong className="text-2xl tabular-nums">{fmt(used)}</strong><span className="text-xs" style={{color:"var(--text-muted)"}}>/ {fmt(goal)} {card.unit}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full" style={{background:"var(--surface-soft)"}}><div className="h-full rounded-full transition-all" style={{width:pct+"%",background:card.color}}/></div><p className="mt-2 text-xs" style={{color:rest>=0?"var(--text-muted)":"#fb7185"}}>{rest>=0?fmt(rest)+" "+card.unit+" rimanenti":fmt(Math.abs(rest))+" "+card.unit+" oltre il target"}</p></article>})}</section>

    {tab==="diary"?<>
      <section className="grid gap-4 lg:grid-cols-[1.25fr_.75fr]">
        <article className="rounded-2xl border p-5" style={{background:"var(--card)",borderColor:"var(--border)"}}><div className="flex items-center gap-2"><Target size={17} className="text-emerald-500"/><h3 className="font-semibold">Ricalibrazione dei pasti successivi</h3></div><p className="mt-1 text-xs" style={{color:"var(--text-muted)"}}>Il residuo si aggiorna automaticamente dopo ogni alimento registrato o rimosso.</p><div className="mt-4 grid grid-cols-2 gap-3">{[["Energia",fmt(left.kcal)+" kcal"],["Proteine",round(left.protein)+" g"],["Carboidrati",round(left.carbs)+" g"],["Grassi",round(left.fat)+" g"]].map(([l,v])=><div key={l} className="rounded-xl p-3" style={{background:"var(--surface-soft)"}}><p className="text-[10px]" style={{color:"var(--text-muted)"}}>{l} ancora disponibili</p><p className="mt-1 text-lg font-semibold tabular-nums">{v}</p></div>)}</div><div className="mt-4 rounded-xl border p-3" style={{borderColor:"var(--border)"}}><p className="text-xs font-semibold">Budget medio per ciascun pasto ancora da registrare</p><p className="mt-1 text-sm tabular-nums">{macroLine(suggestedBudget)}</p><p className="mt-1 text-[10px]" style={{color:"var(--text-muted)"}}>Distribuzione indicativa, non un vincolo: se hai già pranzato, il residuo guiderà soprattutto cena e pre-nanna.</p></div></article>
      </section>
      <section className="rounded-2xl border p-5" style={{background:"var(--card)",borderColor:"var(--border)"}}><div className="flex items-center gap-2"><Apple size={18} className="text-emerald-500"/><h3 className="font-semibold">La tua raccolta di ricette</h3></div>{recipes.length===0?<p className="mt-4 rounded-xl border border-dashed p-6 text-center text-sm" style={{borderColor:"var(--border)",color:"var(--text-muted)"}}>Non hai ancora salvato ricette. Creane una qui sopra: rimarrà disponibile anche nei prossimi giorni.</p>:<div className="mt-4 grid gap-3 md:grid-cols-2">{recipes.map(r=><article key={r.id} className="rounded-xl border p-4" style={{borderColor:"var(--border)"}}><div className="flex items-start justify-between gap-2"><div><h4 className="font-semibold">{r.name}</h4><p className="mt-1 text-xs tabular-nums" style={{color:"var(--text-muted)"}}>{macroLine(r.totals)}</p></div><button onClick={()=>void deleteRecipe(r.id)} aria-label="Elimina ricetta" className="text-red-400"><Trash2 size={15}/></button></div><p className="mt-3 text-xs" style={{color:"var(--text-muted)"}}>{r.ingredients.map(i=>i.grams+" g "+i.name).join(" · ")}</p>{r.instructions&&<p className="mt-2 text-xs leading-relaxed">{r.instructions}</p>}<button onClick={()=>void addRecipeToDiary(r)} className="mt-3 rounded-lg px-3 py-2 text-xs font-semibold text-white" style={{background:"var(--accent)"}}>Aggiungi al diario</button></article>)}</div>}</section>
    </>}
    <p className="text-[10px] leading-relaxed" style={{color:"var(--text-muted)"}}>Target iniziali: 2.250 kcal nei giorni attivi, proteine 173 g, carboidrati 258 g, grassi 57 g; giorno di riposo con riduzione moderata di calorie e carboidrati. Sono valori di partenza da verificare e personalizzare, non prescrizioni mediche. I valori del database sono stime medie generiche: possono variare per marca, taglio e stato crudo/cotto. Per alimenti confezionati, fai riferimento all’etichetta. L'app calcola i macro sui dati inseriti, non misura direttamente ciò che mangi.</p>
  </div>;
}
