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
  final: number; drafts: number; team: { id: string; role: "consultant" | "msme" }[];
}

const LEVEL: Record<string, string> = { bronze: "Bronze", silver: "Silver", gold: "Gold" };
const STATUS = { active: "In progress", completed: "Completed", archived: "Archived" } as Record<string, string>;

export function AdminMsmes({ rows: initial, people, initialPerson }: { rows: MsmeRow[]; people: Person[]; initialPerson: string }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [person, setPerson] = useState(initialPerson);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [leadChange, setLeadChange] = useState<{ row: MsmeRow; to: string } | null>(null);
  // Take fresh rows from the server after a refresh.
  const [prev, setPrev] = useState(initial);
  if (prev !== initial) { setPrev(initial); setRows(initial); }

  const byId = new Map(people.map((p) => [p.id, p]));
  const staff = people.filter((p) => p.active && p.role !== "msme");
  const shown = rows.filter((r) => {
    if (person && r.lead !== person && !r.team.some((t) => t.id === person)) return false;
    const s = q.trim().toLowerCase();
    return !s || r.name.toLowerCase().includes(s) || r.place.toLowerCase().includes(s);
  });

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
    const role = p.role === "msme" ? "msme" : "consultant";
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
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-[1fr,auto]">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search MSME or place…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input sm:w-64" value={person} onChange={(e) => setPerson(e.target.value)} aria-label="Show MSMEs of">
          <option value="">Everyone&apos;s MSMEs</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.name}{p.role === "msme" ? " (MSME login)" : ""}{p.active ? "" : " (off)"}</option>)}
        </select>
      </div>
      {err && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{err}</p>}
      <p className="text-sm text-slate-500">{shown.length} of {rows.length} MSMEs</p>

      <ul className="space-y-3">
        {!shown.length && <li className="card p-8 text-center text-sm text-slate-500">No MSMEs match.</li>}
        {shown.map((r) => {
          const onTeam = new Set([r.lead, ...r.team.map((t) => t.id)]);
          const addable = people.filter((p) => p.active && !onTeam.has(p.id));
          const lead = byId.get(r.lead);
          return (
            <li key={r.id} className={`card p-4 ${busy === r.id ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/projects/${r.id}`} className="font-semibold hover:text-brand-700 hover:underline">{r.name}</Link>
                  <p className="text-xs text-slate-500">
                    {LEVEL[r.level] ?? r.level}{r.place ? ` · ${r.place}` : ""} · {r.final} final, {r.drafts} drafts · updated {new Date(r.updated).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                  </p>
                </div>
                <select className="input w-auto py-1.5 text-sm" value={r.status} disabled={busy === r.id} onChange={(e) => setStatus(r, e.target.value)} aria-label="Status">
                  {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,16rem),1fr]">
                <label className="block">
                  <span className="eyebrow">Lead consultant</span>
                  <select className="input mt-1 py-2 text-sm" value={r.lead} disabled={busy === r.id}
                    onChange={(e) => e.target.value !== r.lead && setLeadChange({ row: r, to: e.target.value })}>
                    {!lead && <option value={r.lead}>Unknown</option>}
                    {lead && !staff.some((s) => s.id === lead.id) && <option value={lead.id}>{lead.name} (off)</option>}
                    {staff.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
                <div>
                  <span className="eyebrow">Team</span>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {!r.team.length && <span className="text-sm text-slate-400">Only the lead</span>}
                    {r.team.map((t) => {
                      const p = byId.get(t.id);
                      return (
                        <span key={t.id} className={`chip gap-1.5 py-1 pl-2.5 pr-1 ${t.role === "msme" ? "bg-accent-50 text-accent-600" : "bg-brand-50 text-brand-700"}`}>
                          {p?.name ?? "Removed login"}{t.role === "msme" ? " · MSME" : ""}{p && !p.active ? " (off)" : ""}
                          <button className="grid h-5 w-5 place-items-center rounded-full hover:bg-black/10" aria-label={`Remove ${p?.name ?? ""}`}
                            disabled={busy === r.id} onClick={() => removeMember(r, t.id)}><Icon name="x" className="h-3 w-3" /></button>
                        </span>
                      );
                    })}
                    {!!addable.length && (
                      <select className="rounded-full border border-dashed border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-600" value=""
                        disabled={busy === r.id} onChange={(e) => e.target.value && addMember(r, e.target.value)} aria-label="Add person">
                        <option value="">+ Add person</option>
                        <optgroup label="Consultants">{addable.filter((p) => p.role !== "msme").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
                        <optgroup label="MSME logins">{addable.filter((p) => p.role === "msme").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
                      </select>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {leadChange && (
        <LeadChange change={leadChange} people={byId} onClose={() => setLeadChange(null)}
          onDone={(keepOld) => {
            const { row, to } = leadChange;
            setRows((rs) => rs.map((r) => r.id !== row.id ? r : {
              ...r, lead: to,
              team: [...r.team.filter((t) => t.id !== to), ...(keepOld ? [{ id: row.lead, role: "consultant" as const }] : [])],
            }));
            setLeadChange(null); router.refresh();
          }} />
      )}
    </div>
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
    if (keep) await sb.from("project_members").upsert({ project_id: row.id, consultant_id: row.lead, member_role: "consultant", added_by: data?.claims?.sub }, { onConflict: "project_id,consultant_id" });
    onDone(keep);
  }
  return (
    <Sheet title="Change the lead consultant?" subtitle={row.name} onClose={onClose} busy={busy}
      footer={<><button className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn-primary" onClick={go} disabled={busy}>{busy ? "Saving…" : "Change lead"}</button></>}>
      <p className="text-sm text-slate-600">
        <b>{people.get(to)?.name}</b> becomes the lead (main) consultant for this MSME.
      </p>
      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
        Keep {oldName} on the team
      </label>
      {err && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
    </Sheet>
  );
}
