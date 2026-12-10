"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LockKeyhole, Network, ShieldCheck } from "lucide-react";

function getSafeReturnPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\\\")) return "/";
  try {
    const target = new URL(value, window.location.origin);
    if (target.origin !== window.location.origin) return "/";
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/";
  }
}

export default function Login() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!password.trim() || loading) return;
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        setError("Chiave non valida. Controlla e riprova.");
        return;
      }
      const requestedNext = new URLSearchParams(window.location.search).get("next");
      const safeNext = requestedNext && requestedNext.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\") ? requestedNext : "/";
      router.replace(safeNext);
      router.refresh();
    } catch {
      setError("Connessione non disponibile. Riprova tra qualche istante.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-screen">
      <div className="login-ambient login-ambient-one" aria-hidden="true"/>
      <div className="login-ambient login-ambient-two" aria-hidden="true"/>
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-brand">
          <span className="login-brand-mark"><Network size={22} strokeWidth={2.1}/></span>
          <span>PERSONAL INTELLIGENCE</span>
        </div>
        <div className="login-lock"><LockKeyhole size={23}/></div>
        <div className="login-heading">
          <div className="login-eyebrow"><ShieldCheck size={13}/> ACCESSO PROTETTO</div>
          <h1 id="login-title">Bentornato nel tuo spazio.</h1>
          <p>Un ambiente personale per organizzare idee, conoscenze e progetti. Inserisci la tua chiave per continuare.</p>
        </div>

        <form onSubmit={handleLogin} className="login-form">
          <label htmlFor="workspace-password">Chiave di accesso</label>
          <input
            id="workspace-password"
            type="password"
            value={password}
            onChange={(event) => { setPassword(event.target.value); if (error) setError(""); }}
            placeholder="Inserisci la tua chiave"
            autoComplete="current-password"
            autoFocus
            required
            aria-invalid={!!error}
            aria-describedby={error ? "login-error" : "login-hint"}
          />
          {error ? <p id="login-error" className="login-error" role="alert">{error}</p> : <p id="login-hint" className="login-hint">Le tue informazioni restano nel tuo workspace privato.</p>}
          <button type="submit" disabled={!password.trim() || loading}>
            <span>{loading ? "Verifica in corso…" : "Accedi al workspace"}</span>
            <ArrowRight size={17}/>
          </button>
        </form>

        <div className="login-footer"><span/><span>SESSIONE PRIVATA E PROTETTA</span><span/></div>
      </section>
      <p className="login-copyright">PERSONAL INTELLIGENCE <span>·</span> IL TUO SPAZIO, LE TUE POSSIBILITÀ</p>
    </main>
  );
}
