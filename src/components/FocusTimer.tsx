"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pause, Play, RotateCcw, Timer, X } from "lucide-react";
import { toast } from "sonner";

const STORAGE_KEY = "pis-focus-timer-v1";
const PRESETS = [
  { label: "25 min", seconds: 25 * 60 },
  { label: "50 min", seconds: 50 * 60 },
  { label: "90 min", seconds: 90 * 60 },
] as const;

type PersistedTimer = {
  version: 1;
  durationSeconds: number;
  remainingSeconds: number;
  endsAt: number | null;
  isRunning: boolean;
};

const DEFAULT_SECONDS = PRESETS[0].seconds;

function isValidTimer(value: unknown): value is PersistedTimer {
  if (!value || typeof value !== "object") return false;
  const timer = value as Record<string, unknown>;
  return timer.version === 1 &&
    Number.isSafeInteger(timer.durationSeconds) &&
    Number(timer.durationSeconds) >= 60 &&
    Number(timer.durationSeconds) <= 4 * 60 * 60 &&
    Number.isSafeInteger(timer.remainingSeconds) &&
    Number(timer.remainingSeconds) >= 0 &&
    Number(timer.remainingSeconds) <= Number(timer.durationSeconds) &&
    typeof timer.isRunning === "boolean" &&
    (timer.isRunning
      ? typeof timer.endsAt === "number" && Number.isFinite(timer.endsAt) && Number(timer.remainingSeconds) > 0
      : timer.endsAt === null);
}

function formatTime(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainder = safeSeconds % 60;
  return hours > 0
    ? `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${remainder.toString().padStart(2, "0")}`
    : `${minutes.toString().padStart(2, "0")}:${remainder.toString().padStart(2, "0")}`;
}

export function FocusTimer() {
  const [isOpen, setIsOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [durationSeconds, setDurationSeconds] = useState(DEFAULT_SECONDS);
  const [remainingSeconds, setRemainingSeconds] = useState(DEFAULT_SECONDS);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isValidTimer(parsed)) {
          const expired = parsed.isRunning && parsed.endsAt !== null && parsed.endsAt <= Date.now();
          const restoredRemaining = parsed.isRunning && parsed.endsAt !== null && !expired
            ? Math.ceil((parsed.endsAt - Date.now()) / 1000)
            : parsed.remainingSeconds;
          setDurationSeconds(parsed.durationSeconds);
          setRemainingSeconds(expired ? 0 : Math.max(0, restoredRemaining));
          setEndsAt(expired ? null : parsed.endsAt);
          setIsRunning(expired ? false : parsed.isRunning);
        } else {
          window.localStorage.removeItem(STORAGE_KEY);
        }
      }
    } catch {
      setStorageAvailable(false);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    const persisted: PersistedTimer = {
      version: 1,
      durationSeconds,
      remainingSeconds,
      endsAt,
      isRunning,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
      setStorageAvailable(true);
    } catch {
      setStorageAvailable(false);
    }
  }, [ready, durationSeconds, remainingSeconds, endsAt, isRunning]);

  useEffect(() => {
    if (!ready || !isRunning || endsAt === null) return;
    const tick = () => {
      const next = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (next === 0) {
        setIsRunning(false);
        setEndsAt(null);
        toast.success("Sessione completata. Ottimo lavoro: concediti una pausa.");
      }
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [ready, isRunning, endsAt]);

  const start = useCallback(() => {
    if (remainingSeconds <= 0) {
      setRemainingSeconds(durationSeconds);
    }
    const nextRemaining = remainingSeconds <= 0 ? durationSeconds : remainingSeconds;
    setEndsAt(Date.now() + nextRemaining * 1000);
    setIsRunning(true);
  }, [durationSeconds, remainingSeconds]);

  const pause = useCallback(() => {
    if (endsAt !== null) {
      setRemainingSeconds(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    }
    setEndsAt(null);
    setIsRunning(false);
  }, [endsAt]);

  const reset = useCallback(() => {
    setIsRunning(false);
    setEndsAt(null);
    setRemainingSeconds(durationSeconds);
  }, [durationSeconds]);

  const choosePreset = (seconds: number) => {
    setIsRunning(false);
    setEndsAt(null);
    setDurationSeconds(seconds);
    setRemainingSeconds(seconds);
  };

  const progress = useMemo(() => {
    if (!durationSeconds) return 0;
    return Math.min(100, Math.max(0, ((durationSeconds - remainingSeconds) / durationSeconds) * 100));
  }, [durationSeconds, remainingSeconds]);

  const formatted = formatTime(remainingSeconds);

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={isRunning ? `Apri timer di concentrazione, ${formatted} rimanenti` : "Apri timer di concentrazione"}
        className="fixed bottom-6 right-6 z-50 inline-flex h-12 items-center gap-2 rounded-full px-4 text-white shadow-lg transition-transform hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{ background: "var(--accent)" }}
      >
        <Timer size={19} aria-hidden="true"/>
        {isRunning && <span className="font-mono text-sm font-semibold tabular-nums">{formatted}</span>}
      </button>
    );
  }

  return (
    <section
      aria-label="Timer di concentrazione"
      className="fixed bottom-6 right-6 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border shadow-2xl"
      style={{ background: "var(--card)", borderColor: "var(--border)" }}
    >
      <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl" style={{ background: "var(--surface-soft)", color: "var(--accent)" }}><Timer size={16}/></span>
          <div><p className="text-xs font-semibold">FOCUS MODE</p><p className="text-[10px]" style={{ color: "var(--text-muted)" }}>{isRunning ? "Sessione in corso" : remainingSeconds === 0 ? "Sessione completata" : "Pronto quando vuoi"}</p></div>
        </div>
        <button type="button" onClick={() => setIsOpen(false)} aria-label="Riduci timer" className="rounded-lg p-2 transition-colors hover:bg-white/5"><X size={16}/></button>
      </div>

      <div className="p-4">
        <div className="text-center">
          <div className="font-mono text-5xl font-semibold tracking-tight tabular-nums" aria-label={`${remainingSeconds} secondi rimanenti`} aria-live="off">{formatted}</div>
          <p className="mt-2 text-[10px]" style={{ color: "var(--text-muted)" }}>{isRunning ? "Proteggi questo spazio: una cosa alla volta." : "Scegli una durata e concentrati su una sola attività."}</p>
        </div>

        <div className="mt-4 h-1.5 overflow-hidden rounded-full" role="progressbar" aria-label="Avanzamento della sessione" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} style={{ background: "var(--surface-soft)" }}>
          <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${progress}%`, background: "var(--accent)" }}/>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2" aria-label="Durata della sessione">
          {PRESETS.map(preset => {
            const selected = durationSeconds === preset.seconds;
            return <button key={preset.seconds} type="button" disabled={isRunning} aria-pressed={selected} onClick={() => choosePreset(preset.seconds)} className="rounded-xl border px-2 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50" style={{ borderColor: selected ? "var(--accent)" : "var(--border)", background: selected ? "color-mix(in srgb, var(--accent) 12%, transparent)" : "transparent", color: selected ? "var(--accent)" : "var(--text)" }}>{preset.label}</button>;
          })}
        </div>

        <div className="mt-3 flex gap-2">
          <button type="button" onClick={isRunning ? pause : start} className="flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90" style={{ background: "var(--accent)" }}>
            {isRunning ? <><Pause size={15}/> Pausa</> : <><Play size={15}/> {remainingSeconds === 0 ? "Ricomincia" : "Inizia"}</>}
          </button>
          <button type="button" onClick={reset} aria-label="Azzera sessione" className="rounded-xl border px-3 py-2.5 transition-colors hover:bg-white/5" style={{ borderColor: "var(--border)" }}><RotateCcw size={15}/></button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 text-[10px]" style={{ color: "var(--text-muted)" }}>
          <span>{storageAvailable ? "Sessione salvata su questo dispositivo" : "Salvataggio locale non disponibile"}</span>
          <span>La chiusura del pannello non interrompe il timer</span>
        </div>
        <p className="sr-only" role="status" aria-live="polite">{remainingSeconds === 0 ? "Sessione di concentrazione completata." : isRunning ? "Timer in esecuzione." : "Timer in pausa."}</p>
      </div>
    </section>
  );
}
