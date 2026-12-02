"use client";
import { useState } from "react";
import { X, Zap, Send } from "lucide-react";
import { toast } from "sonner";

export function QuickAdd({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [content, setContent] = useState("");

  const handleSave = async () => {
    if (!content.trim()) return;
    try {
      // Salva come Idea nell'incubatore
      await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content }) });
      toast.success("Idea salvata nell'Incubatore!");
      setContent("");
      onClose();
    } catch { toast.error("Errore nel salvataggio"); }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-xl border shadow-2xl overflow-hidden animate-enter" style={{ background: "var(--card)", borderColor: "var(--border)" }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: "var(--border)" }}>
          <h3 className="font-bold flex items-center gap-2"><Zap size={18} className="text-indigo-500"/> Quick Add</h3>
          <button onClick={onClose} className="p-1 hover:bg-zinc-800 rounded"><X size={18}/></button>
        </div>
        <div className="p-4">
          <textarea autoFocus value={content} onChange={e => setContent(e.target.value)} onKeyDown={e => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSave(); } }} placeholder="Scarica un pensiero, un'idea, un link..." rows={5} className="w-full p-3 rounded-lg border outline-none resize-none text-sm" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
          <div className="flex justify-between items-center mt-4">
            <span className="text-xs" style={{ color: "var(--text-muted)" }}>Premi Invio per salvare</span>
            <button onClick={handleSave} className="px-4 py-2 rounded-lg font-medium text-white flex items-center gap-2 shadow-sm" style={{ background: "var(--accent)" }}><Send size={16}/> Salva Idea</button>
          </div>
        </div>
      </div>
    </div>
  );
}