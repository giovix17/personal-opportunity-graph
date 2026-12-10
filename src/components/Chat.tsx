"use client";
import { useState, useEffect, useRef } from "react";
import { Bot, User, Trash2, Mic, MicOff, Volume2, Square, MessageSquare } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";
import { toast } from "sonner";

type Msg = { id?: string; role: "user" | "assistant"; content: string };

function isNetlifyPreview() {
  return typeof window !== "undefined" && window.location.hostname.endsWith(".netlify.app") && window.location.hostname.includes("--");
}

function previewReply(message: string) {
  const value = message.toLocaleLowerCase("it");
  if (/attivit|compit|task|fare oggi/.test(value)) return "In questa demo partirei da una sola attività concreta: definisci il risultato, riducilo a un passo da 25–45 minuti e scegli quando farlo. Puoi poi registrarlo nella sezione “Le prossime azioni”.";
  if (/esame|studiare|studio|tesi/.test(value)) return "Per lo studio, prova un blocco breve e verificabile: 5 minuti per preparare il materiale, 25 minuti di lavoro attivo e 5 minuti per annotare cosa ricordi senza guardare gli appunti. La demo non accede ai tuoi materiali.";
  if (/obiettivo|progresso|routine|abitudin/.test(value)) return "Un obiettivo funziona meglio se è misurabile e collegato a un comportamento ripetibile. Scegli una versione minima sostenibile e registrala nel Centro di comando.";
  if (/decision|scegliere|decidere/.test(value)) return "Per chiarire una decisione, separa: opzioni reali, criteri importanti, conseguenze reversibili e irreversibili, e un momento in cui verificare l'esito. Puoi aprire il diario decisionale dalla navigazione.";
  return "Questa è una risposta dimostrativa locale: non sto usando un modello AI né leggendo dati personali. Posso aiutarti a trasformare la richiesta in un prossimo passo concreto; prova anche le azioni simulate nel Centro di comando.";
}

export function Chat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [mode, setMode] = useState("life_assistant");
  const [isRecording, setIsRecording] = useState(false);
  const [speechAvailable, setSpeechAvailable] = useState(false);
  const recognitionRef = useRef<any>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    if (isNetlifyPreview()) {
      setPreviewMode(true);
      setMessages([{ role: "assistant", content: "Benvenuto nella chat dimostrativa. Puoi provare le conversazioni senza inviare messaggi a servizi AI o leggere la cronologia personale." }]);
      return;
    }
    try {
      const response = await fetch("/api/chat", { cache: "no-store" });
      if (!response.ok) throw new Error("Impossibile caricare la cronologia");
      const data = await response.json();
      setMessages(Array.isArray(data.messages) ? data.messages : []);
    } catch {
      toast.error("Non è stato possibile caricare la chat.");
    }
  };

  useEffect(() => {
    void load();
    setSpeechAvailable(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      recognitionRef.current?.abort?.();
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  const speak = (text: string) => {
    if (!("speechSynthesis" in window)) {
      toast.error("La lettura vocale non è supportata da questo browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "it-IT";
    window.speechSynthesis.speak(utterance);
  };

  const startRecording = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return toast.error("Il tuo browser non supporta la dettatura vocale.");
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = "it-IT";
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onstart = () => setIsRecording(true);
      recognition.onresult = (event: any) => setInput(event.results?.[0]?.[0]?.transcript || "");
      recognition.onerror = () => toast.error("Dettatura interrotta. Riprova.");
      recognition.onend = () => setIsRecording(false);
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsRecording(false);
      toast.error("Non è stato possibile avviare il microfono.");
    }
  };

  const send = async () => {
    const content = input.trim();
    if (!content || busy) return;
    if (content.length > 6000) return toast.error("Il messaggio è troppo lungo (massimo 6.000 caratteri).");
    if (previewMode || isNetlifyPreview()) {
      setPreviewMode(true);
      setMessages(prev => [...prev, { role: "user", content }, { role: "assistant", content: previewReply(content) }]);
      setInput("");
      return;
    }
    setMessages(prev => [...prev, { role: "user", content }]);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, mode }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "La risposta AI non è disponibile.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore durante l'invio del messaggio.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (!confirm("Cancellare tutta la cronologia chat?")) return;
    if (previewMode || isNetlifyPreview()) {
      setMessages([{ role: "assistant", content: "Chat demo azzerata. Scrivi un nuovo messaggio per continuare la prova." }]);
      toast.success("Conversazione dimostrativa azzerata.");
      return;
    }
    try {
      const response = await fetch("/api/chat", { method: "DELETE" });
      if (!response.ok) throw new Error();
      setMessages([]);
      if (speechAvailable) window.speechSynthesis.cancel();
      toast.success("Chat cancellata");
    } catch {
      toast.error("Non è stato possibile cancellare la chat.");
    }
  };

  return (
    <div className="workspace-page animate-enter">
      <SectionHeader eyebrow="Il tuo compagno di percorso" title="Assistente personale" description="Un assistente che collega ciò che stai vivendo ai tuoi obiettivi, alle decisioni e alle attività. Ti aiuta a fare chiarezza e a scegliere il prossimo passo." icon={<MessageSquare size={20}/>}/>
      <div className="chat-workspace flex flex-col gap-4">
      {previewMode && <div role="status" className="rounded-xl border p-3 text-xs" style={{ borderColor: "var(--border)", background: "var(--surface-soft)" }}><strong>Chat demo locale.</strong> Risposte predefinite, nessuna chiamata AI, nessuna lettura della cronologia Neon e nessun salvataggio.</div>}
      <div className="flex items-center gap-3 p-3 rounded-xl border glass-panel" style={{ borderColor: "var(--border)" }}>
        <span className="text-sm font-medium">Modalità:</span>
        <select value={mode} onChange={e => setMode(e.target.value)} className="px-3 py-1.5 rounded-lg text-sm border outline-none" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
          <option value="life_assistant">Assistente di vita personale</option>
          <option value="default">Assistente generale</option>
          <option value="socratic">Mentore socratico</option>
          <option value="analyst">Analista personale</option>
          <option value="strategist">Strategia di prodotto</option>
          <option value="advisor">Consulente competenze</option>
          <option value="curator">Curatore della conoscenza</option>
          <option value="researcher">Ricercatore di mercato</option>
          <option value="project_manager">Project manager</option>
          <option value="learning_coach">Learning coach</option>
        </select>
        <button onClick={clear} aria-label="Cancella cronologia" title="Cancella cronologia" className="ml-auto p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"><Trash2 size={18} /></button>
      </div>

      <div aria-live="polite" className="flex-1 overflow-auto space-y-6 p-4 sm:p-6 rounded-xl border glass-panel" style={{ borderColor: "var(--border)" }}>
        {messages.length === 0 && !busy && (
          <div className="h-full min-h-40 flex flex-col items-center justify-center text-center gap-2" style={{ color: "var(--text-muted)" }}>
            <Bot size={30} />
            <p className="font-medium">Da dove vuoi iniziare?</p>
            <p className="text-sm">Parliamo di ciò che conta: organizzare la giornata, studiare, decidere, affrontare un problema o capire il prossimo passo.</p>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={m.id || i} className={`flex gap-3 sm:gap-4 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${m.role === "user" ? "bg-indigo-500 text-white" : "bg-zinc-800 text-zinc-300"}`}>
              {m.role === "user" ? <User size={16} /> : <Bot size={16} />}
            </div>
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap break-words group relative ${m.role === "user" ? "bg-indigo-500/10 border border-indigo-500/20" : "bg-zinc-800/50 border border-zinc-700/50"}`}>
              {m.content}
              {m.role === "assistant" && speechAvailable && (
                <button onClick={() => speak(m.content)} aria-label="Leggi risposta" title="Leggi risposta" className="absolute -right-10 top-1/2 -translate-y-1/2 p-2 text-zinc-500 hover:text-indigo-400 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity">
                  <Volume2 size={16} />
                </button>
              )}
            </div>
          </div>
        ))}
        {busy && <div className="text-sm animate-pulse" style={{ color: "var(--text-muted)" }}>Sto elaborando la risposta…</div>}
        <div ref={endRef} />
      </div>

      <div className="flex gap-2">
        <button onClick={isRecording ? () => recognitionRef.current?.stop?.() : startRecording} aria-label={isRecording ? "Interrompi dettatura" : "Detta un messaggio"} title={isRecording ? "Interrompi dettatura" : "Detta un messaggio"} className={`p-3 rounded-xl border shadow-sm flex items-center justify-center transition-colors ${isRecording ? "bg-red-500/20 text-red-500 border-red-500" : "bg-[var(--card)] text-zinc-400 border-[var(--border)] hover:text-indigo-400"}`}>
          {isRecording ? <MicOff size={20} /> : <Mic size={20} />}
        </button>
        <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && !e.shiftKey && !busy && send()} maxLength={6000} placeholder="Scrivi o detta un messaggio…" aria-label="Messaggio" className="min-w-0 flex-1 px-4 py-3 rounded-xl text-sm border outline-none" style={{ background: "var(--card)", borderColor: "var(--border)" }} />
        <button onClick={send} disabled={busy || !input.trim()} className="px-5 py-3 rounded-xl text-sm font-medium text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>{busy ? "…" : "Invia"}</button>
      </div>
      </div>
    </div>
  );
}
