"use client";
import { useState, useEffect } from "react";
import { Settings as SettingsIcon, Save, Download } from "lucide-react";
import { toast } from "sonner";

export function Settings() {
  const [model, setModel] = useState("gemini-3.5-flash-lite");

  useEffect(() => {
    const saved = localStorage.getItem("ai_model");
    if (saved) setModel(saved);
  }, []);

  const saveSettings = () => {
    localStorage.setItem("ai_model", model);
    toast.success("Impostazioni salvate! Ricarica la pagina per applicare.");
  };

  const exportData = async () => {
    try {
      const r = await fetch("/api/export");
      if (!r.ok) throw new Error("Esportazione non riuscita");
      const blob = await r.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "pog_backup.json"; a.click();
      window.URL.revokeObjectURL(url);
      toast.success("Backup scaricato!");
    } catch {
      toast.error("Non è stato possibile creare il backup.");
    }
  };

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6">
      <div className="p-6 rounded-xl border shadow-sm" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <h2 className="font-bold text-lg mb-4 flex items-center gap-2"><SettingsIcon size={20} className="text-indigo-500"/> Configurazione AI</h2>
        <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>Seleziona il modello che l'app deve usare per le analisi. I modelli più leggeri sono consigliati per operazioni rapide; la disponibilità dipende dalle API configurate.</p>
        <div className="flex gap-3">
          <select value={model} onChange={e => setModel(e.target.value)} className="flex-1 px-4 py-2 rounded-lg border outline-none" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
            <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite</option>
            <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite</option>
            <option value="gemini-3.8-flash">Gemini 3.8 Flash</option>
            <option value="gemini-4-hydrogen">Gemini 4 Hydrogen</option>
          </select>
          <button onClick={saveSettings} className="px-4 py-2 rounded-lg font-medium text-white flex items-center gap-2" style={{ background: "var(--accent)" }}><Save size={16}/> Salva</button>
        </div>
      </div>
      <div className="p-6 rounded-xl border shadow-sm" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <h2 className="font-bold text-lg mb-4 flex items-center gap-2"><Download size={20} className="text-emerald-500"/> Dati e Backup</h2>
        <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>Scarica un file JSON contenente tutti i tuoi nodi, opportunità, progetti e note.</p>
        <button onClick={exportData} className="px-4 py-2 rounded-lg font-medium text-white flex items-center gap-2" style={{ background: "var(--accent)" }}><Download size={16}/> Esporta Tutti i Dati</button>
      </div>
    </div>
  );
}
