"use client";
import { useState, useEffect } from "react";
import { Timer, Play, Square } from "lucide-react";

export function FocusTimer() {
  const [isOpen, setIsOpen] = useState(false);
  const [time, setTime] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    let interval: any;
    if (running && time > 0) {
      interval = setInterval(() => setTime(t => t - 1), 1000);
    } else if (time === 0) {
      setRunning(false);
      alert("Sessione di Focus completata! Prenditi una pausa.");
    }
    return () => clearInterval(interval);
  }, [running, time]);

  const format = (s: number) => `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`;

  if (!isOpen) {
    return (
      <button onClick={() => setIsOpen(true)} className="fixed bottom-6 right-6 w-12 h-12 rounded-full flex items-center justify-center text-white shadow-lg z-50 transition-transform hover:scale-110" style={{ background: "var(--accent)" }}>
        <Timer size={24} />
      </button>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 p-5 rounded-2xl shadow-2xl border flex flex-col items-center z-50 w-64" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <div className="flex justify-between w-full mb-2">
        <span className="text-xs font-bold" style={{ color: "var(--text-muted)" }}>FOCUS MODE</span>
        <button onClick={() => setIsOpen(false)} className="text-zinc-500 hover:text-white text-xs">Chiudi</button>
      </div>
      <div className="text-4xl font-mono font-bold mb-4">{format(time)}</div>
      <div className="flex gap-2 w-full">
        <button onClick={() => setRunning(!running)} className="flex-1 py-2 rounded-lg font-medium text-white flex justify-center" style={{ background: running ? "var(--border)" : "var(--accent)" }}>
          {running ? <Square size={16}/> : <Play size={16}/>}
        </button>
        <button onClick={() => { setTime(25 * 60); setRunning(false); }} className="px-3 py-2 rounded-lg border hover:bg-zinc-800" style={{ borderColor: "var(--border)" }}>Reset</button>
      </div>
    </div>
  );
}