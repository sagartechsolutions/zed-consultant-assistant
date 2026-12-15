"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PARAMETERS } from "@/lib/zed/catalogue";
import { Icon } from "./Icon";

export interface DocRow {
  id: string; projectId: string; title: string; milestone: string; parameter: string | null; status: string;
  label: string | null; version: number; updated: string; msme: string;
}
type F = { status: string; milestone: string; parameter: string; project: string; q: string };

const PARAM = new Map(PARAMETERS.map((p) => [p.id, p]));
const STATUS: [string, string][] = [["", "Final and drafts"], ["final", "Final"], ["draft", "Drafts"], ["archived", "Archived"]];
const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function DocumentsBrowser({ docs, initial, isAdmin }: { docs: DocRow[]; initial: F; isAdmin: boolean }) {
  const [f, setF] = useState<F>(initial);
  const set = (patch: Partial<F>) => {
    const next = { ...f, ...patch };
    setF(next);
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  };
  const projects = useMemo(() => [...new Map(docs.map((d) => [d.projectId, d.msme])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [docs]);
  const base = useMemo(() => docs.filter((d) =>
    (!f.milestone || d.milestone === f.milestone) && (!f.parameter || d.parameter === f.parameter) && (!f.project || d.projectId === f.project)
    && (!f.q.trim() || `${d.title} ${d.msme}`.toLowerCase().includes(f.q.trim().toLowerCase()))), [docs, f]);
  const counts = useMemo(() => ({
    "": base.filter((d) => d.status !== "archived").length,
    final: base.filter((d) => d.status === "final").length,
    draft: base.filter((d) => d.status === "draft").length,
    archived: base.filter((d) => d.status === "archived").length,
  }) as Record<string, number>, [base]);
  const shown = base.filter((d) => (f.status ? d.status === f.status : d.status !== "archived"));
  const any = f.milestone || f.parameter || f.project || f.q;

  return (
    <div className="space-y-5">
      <div className="anim-rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Documents</h1>
          <p className="text-sm text-slate-500">{isAdmin ? "Every document on the platform." : "Documents of the MSMEs you work on."} Click a row to open it.</p>
        </div>
        {isAdmin && <Link href="/admin/backup" className="btn-secondary px-3 py-2"><Icon name="download" className="h-4 w-4" />Download as ZIP</Link>}
      </div>

      <div className="anim-rise flex gap-1.5 overflow-x-auto" style={{ "--d": "60ms" } as React.CSSProperties}>
        {STATUS.map(([k, l]) => (
          <button key={k} type="button" onClick={() => set({ status: k })}
            className={`chip shrink-0 px-3 py-1.5 transition ${f.status === k ? "bg-ink text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300"}`}>
            {l} <span className="opacity-60">{counts[k]}</span>
          </button>
        ))}
      </div>

      <div className="anim-rise grid gap-2 sm:grid-cols-2 lg:grid-cols-4" style={{ "--d": "100ms" } as React.CSSProperties}>
        <label className="relative block">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input py-2 pl-9 text-sm" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search title or MSME" />
        </label>
        <select className="input py-2 text-sm" value={f.project} onChange={(e) => set({ project: e.target.value })} aria-label="MSME">
          <option value="">All MSMEs</option>
          {projects.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
        </select>
        <select className="input py-2 text-sm" value={f.parameter} onChange={(e) => set({ parameter: e.target.value })} aria-label="Parameter">
          <option value="">All parameters</option>
          {PARAMETERS.map((p) => <option key={p.id} value={p.id}>P{p.no} {p.name}</option>)}
        </select>
        <select className="input py-2 text-sm" value={f.milestone} onChange={(e) => set({ milestone: e.target.value })} aria-label="Milestone">
          <option value="">M2 and M3</option><option value="M2">M2 only</option><option value="M3">M3 only</option>
        </select>
      </div>
      {any && <button type="button" className="text-sm font-semibold text-brand-700 hover:underline" onClick={() => set({ milestone: "", parameter: "", project: "", q: "" })}>Clear filters</button>}

      {!shown.length ? (
        <div className="card grid place-items-center gap-2 p-10 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500"><Icon name="file" /></span>
          <p className="font-semibold">No documents here</p>
          <p className="text-sm text-slate-500">Try another filter, or prepare documents from an MSME&apos;s Documents tab.</p>
        </div>
      ) : (
        <ul className="card divide-y divide-slate-100 overflow-hidden">
          {shown.slice(0, 400).map((d, i) => {
            const p = d.parameter ? PARAM.get(d.parameter) : undefined;
            return (
              <li key={d.id} className="anim-rise" style={{ "--d": `${Math.min(i, 15) * 30}ms` } as React.CSSProperties}>
                <Link href={`/projects/${d.projectId}/documents/${d.id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50 sm:px-5">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${d.status === "final" ? "bg-emerald-50 text-emerald-600" : d.status === "draft" ? "bg-amber-50 text-amber-600" : "bg-slate-100 text-slate-500"}`}>
                    <Icon name={d.status === "final" ? "lock" : d.status === "draft" ? "edit" : "archive"} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{d.title}</span>
                    <span className="block truncate text-xs text-slate-500">{d.msme} · {d.milestone}{p ? ` · P${p.no} ${p.name}` : ""} · v{d.version} · {date(d.updated)}</span>
                  </span>
                  <span className={`chip hidden sm:inline-flex ${d.status === "final" ? "bg-emerald-50 text-emerald-700" : d.status === "draft" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
                    {d.status === "final" ? "Final" : d.status === "draft" ? "Draft" : d.label || "Archived"}
                  </span>
                  <Icon name="chevron" className="h-4 w-4 shrink-0 text-slate-300" />
                </Link>
              </li>
            );
          })}
          {shown.length > 400 && <li className="px-5 py-3 text-sm text-slate-500">Showing the latest 400 of {shown.length}. Use the filters to narrow the list.</li>}
        </ul>
      )}
    </div>
  );
}
