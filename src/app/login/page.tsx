"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

export default function Login() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    
    if (res.ok) {
      router.push("/");
      router.refresh();
    } else {
      setError("Password non valida. Riprova.");
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#09090b] text-white">
      <form onSubmit={handleLogin} className="p-8 rounded-2xl border border-zinc-800 bg-zinc-900/50 backdrop-blur-md w-full max-w-sm shadow-2xl">
        <div className="flex justify-center mb-6 text-indigo-500">
          <Lock size={48} />
        </div>
        <h1 className="text-2xl font-bold text-center mb-2">Accesso Riservato</h1>
        <p className="text-sm text-zinc-400 text-center mb-6">Inserisci la chiave di sicurezza per sbloccare il tuo Second Brain.</p>
        
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Chiave Segreta"
          className="w-full px-4 py-3 rounded-lg bg-zinc-950 border border-zinc-800 outline-none focus:border-indigo-500 transition-colors mb-4"
        />
        {error && <p className="text-red-400 text-xs text-center mb-4">{error}</p>}
        
        <button type="submit" className="w-full py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold transition-colors">
          Sblocca
        </button>
      </form>
    </div>
  );
}