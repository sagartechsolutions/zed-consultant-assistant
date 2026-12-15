"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { companyPrefix } from "@/lib/zed/prefix";
import { AEZED_COLS, AEZED_SEES_ALL, aezed, aezedAddress, aezedVisitNotes, isConsultancyClient, type AeZedMsme } from "./AeZedImport";
import { Icon } from "./Icon";

interface Worker { id: string; name: string; role: "consultant" | "sme" }
interface Existing { name: string; zed: string | null; udyam: string | null; ae: string | null }

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/private|limited|pvt|ltd|llp|[^a-z0-9]/g, "");
const levelOf = (m: AeZedMsme) => ((m.zed_level ?? "").toLowerCase().includes("gold") ? "gold" : "silver");

/**
 * Admin bulk import: sign in to AE ZED with your own AE ZED login, tick many companies,
 * choose the lead consultant or SME, and create all the MSME projects at once.
 */
export function AdminImport({ workers, existing, myId }: { workers: Worker[]; existing: Existing[]; myId: string }) {
  const router = useRouter();
  const sb = useMemo(() => aezed(), []);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [all, setAll] = useState<AeZedMsme[] | null>(null);
  const [q, setQ] = useState("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState("");
  const [hideAdded, setHideAdded] = useState(true);
  const [scope, setScope] = useState<"clients" | "all">("clients");
  const [who, setWho] = useState<{ email: string; role: string } | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [lead, setLead] = useState("");
  const [target, setTarget] = useState<"aezed" | "silver" | "gold">("aezed");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<{ added: string[]; failed: string[] } | null>(null);
  const [added, setAdded] = useState<string[]>([]);

  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, [sb]);

  useEffect(() => {
    if (!sb || !signedIn) return;
    let live = true;
    (async () => {
      // Which AE ZED login is in use: AE ZED shows a consultant login only its own companies.
      const { data: u } = await sb.auth.getUser();
      if (u.user) {
        const { data: prof } = await sb.from("profiles").select("role").eq("id", u.user.id).maybeSingle();
        if (live) setWho({ email: u.user.email ?? "", role: String(prof?.role ?? "") });
      }
      const list: AeZedMsme[] = [];
      for (let from = 0; from < 5000; from += 1000) {
        const { data, error } = await sb.from("msmes").select(AEZED_COLS).eq("is_archived", false).order("msme_name").range(from, from + 999);
        if (!live) return;
        if (error) { setErr(error.message); break; }
        list.push(...((data ?? []) as AeZedMsme[]));
        if ((data ?? []).length < 1000) break;
      }
      if (live) setAll(list);
    })();
    return () => { live = false; };
  }, [sb, signedIn]);

  const isAdded = useMemo(() => {
    const ae = new Set(existing.map((e) => e.ae).filter(Boolean));
    const zed = new Set(existing.map((e) => norm(e.zed)).filter(Boolean));
    const udyam = new Set(existing.map((e) => norm(e.udyam)).filter(Boolean));
    const names = new Set(existing.map((e) => norm(e.name)).filter(Boolean));
    return (m: AeZedMsme) => added.includes(m.id) || ae.has(m.id) || (!!norm(m.zed_id) && zed.has(norm(m.zed_id)))
      || (!!norm(m.udyam_no) && udyam.has(norm(m.udyam_no))) || names.has(norm(m.msme_name));
  }, [existing, added]);

  const statuses = useMemo(() => [...new Set((all ?? []).map((m) => m.project_status).filter(Boolean) as string[])].sort(), [all]);
  const levels = useMemo(() => [...new Set((all ?? []).map((m) => m.zed_level).filter(Boolean) as string[])].sort(), [all]);
  const clients = (all ?? []).filter(isConsultancyClient);
  const shown = (all ?? []).filter((m) => {
    if (scope === "clients" && !isConsultancyClient(m)) return false;
    if (hideAdded && isAdded(m)) return false;
    if (level && m.zed_level !== level) return false;
    if (status && m.project_status !== status) return false;
    const s = q.trim().toLowerCase();
    return !s || [m.msme_name, m.unit_name, m.zed_id, m.city, m.district, m.contact_person].some((v) => (v ?? "").toLowerCase().includes(s));
  });
  const selectable = shown.filter((m) => !isAdded(m));
  const allPicked = selectable.length > 0 && selectable.every((m) => picked.includes(m.id));

  async function signIn() {
    if (!sb) return;
    setBusy(true); setErr(null);
    const { error } = await sb.auth.signInWithPassword({ email, password });
    setBusy(false); setPassword("");
    if (error) return setErr(`AE ZED sign-in failed: ${error.message}`);
    setSignedIn(true);
  }

  async function importNow() {
    if (!sb || !all) return;
    const chosen = all.filter((m) => picked.includes(m.id) && !isAdded(m));
    if (!chosen.length) return;
    setBusy(true); setErr(null); setResult(null);
    setProgress("Reading visit notes from AE ZED…");
    const notes = await aezedVisitNotes(sb, chosen.map((m) => m.id));
    const app = supabaseBrowser();
    const owner = lead || myId;
    const now = new Date().toISOString();
    const ok: string[] = [];
    const failed: string[] = [];
    for (let i = 0; i < chosen.length; i += 25) {
      const batch = chosen.slice(i, i + 25);
      setProgress(`Adding ${Math.min(i + batch.length, chosen.length)} of ${chosen.length}…`);
      const rows = batch.map((m) => ({
        owner_id: owner,
        msme_name: m.msme_name.trim(),
        udyam_number: m.udyam_no || null,
        zed_id: m.zed_id || null,
        enterprise_size: m.msme_category?.toLowerCase().match(/micro|small|medium/)?.[0] ?? null,
        target_level: target === "aezed" ? levelOf(m) : target,
        doc_prefix: companyPrefix(m.msme_name),
        address: aezedAddress(m) || null,
        contact_person: m.contact_person || null,
        contact_phone: m.mobile || null,
        contact_email: m.email || null,
        ae_zed_record: m,
        profile_sources: [...(m.notes ? [m.notes] : []), ...(notes.get(m.id) ?? [])].map((text) => ({ text, source: "AE ZED", at: now })),
      }));
      const { error } = await app.from("projects").insert(rows);
      if (!error) { ok.push(...batch.map((m) => m.id)); continue; }
      // If the batch fails, try one by one so one bad record does not stop the rest.
      for (let j = 0; j < rows.length; j++) {
        const { error: e1 } = await app.from("projects").insert(rows[j]);
        if (e1) failed.push(`${batch[j].msme_name}: ${e1.message}`); else ok.push(batch[j].id);
      }
    }
    setAdded((x) => [...x, ...ok]);
    setPicked([]);
    setBusy(false); setProgress("");
    setResult({ added: chosen.filter((m) => ok.includes(m.id)).map((m) => m.msme_name), failed });
    router.refresh();
  }

  if (!sb) return <p className="card p-5 text-sm text-amber-800">The AE ZED connection key is not set on this server yet.</p>;

  if (signedIn === false) {
    return (
      <form className="card max-w-xl space-y-3 p-5" onSubmit={(e) => { e.preventDefault(); signIn(); }}>
        <p className="font-semibold">Sign in to AE ZED</p>
        <p className="text-sm text-slate-600">Use your AE ZED <b>admin or manager</b> login to see every company. A consultant login sees only the companies given to it in AE ZED. The password is not stored here.</p>
        <input className="input" type="email" placeholder="AE ZED email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" type="password" placeholder="AE ZED password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <button className="btn-primary" disabled={busy || !email || !password}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    );
  }

  return (
    <div className="space-y-4 pb-40">
      {who && (
        <div className={`rounded-xl px-4 py-3 text-sm ${AEZED_SEES_ALL.includes(who.role) ? "bg-slate-100 text-slate-700" : "bg-amber-50 text-amber-900"}`}>
          Signed in to AE ZED as <b>{who.email}</b>{who.role ? ` (${who.role})` : ""}.{" "}
          {AEZED_SEES_ALL.includes(who.role)
            ? "This login sees every company in AE ZED."
            : <>AE ZED shows this login <b>only the companies given to it</b>. To see all ZED consultancy clients, sign out of AE ZED below and sign in with an AE ZED <b>admin or manager</b> login.</>}
        </div>
      )}
      <div className="flex rounded-xl bg-white p-1 ring-1 ring-slate-200 sm:w-fit">
        {([["clients", `ZED consultancy clients (${clients.length})`], ["all", `All AE ZED companies (${(all ?? []).length})`]] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setScope(k)} className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold sm:flex-none ${scope === k ? "bg-ink text-white" : "text-slate-600"}`}>{l}</button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search name, ZED ID, city, contact…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input sm:w-40" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Level">
          <option value="">All levels</option>
          {levels.map((l) => <option key={l} value={l} className="capitalize">{l}</option>)}
        </select>
        <select className="input sm:w-48" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="AE ZED status">
          <option value="">Any status</option>
          {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={allPicked} disabled={!selectable.length}
              onChange={(e) => setPicked(e.target.checked ? [...new Set([...picked, ...selectable.map((m) => m.id)])] : picked.filter((id) => !selectable.some((m) => m.id === id)))} />
            Select all shown
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={hideAdded} onChange={(e) => setHideAdded(e.target.checked)} />
            Hide companies already added
          </label>
        </div>
        <span className="flex items-center gap-3">
          {all ? `${shown.length} shown` : "Loading AE ZED companies…"}
          <button type="button" className="font-semibold text-brand-700" onClick={async () => { await sb.auth.signOut(); setSignedIn(false); setAll(null); setWho(null); setPicked([]); }}>Sign out of AE ZED</button>
        </span>
      </div>

      {result && (
        <div className={`rounded-xl p-4 text-sm ${result.failed.length ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}>
          <p className="font-semibold">{result.added.length} MSME{result.added.length === 1 ? "" : "s"} added{lead ? "" : " (not allotted yet)"}.</p>
          {!!result.failed.length && <ul className="mt-2 list-disc pl-5">{result.failed.map((f) => <li key={f}>{f}</li>)}</ul>}
          <Link href="/admin/msmes" className="mt-2 inline-block font-semibold text-brand-700">Open MSMEs and allotment →</Link>
        </div>
      )}
      {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}

      <ul className="card divide-y divide-slate-100">
        {all && !shown.length && <li className="p-6 text-center text-sm text-slate-500">No companies match.</li>}
        {!all && <li className="p-6 text-center text-sm text-slate-500">Loading…</li>}
        {shown.map((m) => {
          const done = isAdded(m);
          const on = picked.includes(m.id);
          return (
            <li key={m.id}>
              <label className={`flex items-start gap-3 px-4 py-3 ${done ? "opacity-60" : "cursor-pointer hover:bg-slate-50"} ${on ? "bg-brand-50/60" : ""}`}>
                <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-brand-600" disabled={done} checked={on}
                  onChange={(e) => setPicked((x) => (e.target.checked ? [...x, m.id] : x.filter((i) => i !== m.id)))} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium">{m.msme_name}</span>
                    {m.zed_level && <span className="chip bg-slate-100 capitalize text-slate-700">{m.zed_level}</span>}
                    {done && <span className="chip bg-emerald-50 text-emerald-700"><Icon name="check" className="h-3 w-3" />Added</span>}
                  </span>
                  <span className="block truncate text-xs text-slate-500">
                    {[m.zed_id, m.city ?? m.district, m.contact_person, m.project_status].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {(picked.length > 0 || busy) && (
        <div className="fixed inset-x-0 bottom-[4.5rem] z-30 px-3 lg:bottom-4 lg:left-64">
          <div className="mx-auto max-w-4xl space-y-3 rounded-2xl bg-ink p-4 text-white shadow-xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">{picked.length} selected</span>
              {progress && <span className="text-sm text-white/70">{progress}</span>}
              <span className="flex-1" />
              <button type="button" className="btn-ghost px-3 py-1.5 text-white hover:bg-white/10" disabled={busy} onClick={() => setPicked([])}>Clear</button>
            </div>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
              <select className="input text-ink" value={lead} onChange={(e) => setLead(e.target.value)} disabled={busy} aria-label="Allot to">
                <option value="">Allot later</option>
                {workers.map((w) => <option key={w.id} value={w.id}>Lead: {w.name}{w.role === "sme" ? " (SME)" : ""}</option>)}
              </select>
              <select className="input text-ink sm:w-48" value={target} onChange={(e) => setTarget(e.target.value as typeof target)} disabled={busy} aria-label="Target level">
                <option value="aezed">Level as in AE ZED</option>
                <option value="silver">All Silver</option>
                <option value="gold">All Gold</option>
              </select>
              <button type="button" className="btn-primary" disabled={busy || !picked.length} onClick={importNow}>
                <Icon name="download" className="h-4 w-4" />{busy ? "Importing…" : `Import ${picked.length}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
