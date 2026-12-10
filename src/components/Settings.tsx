"use client";
import { useEffect, useState } from "react";
import { ChatGPTArchiveImport } from "@/components/ChatGPTArchiveImport";
import { Download, Settings as SettingsIcon, ShieldCheck, Sparkles, Activity, Loader2, CheckCircle2, XCircle, SlidersHorizontal } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";
import { toast } from "sonner";

type ProviderConfiguration = {
  configured: number;
  providers: Array<{ name: string; models: string[] }>;
  freeOnly: boolean;
  paidFallbackEnabled: boolean;
};

type Diagnostic = {
  configured: number;
  results: Array<{
    provider: string;
    model: string;
    status: "ok" | "error";
    httpStatus?: string;
    message: string;
  }>;
  message?: string;
  paidFallbackEnabled?: boolean;
};

export function Settings() {
  const [checkingAI, setCheckingAI] = useState(false);
  const [diagnostics, setDiagnostics] = useState<Diagnostic | null>(null);
  const [providerConfig, setProviderConfig] = useState<ProviderConfiguration | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/health", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Configurazione AI non disponibile");
        return response.json();
      })
      .then((data) => { if (active) setProviderConfig(data); })
      .catch(() => { if (active) setProviderConfig(null); });
    return () => { active = false; };
  }, []);

  const checkAI = async () => {
    setCheckingAI(true);
    setDiagnostics(null);
    try {
      const response = await fetch("/api/ai/health", { method: "POST", cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Verifica non riuscita");
      setDiagnostics(data);
      const working = data.results?.filter((item: Diagnostic["results"][number]) => item.status === "ok").length || 0;
      if (working) toast.success(`Verifica completata: ${working} modello/i funzionante/i.`);
      else toast.error("Nessun modello AI ha superato il test.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante la verifica AI.");
    } finally {
      setCheckingAI(false);
    }
  };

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
    <div className="workspace-page animate-enter">
      <SectionHeader eyebrow="Preferenze e controllo" title="Impostazioni" description="Gestisci l’assistenza AI, verifica la disponibilità dei provider e conserva una copia dei tuoi dati." icon={<SlidersHorizontal size={20}/>}/>
      <div className="max-w-3xl mx-auto w-full flex flex-col gap-6">
      <ChatGPTArchiveImport />
      <section className="p-6 rounded-xl border shadow-sm" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <h2 className="font-bold text-lg mb-3 flex items-center gap-2">
          <SettingsIcon size={20} className="text-indigo-500" /> Configurazione AI
        </h2>
        <div role="note" className="flex items-start gap-3 p-4 rounded-lg border border-amber-500/30" style={{ background: "color-mix(in srgb, #f59e0b 8%, var(--card))" }}>
          <ShieldCheck size={20} className="mt-0.5 shrink-0 text-amber-500" />
          <div>
            <p className="font-semibold text-sm">Attenzione: elaborazione tramite servizi esterni</p>
            <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
              Quando usi funzioni AI, il testo necessario alla richiesta può essere inviato al provider selezionato. In base alla funzione, può includere note personali, conversazioni importate, progetti, attività, competenze o idee. I provider hanno condizioni di trattamento e conservazione differenti: non inserire dati altamente sensibili e verifica le condizioni del servizio prima di abilitarne l'uso. Il fallback automatico può trasferire la stessa richiesta a un provider diverso.
            </p>
            <p className="text-xs mt-2 font-medium" style={{ color: "var(--text-muted)" }}>
              Il controllo del consenso individuale lato server è ancora da implementare: questa informativa non equivale a un consenso né blocca l'invio dei dati.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 p-4 rounded-lg border mt-4" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
          <Sparkles size={20} className="mt-0.5 shrink-0 text-indigo-500" />
          <div>
            <p className="font-medium text-sm">Selezione automatica del provider</p>
            <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
              Gemini è il provider principale. Se non è disponibile o raggiunge i limiti gratuiti, il sistema prova Groq e poi OpenRouter, usando esclusivamente il routing gratuito. Non esiste un fallback verso API a pagamento.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 mt-4 text-sm" style={{ color: "var(--text-muted)" }}>
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-emerald-500" />
          <p>Le chiavi API restano nelle variabili d'ambiente del server e non vengono mostrate nell'interfaccia.</p>
        </div>
        {providerConfig && (
          <div className="mt-4 rounded-lg border p-3" style={{ borderColor: "var(--border)" }}>
            <p className="text-sm font-medium">{providerConfig.configured} provider gratuiti configurati</p>
            <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
              {providerConfig.providers.length ? providerConfig.providers.map((provider) => `${provider.name} (${provider.models.join(", ")})`).join(" · ") : "Nessun provider configurato."}
            </p>
          </div>
        )}
        <button onClick={checkAI} disabled={checkingAI} className="mt-4 px-4 py-2 rounded-lg font-medium text-white flex items-center gap-2 disabled:opacity-60" style={{ background: "var(--accent)" }}>
          {checkingAI ? <Loader2 size={16} className="animate-spin" /> : <Activity size={16} />}
          {checkingAI ? "Verifica in corso..." : "Verifica i provider AI"}
        </button>
        {diagnostics && (
          <div className="mt-4 rounded-lg border divide-y" style={{ borderColor: "var(--border)" }}>
            <p className="p-3 text-xs" style={{ color: "var(--text-muted)" }}>
              Il test invia una breve richiesta a ciascun provider configurato e consuma una piccola parte delle rispettive quote gratuite. Avvialo solo quando vuoi controllare davvero la generazione.
            </p>
            {diagnostics.configured === 0 && <p className="p-3 text-sm">{diagnostics.message || "Nessun provider configurato."}</p>}
            {diagnostics.results.map((item, index) => (
              <div key={item.provider + item.model + index} className="p-3 flex items-start gap-3">
                {item.status === "ok" ? <CheckCircle2 size={18} className="text-emerald-500 mt-0.5 shrink-0" /> : <XCircle size={18} className="text-red-500 mt-0.5 shrink-0" />}
                <div className="min-w-0">
                  <p className="text-sm font-medium">{item.provider} · {item.model}</p>
                  <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{item.message}{item.httpStatus ? ` (HTTP ${item.httpStatus})` : ""}</p>
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="text-xs mt-4" style={{ color: "var(--text-muted)" }}>
          Le chiavi GEMINI_API_KEY, GROQ_API_KEY e OPENROUTER_API_KEY vanno configurate nelle variabili d’ambiente del servizio che ospita questa app (attualmente Netlify; Vercel solo se usi anche quella distribuzione). OPENAI_API_KEY non viene utilizzata. Il sistema non include provider API a pagamento. Non inserire mai le chiavi in questa schermata o nel codice.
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
    </div>
  );
}
