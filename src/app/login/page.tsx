"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";

export default function LoginPage() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const sb = supabaseBrowser();
    const { error } = mode === "in"
      ? await sb.auth.signInWithPassword({ email, password })
      : await sb.auth.signUp({ email, password, options: { data: { full_name: name } } });
    setBusy(false);
    if (error) return setMsg(error.message);
    if (mode === "up") return setMsg("Account created. Check your email to confirm, then sign in.");
    window.location.href = "/";
  }

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6">
        <div className="flex items-center gap-2">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">ZED</span>
          <div>
            <h1 className="text-lg font-bold">ZED Consultant Assistant</h1>
            <p className="text-sm text-gray-500">{mode === "in" ? "Sign in to continue" : "Create your consultant account"}</p>
          </div>
        </div>
        {mode === "up" && (
          <div><label className="label">Your name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></div>
        )}
        <div><label className="label">Email</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div><label className="label">Password</label><input className="input" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        {msg && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{msg}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}</button>
        <button type="button" className="w-full text-sm text-brand-600" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "New consultant? Create an account" : "Already have an account? Sign in"}
        </button>
      </form>
    </main>
  );
}
