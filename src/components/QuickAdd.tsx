"use client";

import { useEffect, useRef, useState } from "react";
import { X, Zap, Send, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

const DRAFT_KEY = "pis-quick-capture-draft-v1";
const MAX_LENGTH = 5000;

export function QuickAdd({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [draftAvailable, setDraftAvailable] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    try {
      const draft = window.localStorage.getItem(DRAFT_KEY);
      if (draft) setContent(draft.slice(0, MAX_LENGTH));
    } catch {
      setDraftAvailable(false);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      if (content.trim()) window.localStorage.setItem(DRAFT_KEY, content);
      else window.localStorage.removeItem(DRAFT_KEY);
      setDraftAvailable(true);
    } catch {
      setDraftAvailable(false);
    }
  }, [content, ready]);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => textareaRef.current?.focus());
    return () => {
      window.cancelAnimationFrame(frame);
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
      previousFocusRef.current = null;
    };
  }, [isOpen]);

  const handleSave = async () => {
    if (!content.trim() || saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Salvataggio non riuscito.");
      setContent("");
      try {
        window.localStorage.removeItem(DRAFT_KEY);
        setDraftAvailable(true);
      } catch {
        setDraftAvailable(false);
      }
      toast.success("Idea salvata nell'Incubatore!");
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Errore nel salvataggio");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onMouseDown={event => { if (event.target === event.currentTarget && !saving) onClose(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-capture-title"
        aria-describedby="quick-capture-hint"
        className="w-full max-w-lg overflow-hidden rounded-2xl border shadow-2xl animate-enter"
        style={{ background: "var(--card)", borderColor: "var(--border)" }}
        onKeyDown={event => {
          if (event.key === "Escape" && !saving) {
            event.preventDefault();
            onClose();
            return;
          }
          if (event.key !== "Tab") return;
          const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
            "button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex='-1'])"
          );
          if (!focusable?.length) {
            event.preventDefault();
            return;
          }
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
      >
        <div className="flex items-center justify-between border-b p-4" style={{ borderColor: "var(--border)" }}>
          <h3 id="quick-capture-title" className="flex items-center gap-2 font-bold"><Zap size={18} style={{ color: "var(--accent)" }}/> Cattura rapida</h3>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Chiudi cattura rapida" className="rounded-lg p-2 transition-colors hover:bg-white/5 disabled:opacity-40"><X size={18}/></button>
        </div>
        <div className="p-4">
          <textarea
            ref={textareaRef}
            autoFocus
            value={content}
            disabled={saving}
            onChange={event => setContent(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void handleSave();
              }
            }}
            placeholder="Scrivi un pensiero, un'idea o incolla un link…"
            rows={5}
            maxLength={MAX_LENGTH}
            aria-label="Contenuto da catturare"
            aria-describedby="quick-capture-hint"
            className="w-full resize-none rounded-lg border p-3 text-sm outline-none focus-visible:ring-2"
            style={{ background: "var(--bg)", borderColor: "var(--border)" }}
          />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <span id="quick-capture-hint" className="text-xs" style={{ color: "var(--text-muted)" }}>Invio per salvare · Shift + Invio per andare a capo</span>
            <span className="text-[10px] tabular-nums" aria-live="polite" style={{ color: "var(--text-muted)" }}>{content.length.toLocaleString("it-IT")} / 5.000</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[10px]" role="status" style={{ color: "var(--text-muted)" }}>{draftAvailable ? "Bozza conservata su questo dispositivo" : "Salvataggio della bozza non disponibile"}</span>
            <button type="button" onClick={() => void handleSave()} disabled={saving || !content.trim()} className="flex items-center gap-2 rounded-lg px-4 py-2 font-medium text-white shadow-sm transition-opacity disabled:cursor-not-allowed disabled:opacity-50" style={{ background: "var(--accent)" }}>
              {saving ? <><LoaderCircle size={15} className="animate-spin"/> Salvataggio…</> : <><Send size={16}/> Salva pensiero</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
