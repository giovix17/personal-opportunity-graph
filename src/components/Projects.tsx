"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Code, CheckCircle, Lightbulb, ListTodo, X, Link2, Network, FileText } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { toast } from "sonner";

const COLUMNS = [
  { id: "IDEA", label: "Idea", icon: Lightbulb, color: "text-yellow-400" },
  { id: "RESEARCH", label: "Research", icon: Code, color: "text-blue-400" },
  { id: "DEVELOPMENT", label: "Development", icon: Code, color: "text-orange-400" },
  { id: "COMPLETED", label: "Completed", icon: CheckCircle, color: "text-emerald-400" }
];

export function Projects({ focusProjectId }: { focusProjectId?: string }) {
  const [items, setItems] = useState<any[]>([]);
  const [activeProject, setActiveProject] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [newTask, setNewTask] = useState("");
  const [planBusy, setPlanBusy] = useState(false);
  const [smartContext, setSmartContext] = useState<any>({ nodes: [], notes: [] });
  const projectRequestRef = useRef(0);
  const planRequestRef = useRef(0);
  const activeProjectIdRef = useRef<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastAutoOpenedProjectRef = useRef<string | null>(null);

  const load = async () => {
    try {
      const r = await fetch("/api/projects", { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Progetti non disponibili.");
      setItems(Array.isArray(d.items) ? d.items : []);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore nel caricamento dei progetti."); }
  };
  useEffect(() => { load(); }, []);

  const onDragEnd = async (result: any) => {
    if (!result.destination) return;
    const { draggableId, destination } = result;
    const newStatus = destination.droppableId;
    
    // Aggiornamento ottimistico UI
    setItems(prev => prev.map(p => p.id === draggableId ? { ...p, status: newStatus } : p));
    
    try {
      const response = await fetch("/api/projects", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: draggableId, status: newStatus }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Non è stato possibile aggiornare il progetto.");
      toast.success("Stato progetto aggiornato.");
    } catch {
      setItems(prev => prev.map(p => p.id === draggableId ? { ...p, status: result.source.droppableId } : p));
      toast.error("Non è stato possibile aggiornare il progetto.");
    }
  };

  const openProject = async (p: any) => {
    const requestId = ++projectRequestRef.current;
    activeProjectIdRef.current = p.id;
    planRequestRef.current += 1;
    setPlanBusy(false);
    setActiveProject(p);
    setTasks([]);
    setSmartContext({ nodes: [], notes: [] });
    try {
      const [taskResult, searchResult] = await Promise.allSettled([
        fetch(`/api/tasks?projectId=${encodeURIComponent(p.id)}`),
        fetch(`/api/search?q=${encodeURIComponent(p.name)}`),
      ]);
      if (requestId !== projectRequestRef.current || activeProjectIdRef.current !== p.id) return;
      if (taskResult.status === "rejected") throw taskResult.reason;
      const taskResponse = taskResult.value;
      const taskData = await taskResponse.json();
      if (!taskResponse.ok) throw new Error(taskData.error || "Attività non disponibili.");

      let searchData: any = {};
      let searchAvailable = false;
      if (searchResult.status === "fulfilled" && searchResult.value.ok) {
        try {
          searchData = await searchResult.value.json();
          searchAvailable = true;
        } catch {
          searchAvailable = false;
        }
      }
      if (requestId !== projectRequestRef.current || activeProjectIdRef.current !== p.id) return;
      setTasks(Array.isArray(taskData.items) ? taskData.items : []);
      setSmartContext({
        nodes: searchAvailable && Array.isArray(searchData.nodes) ? searchData.nodes : [],
        notes: searchAvailable && Array.isArray(searchData.notes) ? searchData.notes : [],
      });
      if (!searchAvailable) toast.info("Attività caricate; il contesto correlato non è disponibile al momento.");
    } catch (error) {
      if (requestId === projectRequestRef.current && activeProjectIdRef.current === p.id) {
        toast.error(error instanceof Error ? error.message : "Errore nel caricamento del progetto.");
      }
    }
  };

  useEffect(() => {
    if (!focusProjectId) {
      lastAutoOpenedProjectRef.current = null;
      return;
    }
    if (lastAutoOpenedProjectRef.current === focusProjectId) return;
    setActiveProject(null);
    setTasks([]);
    const target = items.find(project => project.id === focusProjectId);
    if (!target) return;
    lastAutoOpenedProjectRef.current = focusProjectId;
    void openProject(target);
  }, [items, focusProjectId]);

  const generateExecutionPlan = async () => {
    if (!activeProject || planBusy) return;
    const projectId = activeProject.id;
    const requestId = ++planRequestRef.current;
    setPlanBusy(true);
    try {
      const response = await fetch("/api/projects/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Piano non disponibile.");
      if (requestId !== planRequestRef.current || activeProjectIdRef.current !== projectId) return;
      let previous: any = {};
      try { previous = JSON.parse(activeProject.blueprint || "{}"); } catch {}
      setActiveProject((current: any) => current?.id === projectId ? { ...current, blueprint: JSON.stringify({ ...previous, ...data.plan }) } : current);
      setTasks(Array.isArray(data.tasks) ? data.tasks : []);
      toast.success(`Piano operativo creato: ${data.tasksAdded || 0} nuove attività.`);
    } catch (error) {
      if (requestId === planRequestRef.current && activeProjectIdRef.current === projectId) {
        toast.error(error instanceof Error ? error.message : "Errore nella generazione del piano.");
      }
    } finally {
      if (requestId === planRequestRef.current && activeProjectIdRef.current === projectId) setPlanBusy(false);
    }
  };

  const closeProject = useCallback(() => {
    projectRequestRef.current += 1;
    planRequestRef.current += 1;
    activeProjectIdRef.current = null;
    setActiveProject(null);
    setTasks([]);
    setPlanBusy(false);
  }, []);

  useEffect(() => {
    if (!activeProject) return;
    const frame = window.requestAnimationFrame(() => dialogRef.current?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeProject();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])"
      );
      if (!focusable?.length) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeProject?.id, closeProject]);

  const addTask = async () => {
    if (!newTask.trim() || !activeProject) return;
    try {
      const response = await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: activeProject.id, title: newTask }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Attività non creata.");
      setTasks(prev => [...prev, data.task]);
      setNewTask("");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore durante la creazione."); }
  };

  const toggleTask = async (id: string, completed: boolean) => {
    setTasks(prev => prev.map(task => task.id === id ? { ...task, completed: !completed } : task));
    try {
      const response = await fetch("/api/tasks", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, completed: !completed }) });
      if (!response.ok) throw new Error();
    } catch {
      setTasks(prev => prev.map(task => task.id === id ? { ...task, completed } : task));
      toast.error("Non è stato possibile aggiornare l'attività.");
    }
  };

  return (
    <div className="h-full animate-enter">
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="project-board"><div className="project-board-grid grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 h-full items-start">
          {COLUMNS.map(col => {
            const Icon = col.icon;
            const colProjects = items.filter(p => p.status === col.id || (col.id === "IDEA" && !COLUMNS.find(c => c.id === p.status)));
            return (
              <div key={col.id} className="rounded-xl border flex flex-col gap-3 p-3 h-full glass-panel" style={{ borderColor: "var(--border)", minHeight: "500px" }}>
                <h3 className="font-bold flex items-center gap-2 px-1 text-sm"><Icon size={16} className={col.color}/> {col.label} ({colProjects.length})</h3>
                <Droppable droppableId={col.id}>
                  {(provided) => (
                    <div {...provided.droppableProps} ref={provided.innerRef} className="flex flex-col gap-2 flex-1">
                      {colProjects.map((p, index) => (
                        <Draggable key={p.id} draggableId={p.id} index={index}>
                          {(provided) => (
                            <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps} className="p-4 rounded-lg border shadow-sm cursor-pointer hover:shadow-md transition-all" style={{ background: "var(--card)", borderColor: "var(--border)" }} onClick={() => openProject(p)}>
                              <div className="font-semibold text-sm mb-1">{p.name}</div>
                              <div className="text-xs line-clamp-2" style={{ color: "var(--text-muted)" }}>{p.description}</div>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div></div>
      </DragDropContext>

      {activeProject && (
        <div role="presentation" className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={closeProject}>
          <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="project-dialog-title" tabIndex={-1} className="w-full max-w-2xl rounded-xl border shadow-2xl p-6 glass-panel animate-enter max-h-[90vh] overflow-y-auto outline-none" style={{ borderColor: "var(--border)" }} onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 id="project-dialog-title" className="text-xl font-bold flex items-center gap-2"><ListTodo className="text-indigo-500"/> {activeProject.name}</h2>
              <button type="button" onClick={closeProject} aria-label="Chiudi dettagli progetto" className="p-1 hover:bg-zinc-800 rounded"><X size={18}/></button>
            </div>
            
            {activeProject.blueprint && (
              <div className="mb-5 p-4 rounded-lg border" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
                <h3 className="font-semibold text-sm mb-2 flex items-center gap-2"><Code size={15}/> Piano di progetto</h3>
                {(() => {
                  try {
                    const plan = JSON.parse(activeProject.blueprint);
                    return <div className="space-y-2 text-sm">
                      {plan.techStack?.length > 0 && <p><span className="font-medium">Strumenti:</span> {plan.techStack.join(" · ")}</p>}
                      {plan.milestones?.length > 0 && <div><span className="font-medium">Milestone:</span><ol className="list-decimal pl-5 mt-1 space-y-1">{plan.milestones.map((item: string, index: number) => <li key={index}>{item}</li>)}</ol></div>}
                      {plan.risks?.length > 0 && <p className="text-xs" style={{ color: "var(--text-muted)" }}>Rischi da considerare: {plan.risks.join(" · ")}</p>}
                    </div>;
                  } catch { return <p className="text-sm whitespace-pre-wrap">{activeProject.blueprint}</p>; }
                })()}
              </div>
            )}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}>
              <div><div className="text-sm font-semibold">Piano operativo intelligente</div><p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Milestone, piano settimanale, rischi e prima azione concreta.</p></div>
              <button onClick={generateExecutionPlan} disabled={planBusy} className="rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>{planBusy ? "Elaborazione…" : "Genera / aggiorna piano"}</button>
            </div>
            {(() => { try { const plan = JSON.parse(activeProject.blueprint || "{}"); return plan.weeklyPlan?.length ? <div className="mb-5 rounded-xl border p-4" style={{ borderColor: "var(--border)" }}>
              <div className="flex items-center justify-between gap-3 mb-3"><h3 className="text-sm font-semibold">Roadmap di esecuzione</h3><span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{plan.weeklyPlan.length} fasi temporali</span></div>
              <div className="grid gap-2 md:grid-cols-2">{plan.weeklyPlan.map((week: any, index: number) => <div key={index} className="rounded-lg p-3" style={{ background: "var(--surface-soft)" }}><div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent)" }}>Settimana {week.week}</div><div className="mt-1 text-xs font-semibold">{week.focus}</div><ul className="mt-2 list-disc pl-4 text-xs space-y-1" style={{ color: "var(--text-muted)" }}>{week.deliverables?.map((item: string, i: number) => <li key={i}>{item}</li>)}</ul></div>)}</div>
              {plan.firstAction && <div className="mt-3 rounded-lg border p-3 text-xs" style={{ borderColor: "var(--border)" }}><strong>Inizia da qui:</strong> {plan.firstAction}</div>}
              {!!plan.definitionOfDone?.length && <div className="mt-3"><div className="text-xs font-semibold mb-1">Criteri di completamento</div><ul className="list-disc pl-4 text-xs space-y-1" style={{ color: "var(--text-muted)" }}>{plan.definitionOfDone.map((item: string, i: number) => <li key={i}>{item}</li>)}</ul></div>}
            </div> : null; } catch { return null; } })()}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-semibold text-sm mb-3">Task del Progetto</h3>
                <div className="flex gap-2 mb-4">
                  <input value={newTask} onChange={e => setNewTask(e.target.value)} onKeyDown={e => e.key === "Enter" && addTask()} placeholder="Nuova attività..." className="flex-1 px-3 py-2 rounded-lg border outline-none text-sm" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
                  <button onClick={addTask} className="px-4 py-2 rounded-lg text-sm font-medium text-white" style={{ background: "var(--accent)" }}>Aggiungi</button>
                </div>
                <div className="space-y-2 max-h-60 overflow-auto">
                  {tasks.map(t => (
                    <label key={t.id} className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-white/5" style={{ borderColor: "var(--border)" }}>
                      <input type="checkbox" checked={t.completed} onChange={() => toggleTask(t.id, t.completed)} className="w-4 h-4 accent-indigo-500" />
                      <span className={`text-sm ${t.completed ? "line-through opacity-50" : ""}`}>{t.title}</span>
                    </label>
                  ))}
                  {tasks.length === 0 && <div className="text-sm text-center py-4" style={{ color: "var(--text-muted)" }}>Nessuna attività.</div>}
                </div>
              </div>

              <div>
                <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><Link2 size={14}/> Smart Context</h3>
                <div className="space-y-3">
                  {smartContext.nodes.length > 0 && (
                    <div>
                      <div className="text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>Nodi Correlati</div>
                      {smartContext.nodes.map((n: any) => (
                        <div key={n.id} className="text-sm p-2 mb-1 rounded border flex items-center gap-2" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
                          <Network size={12} className="text-indigo-400"/> {n.label}
                        </div>
                      ))}
                    </div>
                  )}
                  {smartContext.notes.length > 0 && (
                    <div>
                      <div className="text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>Note Correlate</div>
                      {smartContext.notes.map((n: any) => (
                        <div key={n.id} className="text-sm p-2 mb-1 rounded border flex items-center gap-2" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
                          <FileText size={12} className="text-emerald-400"/> {n.title}
                        </div>
                      ))}
                    </div>
                  )}
                  {smartContext.nodes.length === 0 && smartContext.notes.length === 0 && (
                    <div className="text-xs" style={{ color: "var(--text-muted)" }}>Nessun elemento correlato trovato nel Grafo o nelle Note.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}