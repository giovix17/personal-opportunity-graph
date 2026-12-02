"use client";
import { useEffect, useState } from "react";
import { Code, CheckCircle, Lightbulb, ListTodo, X } from "lucide-react";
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

  const load = () => fetch("/api/projects").then(r => r.json()).then(d => setItems(d.items || []));
  useEffect(() => { load(); }, []);

  const loadTasks = (projectId: string) => {
    fetch(`/api/tasks?projectId=${projectId}`).then(r => r.json()).then(d => setTasks(d.items || []));
  };

  const openProject = (p: any) => {
    setActiveProject(p);
    loadTasks(p.id);
  };

  const updateStatus = async (id: string, status: string) => {
    await fetch("/api/projects", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
    load(); toast.success("Stato aggiornato");
  };

  const addTask = async () => {
    if (!newTask.trim()) return;
    await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: activeProject.id, title: newTask }) });
    setNewTask(""); loadTasks(activeProject.id);
  };

  const toggleTask = async (id: string, completed: boolean) => {
    await fetch("/api/tasks", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, completed: !completed }) });
    loadTasks(activeProject.id);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 h-full items-start animate-enter">
      {COLUMNS.map(col => {
        const Icon = col.icon;
        const colProjects = items.filter(p => p.status === col.id || (col.id === "IDEA" && !COLUMNS.find(c => c.id === p.status)));
        return (
          <div key={col.id} className="rounded-xl border flex flex-col gap-3 p-3 h-full glass-panel" style={{ borderColor: "var(--border)", minHeight: "500px" }}>
            <h3 className="font-bold flex items-center gap-2 px-1 text-sm"><Icon size={16} className={col.color}/> {col.label} ({colProjects.length})</h3>
            {colProjects.map(p => (
              <div key={p.id} className="p-4 rounded-lg border shadow-sm cursor-pointer hover:shadow-md transition-all" style={{ background: "var(--card)", borderColor: "var(--border)" }} onClick={() => openProject(p)}>
                <div className="font-semibold text-sm mb-1">{p.name}</div>
                <div className="text-xs mb-3 line-clamp-2" style={{ color: "var(--text-muted)" }}>{p.description}</div>
                <select value={p.status} onClick={e => e.stopPropagation()} onChange={(e) => updateStatus(p.id, e.target.value)} className="w-full text-xs font-semibold px-2 py-1.5 rounded border outline-none cursor-pointer" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
                  {COLUMNS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
            ))}
          </div>
        );
      })}

      {activeProject && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setActiveProject(null)}>
          <div className="w-full max-w-lg rounded-xl border shadow-2xl p-6 glass-panel animate-enter" style={{ borderColor: "var(--border)" }} onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold flex items-center gap-2"><ListTodo className="text-indigo-500"/> {activeProject.name}</h2>
              <button onClick={() => setActiveProject(null)} className="p-1 hover:bg-zinc-800 rounded"><X size={18}/></button>
            </div>
            
            <div className="flex gap-2 mb-6">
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
              {tasks.length === 0 && <div className="text-sm text-center py-4" style={{ color: "var(--text-muted)" }}>Nessuna attività. Aggiungi la prima!</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}