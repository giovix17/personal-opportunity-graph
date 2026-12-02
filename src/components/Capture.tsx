"use client";
import { useState, useRef } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";

export function Capture() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setText(prev => prev + "\n\n" + content);
      toast.success(`File ${file.name} caricato!`);
    };
    reader.readAsText(file);
  };

  const process = async () => {
    if (!text.trim()) return;
    setBusy(true); setResult(null);
    const r = await fetch("/api/capture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
    const data = await r.json();
    setResult(data); setBusy(false);
  };

  const confirm = async () => {
    if (!result?.items?.length) return;
    await fetch("/api/capture/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: result.items }) });
    setResult({ ...result, confirmed: true }); setText(""); toast.success("Dati importati con successo!");
  };

  return (
    <div className="flex flex-col gap-4 max-w-4xl mx-auto">
      <div className="relative">
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Incolla testo, pensieri, o usa il pulsante in basso per caricare un file .txt, .md o .json..." rows={12} className="p-4 rounded-xl text-sm w-full border outline-none resize-none" style={{ background: "var(--card)", borderColor: "var(--border)" }} />
        <button onClick={() => fileInput.current?.click()} className="absolute bottom-4 right-4 p-2 rounded-lg border bg-zinc-800 text-white hover:bg-zinc-700 shadow-sm flex items-center gap-2 text-xs font-medium">
          <Upload size={14} /> Carica File
        </button>
        <input type="file" accept=".txt,.md,.json" ref={fileInput} onChange={handleFile} className="hidden" />
      </div>
      <button onClick={process} disabled={busy || !text.trim()} className="self-start px-6 py-2.5 rounded-lg text-sm font-medium text-white shadow-sm disabled:opacity-50" style={{ background: "var(--accent)" }}>{busy ? "Analisi in corso..." : "Analizza con AI"}</button>

      {result?.items && (
        <div className="p-6 rounded-xl border shadow-sm" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <div className="font-bold mb-4">{result.confirmed ? "Importazione Completata" : `Trovati ${result.items.length} elementi:`}</div>
          <ul className="space-y-3">
            {result.items.map((it: any, i: number) => (
              <li key={i} className="text-sm p-3 rounded-lg border" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
                <div className="flex items-center gap-2 mb-1"><span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">{it.type}</span><strong>{it.label}</strong></div>
                <div className="text-xs" style={{ color: "var(--text-muted)" }}>{it.reasoning}</div>
              </li>
            ))}
          </ul>
          {!result.confirmed && <button onClick={confirm} className="mt-6 px-4 py-2 rounded-lg text-sm font-medium text-white shadow-sm" style={{ background: "var(--accent)" }}>Conferma e Aggiungi</button>}
        </div>
      )}
    </div>
  );
}