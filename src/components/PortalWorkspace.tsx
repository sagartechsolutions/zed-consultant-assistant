"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { VoiceInput } from "./VoiceInput";
import { KpiForm } from "./KpiForm";
import { ParamInputs, type ObsFields } from "./ParamInputs";
import { MEETING_FIELDS, fieldsFor, portalRequirements, type PortalField } from "@/lib/zed/portal";
import type { Milestone } from "@/lib/zed/types";

export interface PortalEntry {
  id: string; ref: string; parameter_no: number | null;
  fields: Record<string, string | number>; copied: Record<string, string>; updated_at: string;
}

const TITLES: Record<Milestone, string> = {
  M1: "Milestone 1: Basic Diagnostic Study, Handholding Action Plan and Technology Intervention",
  M2: "Milestone 2: Progress Review 1",
  M3: "Milestone 3: Progress Review 2",
};

/**
 * Portal text for one milestone, laid out in the same order as the ZED portal,
 * with a Copy button on every field so the consultant can paste it straight in.
 */
export function PortalWorkspace({ project, milestone, entries, kpi, kpiBaseline }: {
  project: { id: string; msme_name: string; target_level: "silver" | "gold"; understanding_confirmed_at: string | null };
  milestone: Milestone;
  entries: PortalEntry[];
  kpi?: Record<string, string | number>;
  kpiBaseline?: Record<string, string | number>;
}) {
  const router = useRouter();
  const groups = useMemo(() => portalRequirements(project.target_level), [project.target_level]);
  const byRef = useMemo(() => new Map(entries.map((e) => [e.ref, e])), [entries]);
  const [notes, setNotes] = useState(String(byRef.get("notes")?.fields.notes ?? ""));
  const [progress, setProgress] = useState<{ done: number; total: number; current: string; log: string[] } | null>(null);
  const [open, setOpen] = useState<number | null>(groups[0]?.parameter.no ?? null);

  const total = groups.reduce((a, g) => a + g.requirements.length, 0);
  const written = groups.reduce((a, g) => a + g.requirements.filter((r) => byRef.has(r.no)).length, 0);

  async function run(jobs: { label: string; body: object }[]) {
    const log: string[] = [];
    let notesSent = false;
    for (let i = 0; i < jobs.length; i++) {
      setProgress({ done: i, total: jobs.length, current: jobs[i].label, log: [...log] });
      try {
        const res = await fetch(`/api/projects/${project.id}/portal`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ milestone, ...jobs[i].body, ...(notesSent ? {} : { notes }) }),
        });
        notesSent = true;
        const j = await res.json();
        if (!res.ok) throw new Error(j.error);
        log.push(`✓ ${jobs[i].label}${j.rewrittenForUniqueness ? ` (${j.rewrittenForUniqueness} sentences reworded to stay unique)` : ""}`);
      } catch (e) {
        log.push(`✗ ${jobs[i].label}: ${(e as Error).message}`);
      }
    }
    setProgress({ done: jobs.length, total: jobs.length, current: "", log });
    router.refresh();
  }

  const allJobs = [
    ...groups.map((g) => ({ label: `${g.parameter.no}. ${g.parameter.name}`, body: { parameterNo: g.parameter.no } })),
    { label: "Meetings, trainings and final comments", body: { meetings: true } },
  ];

  if (!project.understanding_confirmed_at) {
    return (
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <div className="card p-6 text-center text-slate-600">
          Confirm the company understanding on the <Link className="font-semibold text-brand-700" href={`/projects/${project.id}`}>Company profile</Link> tab first.
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{TITLES[milestone]}</h1>
          <p className="text-sm text-slate-500">
            {project.msme_name} · <span className="capitalize">{project.target_level}</span> · {written} of {total} requirements written
          </p>
        </div>
        <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-sm">
          {(["M1", "M2", "M3"] as Milestone[]).map((m) => (
            <Link key={m} href={`/projects/${project.id}/portal/${m.toLowerCase()}`}
              className={`rounded-md px-3 py-1.5 font-semibold ${m === milestone ? "bg-white shadow-sm" : "text-slate-500"}`}>{m}</Link>
          ))}
        </div>
      </div>

      <section className="card space-y-3 p-4">
        <div>
          <h2 className="font-semibold">{milestone === "M1" ? "Overall observations for M1 (optional)" : `Overall progress notes for ${milestone} (optional)`}</h2>
          <p className="text-sm text-slate-500">
            {milestone === "M1"
              ? "M1 has no documents: it is the baseline report typed into the portal. Give your observations here for the whole unit, or parameter-wise inside each parameter below (or both). I turn them into correct, polished portal comments. Type or speak in English or Marathi."
              : "What has been done since the last visit: documents put in use, records started, displays, training given, what is still pending. You can also add notes parameter-wise below."}
          </p>
        </div>
        <textarea className="input min-h-28" value={notes} onChange={(e) => setNotes(e.target.value)}
          placeholder={milestone === "M1" ? "e.g. No written SOPs. Cleaning done daily by helper, no record. Fire extinguishers present, expired refill tag on one. No PPE register…" : "e.g. Cleaning SOP displayed near CNC area, housekeeping sheet filled for 3 weeks, HIRA prepared but not yet reviewed…"} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <VoiceInput projectId={project.id} onText={(t) => setNotes((n) => (n ? n + "\n" : "") + t)} />
          <button className="btn-primary" disabled={!!progress && progress.done < progress.total} onClick={() => run(allJobs)}>
            {written ? `Rewrite all ${milestone} text` : `Write all ${milestone} text`}
          </button>
        </div>
        {progress && (
          <div className="rounded-lg bg-slate-50 p-3 text-sm">
            {progress.done < progress.total ? (
              <p className="font-medium">Writing {progress.current}… ({progress.done + 1} of {progress.total})</p>
            ) : <p className="font-medium">Done.</p>}
            <div className="mt-2 h-1.5 overflow-hidden rounded bg-slate-200">
              <div className="h-full bg-brand-600 transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            </div>
            {progress.log.length > 0 && <ul className="mt-2 space-y-0.5 text-slate-600">{progress.log.map((l, i) => <li key={i}>{l}</li>)}</ul>}
          </div>
        )}
      </section>

      <KpiForm key={milestone} projectId={project.id} milestone={milestone} initial={kpi} baseline={kpiBaseline} />

      {groups.map((g) => {
        const done = g.requirements.filter((r) => byRef.has(r.no)).length;
        const isOpen = open === g.parameter.no;
        return (
          <section key={g.parameter.no} className="card overflow-hidden">
            <button className="flex w-full items-center justify-between gap-3 p-4 text-left" onClick={() => setOpen(isOpen ? null : g.parameter.no)}>
              <span className="font-semibold">{g.parameter.no}. {g.parameter.name}</span>
              <span className="whitespace-nowrap text-sm text-slate-500">{done}/{g.requirements.length} {isOpen ? "▴" : "▾"}</span>
            </button>
            {isOpen && (
              <div className="space-y-4 border-t border-slate-100 p-4">
                <ParamInputs projectId={project.id} milestone={milestone} parameterNo={g.parameter.no}
                  initial={byRef.get(`obs-${g.parameter.no}`)?.fields as ObsFields | undefined} />
                <div className="flex justify-end">
                  <button className="btn-primary" disabled={!!progress && progress.done < progress.total}
                    onClick={() => run([{ label: `${g.parameter.no}. ${g.parameter.name}`, body: { parameterNo: g.parameter.no } }])}>
                    {done ? "Rewrite this parameter from my inputs" : "Write this parameter from my inputs"}
                  </button>
                </div>
                {g.requirements.map((r) => (
                  <RequirementCard key={r.no} no={r.no} text={r.text} entry={byRef.get(r.no)} fields={fieldsFor(milestone)} projectId={project.id} />
                ))}
              </div>
            )}
          </section>
        );
      })}

      <section className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Meetings, trainings and closing</h2>
          <button className="btn-secondary" disabled={!!progress && progress.done < progress.total}
            onClick={() => run([{ label: "Meetings, trainings and final comments", body: { meetings: true } }])}>
            {byRef.get("meetings") ? "Rewrite" : "Write"}
          </button>
        </div>
        {byRef.get("meetings")
          ? MEETING_FIELDS[milestone].map((f) => <FieldRow key={f.key} field={f} entry={byRef.get("meetings")!} projectId={project.id} />)
          : <p className="text-sm text-slate-500">Not written yet.</p>}
      </section>
    </main>
  );
}

function RequirementCard({ no, text, entry, fields, projectId }: { no: string; text: string; entry?: PortalEntry; fields: PortalField[]; projectId: string }) {
  const sections = [...new Set(fields.map((f) => f.section))];
  return (
    <div className="rounded-lg ring-1 ring-slate-200">
      <p className="rounded-t-lg bg-slate-50 px-3 py-2 text-sm font-semibold"><span className="mr-2 text-brand-700">{no}</span>{text}</p>
      {!entry ? <p className="px-3 py-3 text-sm text-slate-500">Not written yet.</p> : (
        <div className="space-y-3 p-3">
          {sections.map((s) => (
            <div key={s}>
              {sections.length > 1 && <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">{s}</p>}
              <div className="space-y-2">{fields.filter((f) => f.section === s).map((f) => <FieldRow key={f.key} field={f} entry={entry} projectId={projectId} />)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FieldRow({ field, entry, projectId }: { field: PortalField; entry: PortalEntry; projectId: string }) {
  const [value, setValue] = useState(String(entry.fields[field.key] ?? ""));
  const [copied, setCopied] = useState(Boolean(entry.copied?.[field.key]));
  const [dirty, setDirty] = useState(false);

  async function save(v: string) {
    setDirty(false);
    await fetch(`/api/portal/${entry.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: { [field.key]: field.kind === "number" ? Number(v) || 0 : v } }),
    });
  }
  const [polishing, setPolishing] = useState(false);
  async function polish() {
    if (!value.trim()) return;
    setPolishing(true);
    try {
      const res = await fetch("/api/ai/polish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: value, label: field.label, projectId }) });
      const j = await res.json();
      if (res.ok && j.text) { setValue(j.text); await save(j.text); }
    } finally { setPolishing(false); }
  }
  async function copy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    fetch(`/api/portal/${entry.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ copied: field.key }) });
  }

  return (
    <div className="grid gap-1 sm:grid-cols-[11rem_1fr_auto] sm:items-start sm:gap-3">
      <label className="pt-1 text-xs font-semibold text-slate-600">{field.label}</label>
      {field.kind === "choice" ? (
        <select className="input py-1.5" value={value} onChange={(e) => { setValue(e.target.value); save(e.target.value); }}>
          {field.options!.map((o) => <option key={o}>{o}</option>)}
        </select>
      ) : field.kind === "number" ? (
        <input className="input py-1.5 sm:w-28" inputMode="numeric" value={value}
          onChange={(e) => { setValue(e.target.value.replace(/\D/g, "")); setDirty(true); }} onBlur={() => dirty && save(value)} />
      ) : (
        <textarea className="input min-h-16 py-1.5 text-sm leading-relaxed [field-sizing:content]" value={value}
          onChange={(e) => { setValue(e.target.value); setDirty(true); }} onBlur={() => dirty && save(value)} />
      )}
      <div className="flex gap-1 sm:flex-col">
      {field.kind === "text" && (
        <button onClick={polish} disabled={polishing || !value.trim()} title="Correct grammar and make it clear and professional, keeping your meaning"
          className="btn bg-white px-3 py-1.5 text-xs text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50">{polishing ? "…" : "✨ Polish"}</button>
      )}
      <button onClick={copy} className={`btn px-3 py-1.5 text-xs ring-1 ${copied ? "bg-green-50 text-green-700 ring-green-300" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`}>
        {copied ? "✓ Copied" : "Copy"}
      </button>
      </div>
    </div>
  );
}
