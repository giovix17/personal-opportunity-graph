"use client";
import { useState, useEffect, useRef } from "react";
import { Bot, User, Trash2, Mic, MicOff, Volume2 } from "lucide-react";
import { toast } from "sonner";

type Msg = { id?: string; role: "user" | "assistant"; content: string };

export function Chat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("default");
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);

  const load = () => fetch("/api/chat").then(r => r.json()).then(d => setMessages(d.messages || []));
  useEffect(() => { load(); }, []);

  const speak = (text: string) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "it-IT";
    window.speechSynthesis.speak(utterance);
  };

  const startRecording = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return toast.error("Il tuo browser non supporta la dettatura vocale.");
    
    const recognition = new SpeechRecognition();
    recognition.lang = "it-IT";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onstart = () => setIsRecording(true);
    recognition.onresult = (event: any) => { setInput(event.results[0][0].transcript); setIsRecording(false); };
    recognition.onerror = () => setIsRecording(false);
    recognition.onend = () => setIsRecording(false);
    
    recognitionRef.current = recognition;
    recognition.start();
  };

  const send = async () => {
    if (!input.trim()) return;
    setMessages(prev => [...prev, { role: "user", content: input }]);
    setInput(""); setBusy(true);
    const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: input, mode }) });
    const data = await r.json();
    if (data.error) toast.error(data.error);
    else speak(data.content);
    await load(); setBusy(false);
  };

  const clear = async () => {
    if (!confirm("Cancellare tutta la cronologia chat?")) return;
    await fetch("/api/chat", { method: "DELETE" });
    setMessages([]); toast.success("Chat cancellata");
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] gap-4 animate-enter">
      <div className="flex items-center gap-3 p-3 rounded-xl border glass-panel" style={{ borderColor: "var(--border)" }}>
        <span className="text-sm font-medium">Modalità:</span>
        <select value={mode} onChange={e => setMode(e.target.value)} className="px-3 py-1.5 rounded-lg text-sm border outline-none" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
          <option value="default">Assistente Generale</option>
          <option value="socratic">Socratic Mentor</option>
          <option value="analyst">Personal Analyst</option>
          <option value="strategist">Product Strategist</option>
          <option value="advisor">Skill Advisor</option>
        </select>
        <button onClick={clear} className="ml-auto p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"><Trash2 size={18} /></button>
      </div>

      <div className="flex-1 overflow-auto space-y-6 p-6 rounded-xl border glass-panel" style={{ borderColor: "var(--border)" }}>
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-4 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${m.role === "user" ? "bg-indigo-500 text-white" : "bg-zinc-800 text-zinc-300"}`}>
              {m.role === "user" ? <User size={16} /> : <Bot size={16} />}
            </div>
            <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap group relative ${m.role === "user" ? "bg-indigo-500/10 border border-indigo-500/20" : "bg-zinc-800/50 border border-zinc-700/50"}`}>
              {m.content}
              {m.role === "assistant" && (
                <button onClick={() => speak(m.content)} className="absolute -right-10 top-1/2 -translate-y-1/2 p-2 text-zinc-500 hover:text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Volume2 size={16} />
                </button>
              )}
            </div>
          </div>
        ))}
        {busy && <div className="text-sm animate-pulse" style={{ color: "var(--text-muted)" }}>Sto pensando...</div>}
      </div>

      <div className="flex gap-2">
        <button onClick={startRecording} className={`p-3 rounded-xl border shadow-sm flex items-center justify-center transition-colors ${isRecording ? "bg-red-500/20 text-red-500 border-red-500" : "bg-[var(--card)] text-zinc-400 border-[var(--border)] hover:text-white"}`}>
          {isRecording ? <MicOff size={20} /> : <Mic size={20} />}
        </button>
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !busy && send()} placeholder="Scrivi o premi il microfono per parlare..." className="flex-1 px-4 py-3 rounded-xl text-sm border outline-none" style={{ background: "var(--card)", borderColor: "var(--border)" }} />
        <button onClick={send} disabled={busy || !input.trim()} className="px-6 py-3 rounded-xl text-sm font-medium text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>Invia</button>
      </div>
    </div>
  );
}