"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import type { Me } from "@/lib/supabase/server";
import { signOut } from "./Shell";

export function AccountForms({ me, first }: { me: Me; first: boolean }) {
  const router = useRouter();
  const [p, setP] = useState({ full_name: me.full_name, phone: me.phone, organisation: me.organisation });
  const [pw, setPw] = useState({ a: "", b: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string; at: "profile" | "pw" } | null>(null);
  const [busy, setBusy] = useState(false);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { error } = await supabaseBrowser().from("consultants").update(p).eq("id", me.id);
    setBusy(false);
    setMsg(error ? { ok: false, text: error.message, at: "profile" } : { ok: true, text: "Saved.", at: "profile" });
    router.refresh();
  }
  async function changePw(e: React.FormEvent) {
    e.preventDefault();
    if (pw.a.length < 8) return setMsg({ ok: false, text: "Use at least 8 characters.", at: "pw" });
    if (pw.a !== pw.b) return setMsg({ ok: false, text: "The two passwords do not match.", at: "pw" });
    setBusy(true);
    const sb = supabaseBrowser();
    const { error } = await sb.auth.updateUser({ password: pw.a });
    if (!error) await sb.from("consultants").update({ must_change_password: false }).eq("id", me.id);
    setBusy(false);
    if (error) return setMsg({ ok: false, text: /different from the old/i.test(error.message) ? "Choose a password different from the temporary one." : error.message, at: "pw" });
    setPw({ a: "", b: "" });
    setMsg({ ok: true, text: "Password changed.", at: "pw" });
    if (first) { router.replace("/"); router.refresh(); }
  }
  const note = (at: "profile" | "pw") => msg?.at === at && <p className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.text}</p>;

  return (
    <div className="space-y-5">
      {first && (
        <div className="rounded-2xl bg-accent-50 p-4 text-sm text-amber-900 ring-1 ring-accent-100">
          <b>Welcome to STS ZED Assistance.</b> Please set your own password to continue. The temporary password stops working after this.
        </div>
      )}
      <form onSubmit={changePw} className="card space-y-4 p-5">
        <h2 className="text-lg font-semibold">{first ? "Set your password" : "Change password"}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">New password</label><input className="input" type="password" autoComplete="new-password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} /></div>
          <div><label className="label">Type it again</label><input className="input" type="password" autoComplete="new-password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} /></div>
        </div>
        {note("pw")}
        <button className="btn-primary" disabled={busy}>Save password</button>
      </form>
      {!first && (
        <form onSubmit={saveProfile} className="card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Profile</h2>
            <span className="chip bg-brand-50 text-brand-700">{me.is_owner ? "Main admin" : me.role === "sme" ? "SME" : me.role === "admin" ? "Admin" : "Consultant"}</span>
          </div>
          <p className="text-sm text-slate-500">Sign-in email: <b>{me.email}</b>{me.login_id ? <> · Login ID: <b>{me.login_id}</b></> : null}. Only an admin can change these.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Full name</label><input className="input" value={p.full_name} onChange={(e) => setP({ ...p, full_name: e.target.value })} /></div>
            <div><label className="label">Mobile</label><input className="input" inputMode="tel" value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className="label">Organisation</label><input className="input" value={p.organisation} onChange={(e) => setP({ ...p, organisation: e.target.value })} /></div>
          </div>
          {note("profile")}
          <button className="btn-primary" disabled={busy}>Save profile</button>
        </form>
      )}
      <button className="btn-secondary w-full lg:hidden" onClick={signOut}>Sign out</button>
    </div>
  );
}
