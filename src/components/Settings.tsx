"use client";
import { Download, Settings as SettingsIcon, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";

export function Settings() {
  const exportData = async () => {
    try {
      const r = await fetch("/api/export");
      if (!r.ok) throw new Error("Esportazione non riuscita");
      const blob = await r.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "pog_backup.json";
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success("Backup scaricato!");
    } catch {
      toast.error("Non è stato possibile creare il backup.");
    }
  };

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6">
      <section className="p-6 rounded-xl border shadow-sm" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <h2 className="font-bold text-lg mb-3 flex items-center gap-2">
          <SettingsIcon size={20} className="text-indigo-500" /> Configurazione AI
        </h2>
        <div className="flex items-start gap-3 p-4 rounded-lg border" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
          <Sparkles size={20} className="mt-0.5 shrink-0 text-indigo-500" />
          <div>
            <p className="font-medium text-sm">Selezione automatica del provider</p>
            <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
              Personal Opportunity Graph seleziona automaticamente il primo provider disponibile tra OpenAI, Google Gemini e Groq, in base alle chiavi configurate sul server. Se un servizio non risponde, prova il successivo. Non devi scegliere manualmente un modello.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 mt-4 text-sm" style={{ color: "var(--text-muted)" }}>
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-emerald-500" />
          <p>Le chiavi API restano nelle variabili d'ambiente del server e non vengono mostrate nell'interfaccia.</p>
        </div>
        <p className="text-xs mt-4" style={{ color: "var(--text-muted)" }}>
          Per configurare i servizi, aggiungi almeno una tra OPENAI_API_KEY, GEMINI_API_KEY e GROQ_API_KEY nelle Environment Variables di Vercel. Non inserire mai le chiavi in questa schermata o nel codice.
        </p>
      </section>

      <section className="p-6 rounded-xl border shadow-sm" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <h2 className="font-bold text-lg mb-3 flex items-center gap-2">
          <Download size={20} className="text-emerald-500" /> Dati e Backup
        </h2>
        <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>
          Scarica una copia JSON dei dati salvati nell'app, così da poterli conservare o ripristinare in futuro.
        </p>
        <button onClick={exportData} className="px-4 py-2 rounded-lg font-medium text-white flex items-center gap-2" style={{ background: "var(--accent)" }}>
          <Download size={16} /> Esporta tutti i dati
        </button>
      </section>
    </div>
  );
}
