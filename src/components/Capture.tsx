"use client";
import { useState, useRef } from "react";
import { Image as ImageIcon, X, Link as LinkIcon } from "lucide-react";
import { toast } from "sonner";

export function Capture() {
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const scrapeUrl = async () => {
    if (!url.trim() || busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/scrape", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: url.trim() }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Estrazione non riuscita.");
      setText(prev => [prev, d.text].filter(Boolean).join("\n\n"));
      toast.success("Testo estratto e aggiunto al contenuto.");
      setUrl("");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore durante l'estrazione."); }
    finally { setBusy(false); }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      toast.error("Usa un'immagine PNG, JPG o WEBP.");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("L'immagine deve essere inferiore a 5 MB.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = event => setImage(event.target?.result as string);
    reader.onerror = () => toast.error("Non è stato possibile leggere l'immagine.");
    reader.readAsDataURL(file);
  };

  const process = async () => {
    if ((!text.trim() && !image) || busy) return;
    setBusy(true); setResult(null);
    try {
      const r = await fetch("/api/capture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, imageBase64: image }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Analisi non riuscita.");
      setResult(data);
      if (!data.items?.length) toast.info("Non ho trovato nuovi elementi da aggiungere.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore durante l'analisi."); }
    finally { setBusy(false); }
  };

  const confirm = async () => {
    if (!result?.items?.length) return;
    setBusy(true);
    try {
      const response = await fetch("/api/capture/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: result.items }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Importazione non riuscita.");
      setResult({ ...result, confirmed: true });
      setText(""); setImage(null); setUrl("");
      toast.success(`${data.count} elementi importati nel grafo.`);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Errore durante l'importazione."); }
    finally { setBusy(false); }
  };

  return (
    <div className="flex flex-col gap-4 max-w-4xl mx-auto">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <LinkIcon size={16} className="absolute left-3 top-3 text-zinc-500" />
          <input value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => e.key === "Enter" && scrapeUrl()} aria-label="URL da analizzare" placeholder="Incolla un link a un articolo (es. Medium, Wikipedia)..." className="w-full pl-9 pr-4 py-2.5 rounded-xl border outline-none text-sm glass-panel" style={{ borderColor: "var(--border)" }} />
        </div>
        <button type="button" onClick={scrapeUrl} disabled={busy || !url.trim()} className="px-4 py-2 rounded-xl text-sm font-medium text-white shadow-sm disabled:opacity-50" style={{ background: "var(--accent)" }}>Estrai Testo</button>
      </div>

      {image && (
        <div className="relative self-start p-2 border rounded-lg bg-[var(--card)]" style={{ borderColor: "var(--border)" }}>
          <img src={image} alt="Upload" className="h-32 object-contain rounded" />
          <button type="button" onClick={() => setImage(null)} aria-label="Rimuovi immagine" className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full"><X size={14}/></button>
        </div>
      )}
      <div className="relative">
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={12000} aria-label="Testo da analizzare" placeholder="Incolla testo o carica un'immagine..." rows={8} className="p-4 pb-10 rounded-xl text-sm w-full border outline-none resize-y" style={{ background: "var(--card)", borderColor: "var(--border)" }} />
        <div className="absolute bottom-4 left-4 text-[10px] tabular-nums" aria-live="polite" style={{ color: "var(--text-muted)" }}>{text.length.toLocaleString("it-IT")} / 12.000 caratteri</div>
        <div className="absolute bottom-4 right-4 flex gap-2">
          <button type="button" onClick={() => fileInput.current?.click()} className="p-2 rounded-lg border bg-zinc-800 text-white hover:bg-zinc-700 flex items-center gap-2 text-xs font-medium"><ImageIcon size={14} /> Foto</button>
        </div>
        <input type="file" accept="image/png,image/jpeg,image/webp" ref={fileInput} onChange={handleFile} className="hidden" />
      </div>
      <button type="button" onClick={process} disabled={busy || (!text.trim() && !image) || text.length > 12000} className="self-start px-6 py-2.5 rounded-lg text-sm font-medium text-white shadow-sm disabled:opacity-50" style={{ background: "var(--accent)" }}>{busy ? "Vision AI in azione..." : "Analizza con AI"}</button>

      {result?.items && (
        <div className="p-6 rounded-xl border shadow-sm glass-panel" style={{ borderColor: "var(--border)" }}>
          <div className="font-bold mb-4">{result.confirmed ? "Importazione Completata" : `Trovati ${result.items.length} elementi:`}</div>
          <ul className="space-y-3">
            {result.items.map((it: any, i: number) => (
              <li key={i} className="text-sm p-3 rounded-lg border" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
                <div className="flex items-center gap-2 mb-1"><span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">{it.type}</span><strong>{it.label}</strong></div>
                <div className="text-xs" style={{ color: "var(--text-muted)" }}>{it.reasoning}</div>
              </li>
            ))}
          </ul>
          {!result.confirmed && <button type="button" onClick={confirm} disabled={busy} className="mt-6 px-4 py-2 rounded-lg text-sm font-medium text-white shadow-sm" style={{ background: "var(--accent)" }}>Conferma e Aggiungi</button>}
        </div>
      )}
    </div>
  );
}