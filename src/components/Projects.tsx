"use client";
import { useEffect, useState } from "react";
import { Code, CheckCircle, Lightbulb, ListTodo, X, Link2, Network, FileText } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { toast } from "sonner";

const COLUMNS = [
  { id: "IDEA", label: "Idea", icon: Lightbulb, color: "text-yellow-400" },
  { id: "RESEARCH", label: "Research", icon: Code, color: "text-blue-400" },
  { id: "DEVELOPMENT", label: "Development", icon: Code, color: "text-orange-400" },
  { id: "COMPLETED", label: "Completed", icon: CheckCircle, color: "text-emerald-400" }
];

export function Projects() {
  const [items, setItems] = useState<any[]>([]);
  const [activeProject, setActiveProject] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [newTask, setNewTask] = useState("");
  const [smartContext, setSmartContext] = useState<any>({ nodes: [], notes: [] });

  const load = () => fetch("/api/projects").then(r => r.json()).then(d => setItems(d.items || []));
  useEffect(() => { load(); }, []);

  const onDragEnd = async (result: any) => {
    if (!result.destination) return;
    const { draggableId, destination } = result;
    const newStatus = destination.droppableId;
    
    // Aggiornamento ottimistico UI
    setItems(prev => prev.map(p => p.id === draggableId ? { ...p, status: newStatus } : p));
    
    // Salvataggio nel DB
    await fetch("/api/projects", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: draggableId, status: newStatus }) });
    toast.success("Stato progetto aggiornato");
  };

  const openProject = async (p: any) => {
    setActiveProject(p);
    fetch(`/api/tasks?projectId=${p.id}`).then(r => r.json()).then(d => setTasks(d.items || []));
    
    // SMART CONTEXT: Cerca nodi e note collegate al nome del progetto
    const res = await fetch(`/api/search?q=${encodeURIComponent(p.name)}`);
    const searchData = await res.json();
    setSmartContext({ nodes: searchData.nodes || [], notes: searchData.notes || [] });
  };

  const addTask = async () => {
    if (!newTask.trim()) return;
    await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: activeProject.id, title: newTask }) });
    setNewTask(""); 
    fetch(`/api/tasks?projectId=${activeProject.id}`).then(r => r.json()).then(d => setTasks(d.items || []));
  };

  const toggleTask = async (id: string, completed: boolean) => {
    await fetch("/api/tasks", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, completed: !completed }) });
    fetch(`/api/tasks?projectId=${activeProject.id}`).then(r => r.json()).then(d => setTasks(d.items || []));
  };

  return (
    <div className="h-full animate-enter">
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 h-full items-start">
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
        </div>
      </DragDropContext>

      {activeProject && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setActiveProject(null)}>
          <div className="w-full max-w-2xl rounded-xl border shadow-2xl p-6 glass-panel animate-enter max-h-[90vh] overflow-y-auto" style={{ borderColor: "var(--border)" }} onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold flex items-center gap-2"><ListTodo className="text-indigo-500"/> {activeProject.name}</h2>
              <button onClick={() => setActiveProject(null)} className="p-1 hover:bg-zinc-800 rounded"><X size={18}/></button>
            </div>
            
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