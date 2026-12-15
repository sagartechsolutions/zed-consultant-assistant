"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "./Icon";

export interface ProjectCard {
  id: string; name: string; level: string; place: string; shared: boolean; confirmed: boolean;
  final: number; drafts: number; pct: number; updated: string;
}

export function ProjectSearch({ projects }: { projects: ProjectCard[] }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? projects.filter((p) => `${p.name} ${p.place} ${p.level}`.toLowerCase().includes(t)) : projects;
  }, [q, projects]);
  return (
    <section className="space-y-4">
      {projects.length > 3 && (
        <label className="relative block max-w-md">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search MSMEs" />
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((p) => (
          <Link key={p.id} href={`/projects/${p.id}`} className="card group flex flex-col gap-4 p-5 transition hover:-translate-y-0.5 hover:ring-brand-300">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-semibold leading-snug group-hover:text-brand-700">{p.name}</h2>
                {p.place && <p className="mt-0.5 truncate text-xs text-slate-500">{p.place}</p>}
              </div>
              <span className={`chip capitalize ${p.level === "gold" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"}`}>{p.level}</span>
            </div>
            <div>
              <div className="mb-1.5 flex justify-between text-xs text-slate-500"><span>Documents finalized</span><span className="font-semibold text-slate-700">{p.pct}%</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-600" style={{ width: `${p.pct}%` }} /></div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="chip bg-emerald-50 text-emerald-700">{p.final} final</span>
              {p.drafts > 0 && <span className="chip bg-amber-50 text-amber-800">{p.drafts} draft{p.drafts === 1 ? "" : "s"}</span>}
              {!p.confirmed && <span className="chip bg-red-50 text-red-700">Profile to confirm</span>}
              {p.shared && <span className="chip bg-brand-50 text-brand-700">Shared with you</span>}
              <span className="ml-auto text-slate-400">{new Date(p.updated).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
            </div>
          </Link>
        ))}
        {!shown.length && <p className="text-sm text-slate-500">No MSME matches “{q}”.</p>}
      </div>
    </section>
  );
}
