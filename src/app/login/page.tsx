"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { LogoMark, Icon } from "@/components/Icon";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const id = email.trim();
    const sb = supabaseBrowser();
    if (!id.includes("@")) {
      // A login ID: the server finds the account and checks the password, then hands back the session.
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/login-with-id`, {
          method: "POST",
          headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, "Content-Type": "application/json" },
          body: JSON.stringify({ login_id: id, password }),
        });
        const r = await res.json().catch(() => ({}));
        if (!res.ok || !r.access_token) { setBusy(false); return setMsg(r.error || "Login ID or password is not correct."); }
        const { error } = await sb.auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token });
        if (error) { setBusy(false); return setMsg(error.message); }
      } catch {
        setBusy(false);
        return setMsg("No internet connection. Please try again.");
      }
      window.location.href = "/";
      return;
    }
    const { error } = await sb.auth.signInWithPassword({ email: id, password });
    if (error) {
      setBusy(false);
      return setMsg(/invalid/i.test(error.message) ? "Email or password is not correct." : /banned/i.test(error.message) ? "This login is switched off. Please contact your admin." : error.message);
    }
    window.location.href = "/";
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/5" />
        <div className="absolute -bottom-32 -left-16 h-[28rem] w-[28rem] rounded-full bg-accent-500/10" />
        <div className="relative flex items-center gap-3">
          <LogoMark className="h-11 w-11 from-white/20 to-white/10 ring-1 ring-white/20" />
          <span className="text-lg font-bold">STS ZED Assistance</span>
        </div>
        <div className="relative max-w-md space-y-5">
          <h1 className="text-4xl font-bold leading-tight">ZED handholding documentation, done right and on time.</h1>
          <ul className="space-y-3 text-brand-100">
            {["M1 baseline reports from your own observations", "M2 and M3 documents unique to every MSME", "Your approved formats, reused with each company's own data", "Works on phone and computer, even with a weak network"].map((t) => (
              <li key={t} className="flex items-start gap-3"><Icon name="check" className="mt-0.5 h-5 w-5 text-accent-500" />{t}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-brand-200">Sagar Tech Solutions</p>
      </section>

      <section className="flex items-center justify-center p-5">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div className="flex items-center gap-3 lg:hidden">
            <LogoMark className="h-11 w-11" />
            <span className="text-lg font-bold">STS ZED Assistance</span>
          </div>
          <div>
            <h2 className="text-2xl font-bold">Sign in</h2>
            <p className="mt-1 text-sm text-slate-500">Use the login your admin gave you.</p>
          </div>
          <div>
            <label className="label" htmlFor="email">Email or login ID</label>
            <input id="email" className="input" type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div>
            <label className="label" htmlFor="pw">Password</label>
            <div className="relative">
              <input id="pw" className="input pr-16" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <button type="button" className="absolute inset-y-0 right-2 my-auto h-8 rounded-lg px-2 text-xs font-semibold text-slate-500 hover:bg-slate-100" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
            </div>
          </div>
          {msg && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{msg}</p>}
          <button className="btn-primary w-full py-3" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          <p className="text-center text-sm text-slate-500">Forgot your password or need a login? Ask your admin.</p>
        </form>
      </section>
    </main>
  );
}
