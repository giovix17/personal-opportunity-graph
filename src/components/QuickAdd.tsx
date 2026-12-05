"use client";
import { useState } from "react";
import { X, Zap, Send } from "lucide-react";
import { toast } from "sonner";

export function QuickAdd({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!content.trim() || saving) return;
    setSaving(true);
    try {
      // Salva come Idea nell'incubatore
      const response = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: content.trim() }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Salvataggio non riuscito.");
      toast.success("Idea salvata nell'Incubatore!");
      setContent("");
      onClose();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore nel salvataggio"); }
    finally { setSaving(false); }
  };

  if (!isOpen) return null;

  return (
    <div role="presentation" className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => { if (!saving) onClose(); }} onKeyDown={e => { if (e.key === "Escape" && !saving) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="quick-capture-title" className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden animate-enter" style={{ background: "var(--card)", borderColor: "var(--border)" }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: "var(--border)" }}>
          <h3 id="quick-capture-title" className="font-bold flex items-center gap-2"><Zap size={18} className="text-indigo-500"/> Cattura rapida</h3>
          <button onClick={onClose} disabled={saving} aria-label="Chiudi cattura rapida" className="p-2 hover:bg-zinc-800 rounded-lg disabled:opacity-40"><X size={18}/></button>
        </div>
        <div className="p-4">
          <textarea autoFocus value={content} onChange={e => setContent(e.target.value)} onKeyDown={e => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSave(); } }} placeholder="Scrivi un pensiero, un'idea o incolla un link…" rows={5} maxLength={5000} aria-label="Contenuto da catturare" aria-describedby="quick-capture-hint" className="w-full p-3 rounded-lg border outline-none resize-none text-sm" style={{ background: "var(--bg)", borderColor: "var(--border)" }} />
          <div className="flex flex-wrap justify-between items-center gap-2 mt-4">
            <span id="quick-capture-hint" className="text-xs" style={{ color: "var(--text-muted)" }}>Invio per salvare · Shift + Invio per andare a capo</span>
            <span className="text-[10px] tabular-nums" aria-live="polite" style={{ color: "var(--text-muted)" }}>{content.length.toLocaleString("it-IT")} / 5.000</span>
            <button onClick={handleSave} className="px-4 py-2 rounded-lg font-medium text-white flex items-center gap-2 shadow-sm disabled:opacity-50" disabled={saving || !content.trim()} style={{ background: "var(--accent)" }}>{saving ? "Salvataggio…" : <><Send size={16}/> Salva pensiero</>}</button>
          </div>
        </div>
      </div>
    </div>
  );
}