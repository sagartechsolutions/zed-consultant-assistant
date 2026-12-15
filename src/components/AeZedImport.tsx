"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Import an MSME from AE ZED (zed.sagartechsolutions.in).
 * The consultant signs in with their own AE ZED login, so AE ZED's own access rules decide
 * which MSMEs they can see. Nothing is stored on our server except what they choose to import.
 * The AE ZED login session stays in this browser only.
 */
const URL_ = process.env.NEXT_PUBLIC_AEZED_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_AEZED_SUPABASE_PUBLISHABLE_KEY;

// Columns read from AE ZED. Portal passwords and similar fields are never read.
export const AEZED_COLS = "id, msme_name, unit_name, contact_person, mobile, email, udyam_no, zed_id, address, city, district, state, pincode, zed_level, msme_category, notes, project_start_date, project_status, service_category, stage";

export interface AeZedMsme {
  id: string; msme_name: string; unit_name: string | null; contact_person: string | null; mobile: string | null; email: string | null;
  udyam_no: string | null; zed_id: string | null; address: string | null; city: string | null; district: string | null;
  state: string | null; pincode: string | null; zed_level: string | null; msme_category: string | null; notes: string | null;
  project_start_date: string | null; project_status: string | null; service_category: string | null; stage: string | null;
}
export interface AeZedImportResult { msme: AeZedMsme; visitNotes: string[] }

/** The list AE ZED shows as "ZED consultancy clients". */
export const isConsultancyClient = (m: AeZedMsme) => m.service_category === "consultancy" && m.stage === "client";

/** AE ZED roles that can see every company. Other roles see only the companies given to them. */
export const AEZED_SEES_ALL = ["admin", "manager", "team"];

/** Address in one line, without repeating the city or state when the address already has it. */
export function aezedAddress(m: AeZedMsme) {
  return [m.address, m.city, m.district, m.state, m.pincode]
    .filter((x, i, a) => x && !a.slice(0, i).some((y) => y && String(y).toLowerCase().includes(String(x).toLowerCase())))
    .join(", ");
}

/** Visit notes per AE ZED MSME, oldest first, as short paragraphs for the company profile. */
export async function aezedVisitNotes(sb: SupabaseClient, ids: string[]) {
  const out = new Map<string, string[]>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data } = await sb.from("consultant_visits").select("msme_id, visit_no, visited_at, purpose, work_done, next_action")
      .in("msme_id", ids.slice(i, i + 100)).order("visited_at", { ascending: true, nullsFirst: false }).limit(2000);
    for (const v of data ?? []) {
      const text = [v.purpose, v.work_done, v.next_action].filter(Boolean).join(". ").trim();
      if (!text) continue;
      const list = out.get(v.msme_id) ?? [];
      if (list.length < 20) list.push(text);
      out.set(v.msme_id, list);
    }
  }
  return out;
}

let client: SupabaseClient | null = null;
export function aezed() {
  if (!URL_ || !KEY) return null;
  client ??= createClient(URL_, KEY, { auth: { storageKey: "aezed-auth", persistSession: true } });
  return client;
}

export function AeZedImport({ onPick }: { onPick: (r: AeZedImportResult) => void }) {
  const sb = useMemo(() => aezed(), []);
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<AeZedMsme[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!sb || !open) return;
    sb.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, [sb, open]);

  useEffect(() => {
    if (!sb || !signedIn) return;
    let live = true;
    const t = setTimeout(async () => {
      let query = sb.from("msmes").select(AEZED_COLS).eq("is_archived", false).order("updated_at", { ascending: false }).limit(25);
      if (q.trim()) query = query.or(`msme_name.ilike.%${q.trim().replace(/[%,()]/g, "")}%,zed_id.ilike.%${q.trim().replace(/[%,()]/g, "")}%`);
      const { data, error } = await query;
      if (!live) return;
      if (error) setErr(error.message); else { setErr(null); setRows((data ?? []) as AeZedMsme[]); }
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [sb, signedIn, q]);

  async function signIn() {
    if (!sb) return;
    setBusy(true); setErr(null);
    const { error } = await sb.auth.signInWithPassword({ email, password });
    setBusy(false); setPassword("");
    if (error) return setErr(`AE ZED sign-in failed: ${error.message}`);
    setSignedIn(true);
  }

  async function pick(m: AeZedMsme) {
    if (!sb) return;
    setBusy(true);
    const { data: visits } = await sb.from("consultant_visits").select("visit_no, visited_at, purpose, work_done, next_action")
      .eq("msme_id", m.id).order("visited_at", { ascending: true, nullsFirst: false }).limit(20);
    setBusy(false);
    const visitNotes = (visits ?? [])
      .map((v) => [v.purpose, v.work_done, v.next_action].filter(Boolean).join(". "))
      .filter((t) => t.trim().length > 0);
    onPick({ msme: m, visitNotes });
    setOpen(false);
  }

  return (
    <div className="card mb-4 bg-brand-50/50 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold">Import from AE ZED</p>
          <p className="text-sm text-slate-600">Fill this form from an MSME already in zed.sagartechsolutions.in.</p>
        </div>
        <button type="button" className="btn-secondary" disabled={!sb} onClick={() => setOpen(!open)}>{open ? "Close" : "Import"}</button>
      </div>
      {!sb && <p className="mt-2 text-xs text-amber-800">The AE ZED connection key is not set on this server yet.</p>}
      {open && sb && (
        <div className="mt-4 space-y-3">
          {signedIn === false && (
            <div className="space-y-2">
              <p className="text-sm text-slate-600">Sign in with your AE ZED login. You will see only the MSMEs AE ZED allows you to see.</p>
              <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <input className="input" type="email" placeholder="AE ZED email" value={email} onChange={(e) => setEmail(e.target.value)} />
                <input className="input" type="password" placeholder="AE ZED password" value={password} onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), signIn())} />
                <button type="button" className="btn-primary" disabled={busy || !email || !password} onClick={signIn}>{busy ? "…" : "Sign in"}</button>
              </div>
            </div>
          )}
          {signedIn && (
            <>
              <div className="flex gap-2">
                <input className="input flex-1" placeholder="Search by MSME name or ZED ID" value={q} onChange={(e) => setQ(e.target.value)} />
                <button type="button" className="btn-secondary" onClick={async () => { await sb.auth.signOut(); setSignedIn(false); setRows([]); }}>Sign out</button>
              </div>
              <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg bg-white ring-1 ring-slate-200">
                {rows.map((m) => (
                  <li key={m.id}>
                    <button type="button" disabled={busy} onClick={() => pick(m)} className="w-full px-3 py-2 text-left hover:bg-brand-50">
                      <p className="font-medium">{m.msme_name}{m.unit_name && m.unit_name !== m.msme_name ? ` · ${m.unit_name}` : ""}</p>
                      <p className="text-xs text-slate-500">{[m.zed_id, m.city ?? m.district, m.zed_level, m.project_status].filter(Boolean).join(" · ")}</p>
                    </button>
                  </li>
                ))}
                {!rows.length && <li className="px-3 py-3 text-sm text-slate-500">No MSMEs found.</li>}
              </ul>
            </>
          )}
          {err && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
        </div>
      )}
    </div>
  );
}
