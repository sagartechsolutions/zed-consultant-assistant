"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

export interface Person { id: string; name: string; email: string; role: string; active: boolean }
export interface MsmeRow {
  id: string; name: string; level: string; status: string; lead: string; place: string; updated: string;
  final: number; drafts: number; team: { id: string; role: "consultant" | "sme" }[];
}

const LEVEL: Record<string, string> = { bronze: "Bronze", silver: "Silver", gold: "Gold" };
const STATUS = { active: "In progress", completed: "Completed", archived: "Archived" } as Record<string, string>;
const tag = (p: Person) => (p.role === "sme" ? " (SME)" : "");

export function AdminMsmes({ rows: initial, people, initialPerson }: { rows: MsmeRow[]; people: Person[]; initialPerson: string }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [person, setPerson] = useState(initialPerson);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [leadChange, setLeadChange] = useState<{ row: MsmeRow; to: string } | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [bulk, setBulk] = useState(false);
  // Take fresh rows from the server after a refresh.
  const [prev, setPrev] = useState(initial);
  if (prev !== initial) { setPrev(initial); setRows(initial); }

  const byId = new Map(people.map((p) => [p.id, p]));
  // Only consultants and SMEs work on MSMEs; admins see everything without being on a team.
  const workers = people.filter((p) => p.active && p.role !== "admin");
  const shown = rows.filter((r) => {
    if (person === "none" ? byId.get(r.lead)?.role !== "admin" && byId.has(r.lead) : person && r.lead !== person && !r.team.some((t) => t.id === person)) return false;
    const s = q.trim().toLowerCase();
    return !s || r.name.toLowerCase().includes(s) || r.place.toLowerCase().includes(s);
  });
  const allShown = shown.length > 0 && shown.every((r) => picked.includes(r.id));

  async function run(id: string, fn: () => PromiseLike<{ error: { message: string } | null }>, update: (r: MsmeRow) => MsmeRow) {
    setBusy(id); setErr("");
    const res = await fn();
    setBusy(null);
    if (res.error) { setErr(res.error.message); return; }
    setRows((rs) => rs.map((r) => (r.id === id ? update(r) : r)));
    router.refresh();
  }
  const sb = supabaseBrowser();

  const addMember = (r: MsmeRow, pid: string) => {
    const p = byId.get(pid);
    if (!p) return;
    const role = p.role === "sme" ? "sme" : "consultant";
    return run(r.id, async () => {
      const { data } = await sb.auth.getClaims();
      return sb.from("project_members").insert({ project_id: r.id, consultant_id: pid, member_role: role, added_by: data?.claims?.sub });
    }, (x) => ({ ...x, team: [...x.team, { id: pid, role }] }));
  };
  const removeMember = (r: MsmeRow, pid: string) =>
    run(r.id, () => sb.from("project_members").delete().eq("project_id", r.id).eq("consultant_id", pid),
      (x) => ({ ...x, team: x.team.filter((t) => t.id !== pid) }));
  const setStatus = (r: MsmeRow, status: string) =>
    run(r.id, () => sb.from("projects").update({ status }).eq("id", r.id), (x) => ({ ...x, status }));

  return (
    <div className="space-y-4 pb-24">
      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search MSME or place…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input sm:w-64" value={person} onChange={(e) => setPerson(e.target.value)} aria-label="Show MSMEs of">
          <option value="">Everyone&apos;s MSMEs</option>
          <option value="none">Not allotted yet</option>
          {people.filter((p) => p.role !== "admin").map((p) => <option key={p.id} value={p.id}>{p.name}{tag(p)}{p.active ? "" : " (off)"}</option>)}
        </select>
      </div>
      {err && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{err}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
        <label className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={allShown} disabled={!shown.length}
            onChange={(e) => setPicked(e.target.checked ? [...new Set([...picked, ...shown.map((r) => r.id)])] : picked.filter((id) => !shown.some((r) => r.id === id)))} />
          Select all shown
        </label>
        <span>{shown.length} of {rows.length} MSMEs</span>
      </div>

      <ul className="space-y-3">
        {!shown.length && <li className="card p-8 text-center text-sm text-slate-500">No MSMEs match.</li>}
        {shown.map((r) => {
          const onTeam = new Set([r.lead, ...r.team.map((t) => t.id)]);
          const addable = workers.filter((p) => !onTeam.has(p.id));
          const lead = byId.get(r.lead);
          const unallotted = !lead || lead.role === "admin";
          const isPicked = picked.includes(r.id);
          return (
            <li key={r.id} className={`card p-4 ${busy === r.id ? "opacity-60" : ""} ${isPicked ? "ring-2 ring-brand-400" : ""}`}>
              <div className="flex flex-wrap items-start gap-3">
                <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-brand-600" checked={isPicked} aria-label={`Select ${r.name}`}
                  onChange={(e) => setPicked((x) => (e.target.checked ? [...x, r.id] : x.filter((i) => i !== r.id)))} />
                <div className="min-w-0 flex-1">
                  <Link href={`/projects/${r.id}`} className="font-semibold hover:text-brand-700 hover:underline">{r.name}</Link>
                  {unallotted && <span className="chip ml-2 bg-amber-50 text-amber-800">Not allotted</span>}
                  <p className="text-xs text-slate-500">
                    {LEVEL[r.level] ?? r.level}{r.place ? ` · ${r.place}` : ""} · {r.final} final, {r.drafts} drafts · updated {new Date(r.updated).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                  </p>
                </div>
                <select className="input w-auto py-1.5 text-sm" value={r.status} disabled={busy === r.id} onChange={(e) => setStatus(r, e.target.value)} aria-label="Status">
                  {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,16rem)_1fr] sm:pl-7">
                <label className="block">
                  <span className="eyebrow">Lead consultant or SME</span>
                  <select className="input mt-1 py-2 text-sm" value={unallotted ? "" : r.lead} disabled={busy === r.id}
                    onChange={(e) => e.target.value && e.target.value !== r.lead && setLeadChange({ row: r, to: e.target.value })}>
                    {unallotted && <option value="">Choose…</option>}
                    {lead && !unallotted && !workers.some((s) => s.id === lead.id) && <option value={lead.id}>{lead.name} (off)</option>}
                    {workers.map((p) => <option key={p.id} value={p.id}>{p.name}{tag(p)}</option>)}
                  </select>
                </label>
                <div>
                  <span className="eyebrow">Team</span>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {!r.team.length && <span className="text-sm text-slate-400">Only the lead</span>}
                    {r.team.map((t) => {
                      const p = byId.get(t.id);
                      return (
                        <span key={t.id} className={`chip gap-1.5 py-1 pl-2.5 pr-1 ${t.role === "sme" ? "bg-accent-50 text-accent-600" : "bg-brand-50 text-brand-700"}`}>
                          {p?.name ?? "Removed login"}{t.role === "sme" ? " · SME" : ""}{p && !p.active ? " (off)" : ""}
                          <button className="grid h-5 w-5 place-items-center rounded-full hover:bg-black/10" aria-label={`Remove ${p?.name ?? ""}`}
                            disabled={busy === r.id} onClick={() => removeMember(r, t.id)}><Icon name="x" className="h-3 w-3" /></button>
                        </span>
                      );
                    })}
                    {!!addable.length && (
                      <select className="rounded-full border border-dashed border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-600" value=""
                        disabled={busy === r.id} onChange={(e) => e.target.value && addMember(r, e.target.value)} aria-label="Add person">
                        <option value="">+ Add person</option>
                        {addable.some((p) => p.role !== "sme") && <optgroup label="Consultants">{addable.filter((p) => p.role !== "sme").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>}
                        {addable.some((p) => p.role === "sme") && <optgroup label="SMEs">{addable.filter((p) => p.role === "sme").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>}
                      </select>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {picked.length > 0 && (
        <div className="fixed inset-x-0 bottom-[4.5rem] z-30 px-3 lg:bottom-4 lg:left-64">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-white shadow-xl">
            <span className="text-sm font-semibold">{picked.length} selected</span>
            <span className="flex-1" />
            <button className="btn-ghost px-3 py-2 text-white hover:bg-white/10" onClick={() => setPicked([])}>Clear</button>
            <button className="btn-primary px-3 py-2" onClick={() => setBulk(true)}><Icon name="users" className="h-4 w-4" />Allot…</button>
          </div>
        </div>
      )}

      {bulk && (
        <BulkAllot ids={picked} rows={rows} workers={workers} onClose={() => setBulk(false)}
          onDone={() => { setBulk(false); setPicked([]); router.refresh(); }} />
      )}

      {leadChange && (
        <LeadChange change={leadChange} people={byId} onClose={() => setLeadChange(null)}
          onDone={(keepOld) => {
            const { row, to } = leadChange;
            const old = byId.get(row.lead);
            setRows((rs) => rs.map((r) => r.id !== row.id ? r : {
              ...r, lead: to,
              team: [...r.team.filter((t) => t.id !== to), ...(keepOld && old ? [{ id: row.lead, role: old.role === "sme" ? "sme" as const : "consultant" as const }] : [])],
            }));
            setLeadChange(null); router.refresh();
          }} />
      )}
    </div>
  );
}

function BulkAllot({ ids, rows, workers, onClose, onDone }: {
  ids: string[]; rows: MsmeRow[]; workers: Person[]; onClose: () => void; onDone: () => void;
}) {
  const [to, setTo] = useState("");
  const [as, setAs] = useState<"lead" | "team">("lead");
  const [keep, setKeep] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const person = workers.find((w) => w.id === to);
  async function go() {
    if (!person) { setErr("Choose a consultant or SME."); return; }
    setBusy(true); setErr("");
    const sb = supabaseBrowser();
    const { data } = await sb.auth.getClaims();
    const me = data?.claims?.sub;
    const role = person.role === "sme" ? "sme" : "consultant";
    const chosen = rows.filter((r) => ids.includes(r.id));
    if (as === "lead") {
      const move = chosen.filter((r) => r.lead !== to);
      const { error } = await sb.from("projects").update({ owner_id: to }).in("id", move.map((r) => r.id));
      if (error) { setErr(error.message); setBusy(false); return; }
      await sb.from("project_members").delete().eq("consultant_id", to).in("project_id", move.map((r) => r.id));
      if (keep) {
        const old = move.filter((r) => workers.some((w) => w.id === r.lead));
        if (old.length) await sb.from("project_members").upsert(old.map((r) => ({
          project_id: r.id, consultant_id: r.lead, added_by: me,
          member_role: workers.find((w) => w.id === r.lead)?.role === "sme" ? "sme" : "consultant",
        })), { onConflict: "project_id,consultant_id", ignoreDuplicates: true });
      }
    } else {
      const add = chosen.filter((r) => r.lead !== to);
      const { error } = await sb.from("project_members").upsert(add.map((r) => ({ project_id: r.id, consultant_id: to, member_role: role, added_by: me })),
        { onConflict: "project_id,consultant_id", ignoreDuplicates: true });
      if (error) { setErr(error.message); setBusy(false); return; }
    }
    onDone();
  }
  return (
    <Sheet title={`Allot ${ids.length} MSME${ids.length === 1 ? "" : "s"}`} subtitle="Choose who will work on them." onClose={onClose} busy={busy}
      footer={<><button className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn-primary" onClick={go} disabled={busy || !to}>{busy ? "Saving…" : "Allot"}</button></>}>
      <div className="space-y-4">
        <label className="block">
          <span className="label">Consultant or SME</span>
          <select className="input" value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">{workers.length ? "Choose…" : "Create a consultant or SME login first"}</option>
            {workers.map((p) => <option key={p.id} value={p.id}>{p.name}{tag(p)}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          {([["lead", "As lead", "Main person for these MSMEs"], ["team", "Add to team", "Works alongside the lead"]] as const).map(([k, label, hint]) => (
            <button type="button" key={k} onClick={() => setAs(k)}
              className={`rounded-xl px-3 py-2.5 text-left text-sm ring-1 transition ${as === k ? "bg-brand-50 font-semibold text-brand-800 ring-brand-400" : "bg-white ring-slate-200 hover:ring-slate-300"}`}>
              {label}<span className="block text-[11px] font-normal text-slate-500">{hint}</span>
            </button>
          ))}
        </div>
        {as === "lead" && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
            Keep the current leads on the team
          </label>
        )}
        {err && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      </div>
    </Sheet>
  );
}

function LeadChange({ change, people, onClose, onDone }: {
  change: { row: MsmeRow; to: string }; people: Map<string, Person>; onClose: () => void; onDone: (keepOld: boolean) => void;
}) {
  const { row, to } = change;
  const oldName = people.get(row.lead)?.name ?? "the current lead";
  const [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function go() {
    setBusy(true); setErr("");
    const sb = supabaseBrowser();
    const { data } = await sb.auth.getClaims();
    const { error } = await sb.from("projects").update({ owner_id: to }).eq("id", row.id);
    if (error) { setErr(error.message); setBusy(false); return; }
    await sb.from("project_members").delete().eq("project_id", row.id).eq("consultant_id", to);
    const old = people.get(row.lead);
    if (keep && old && old.role !== "admin") await sb.from("project_members").upsert({ project_id: row.id, consultant_id: row.lead, member_role: old.role === "sme" ? "sme" : "consultant", added_by: data?.claims?.sub }, { onConflict: "project_id,consultant_id" });
    onDone(keep);
  }
  return (
    <Sheet title="Change the lead?" subtitle={row.name} onClose={onClose} busy={busy}
      footer={<><button className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn-primary" onClick={go} disabled={busy}>{busy ? "Saving…" : "Change lead"}</button></>}>
      <p className="text-sm text-slate-600">
        <b>{people.get(to)?.name}</b> becomes the lead (main) {people.get(to)?.role === "sme" ? "SME" : "consultant"} for this MSME.
      </p>
      {people.get(row.lead) && people.get(row.lead)!.role !== "admin" && (
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
          Keep {oldName} on the team
        </label>
      )}
      {err && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
    </Sheet>
  );
}
