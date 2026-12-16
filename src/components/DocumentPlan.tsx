"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./Icon";
import { MilestoneDatesSheet } from "./DocDates";
import { ParamInputs } from "./ParamInputs";
import { PreparePanel, type RefRow, type TemplateRow } from "./PreparePanel";
import { docTypesFor, parameterById, type DocType } from "@/lib/zed/catalogue";
import { prepareDocument } from "@/lib/prepare";
import { answeredCount, questionsFor } from "@/lib/zed/questions";
import { showIso } from "@/lib/zed/control";
import type { Level, Milestone } from "@/lib/zed/types";
import type { DocRow, ProjectRow } from "./ProjectWorkspace";
import { subjectsFor, type CompanyDetails } from "@/lib/zed/details";

interface PlanRow { key: string; dt: DocType; subject?: string; doc?: DocRow }
interface Group { key: string; no: number | null; name: string; rows: PlanRow[] }
type Queue = { rows: PlanRow[]; index: number; state: "running" | "pausing" | "paused" | "done"; log: { title: string; ok: boolean; note: string }[] };

const refKey = (ref: string) => ref.split(".").map((x) => (/^\d+$/.test(x) ? x.padStart(3, "0") : x)).join(".");

/**
 * Documents for M2 and M3, as a step-by-step plan: one document at a time, in requirement order,
 * with an optional run of several in a row that can be paused or stopped.
 */
export function DocumentPlan({ project, details, documents, templates, references, answers, userId, canFinalize, initialPrepare, initialMilestone }: {
  project: ProjectRow; details: CompanyDetails; documents: DocRow[]; templates: TemplateRow[]; references: RefRow[];
  answers: Record<number, Record<string, string>>; userId: string; canFinalize: boolean; initialPrepare?: string; initialMilestone?: Milestone;
}) {
  const router = useRouter();
  const [milestone, setMilestone] = useState<Milestone>(() => initialMilestone ?? (documents.some((d) => d.milestone === "M3") ? "M3" : "M2"));
  const [extra, setExtra] = useState<Record<string, string[]>>({});
  const [datesOpen, setDatesOpen] = useState(false);
  const [panel, setPanel] = useState<PlanRow | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [queue, setQueue] = useState<Queue | null>(null);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const ctrl = useRef<AbortController | null>(null);
  const pauseRef = useRef(false);

  const groups = useMemo<Group[]>(() => {
    const live = documents.filter((d) => d.status !== "archived" && d.milestone === milestone);
    const types = docTypesFor(project.target_level as Level, milestone).sort((a, b) => refKey(a.ref).localeCompare(refKey(b.ref)));
    const out = new Map<string, Group>();
    for (const dt of types) {
      const p = dt.parameter ? parameterById(dt.parameter) : null;
      const gk = p ? String(p.no).padStart(2, "0") : "00";
      if (!out.has(gk)) out.set(gk, { key: gk, no: p?.no ?? null, name: p ? p.name : "Milestone documents", rows: [] });
      const g = out.get(gk)!;
      if (dt.perItem) {
        // The real list from Company details comes first; the company notes are used only while it is empty.
        const fromDetails = subjectsFor(details, dt.perItem.kind);
        const fromProfile = !fromDetails.length && dt.perItem.profileKey ? project.profile?.[dt.perItem.profileKey] : undefined;
        const subjects = new Set<string>([
          ...fromDetails,
          ...(Array.isArray(fromProfile) ? fromProfile.map((x) => (typeof x === "string" ? x : String(Object.values(x as object)[0] ?? ""))) : []),
          ...live.filter((d) => d.doc_type === dt.id && d.subject).map((d) => d.subject!),
          ...(extra[dt.id] ?? []),
        ].map((s) => s.trim()).filter(Boolean));
        for (const subject of subjects) {
          const doc = pick(live.filter((d) => d.doc_type === dt.id && (d.subject ?? "") === subject));
          g.rows.push({ key: `${dt.id}::${subject}`, dt, subject, doc });
        }
        if (!subjects.size) g.rows.push({ key: `${dt.id}::`, dt });
      } else {
        g.rows.push({ key: dt.id, dt, doc: pick(live.filter((d) => d.doc_type === dt.id)) });
      }
    }
    return [...out.values()].sort((a, b) => a.key.localeCompare(b.key));
  }, [documents, milestone, project.target_level, project.profile, details, extra]);

  const rows = groups.flatMap((g) => g.rows);
  const ready = rows.filter((r) => !r.dt.perItem || r.subject);
  const final = rows.filter((r) => r.doc?.status === "final").length;
  const drafts = rows.filter((r) => r.doc?.status === "draft").length;
  const nextRow = ready.find((r) => !r.doc);
  const pct = rows.length ? Math.round((final / rows.length) * 100) : 0;
  const templatesFor = (dt: DocType) => templates.filter((t) => t.doc_type === dt.id);

  // Opened from a document page with ?prepare=<docTypeId>
  const [autoOpened, setAutoOpened] = useState(false);
  if (initialPrepare && !autoOpened) {
    const r = initialPrepare === "next" ? nextRow : ready.find((x) => x.dt.id === initialPrepare && !x.doc);
    setAutoOpened(true);
    if (r) setPanel(r);
  }

  async function runQueue(list: PlanRow[]) {
    pauseRef.current = false;
    const q: Queue = { rows: list, index: 0, state: "running", log: [] };
    setQueue(q); setSelecting(false); setPicked(new Set());
    for (let i = 0; i < list.length; i++) {
      if (pauseRef.current) { setQueue((x) => x && { ...x, index: i, state: "paused" }); return; }
      setQueue((x) => x && { ...x, index: i });
      const r = list[i];
      const c = new AbortController(); ctrl.current = c;
      try {
        const done = await prepareDocument(project.id, {
          docTypeId: r.dt.id, milestone: milestone as "M2" | "M3", subject: r.subject, mode: "auto",
          secondLanguage: r.dt.shopFloor ? "mr" : undefined,
        }, () => {}, c.signal);
        q.log.push({ title: done.title, ok: true, note: done.how === "no-ai" ? "from your form, no AI" : done.how === "format" ? "from your format" : "written fresh" });
      } catch (e) {
        if (c.signal.aborted) { q.log.push({ title: r.dt.title, ok: false, note: "stopped" }); setQueue((x) => x && { ...x, index: i, state: "paused", log: [...q.log] }); router.refresh(); return; }
        q.log.push({ title: r.dt.title, ok: false, note: (e as Error).message });
      }
      setQueue((x) => x && { ...x, log: [...q.log] });
      router.refresh();
    }
    setQueue((x) => x && { ...x, index: list.length, state: "done" });
  }
  const resume = () => queue && runQueue(queue.rows.slice(queue.index));

  const toggleGroup = (k: string) => setOpenGroups((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const nextAfter = (r: PlanRow) => ready.find((x) => !x.doc && x.key !== r.key && rows.indexOf(x) > rows.indexOf(r)) ?? ready.find((x) => !x.doc && x.key !== r.key);

  return (
    <div className="space-y-4">
      {datesOpen && (
        <MilestoneDatesSheet projectId={project.id} milestone={milestone} current={project.doc_dates?.[milestone] ?? null}
          count={documents.filter((d) => d.milestone === milestone && d.status !== "archived").length} onClose={() => setDatesOpen(false)} />
      )}
      {/* milestone switch and progress */}
      <section className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {(["M2", "M3"] as const).map((m) => (
              <button key={m} onClick={() => setMilestone(m)} className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${milestone === m ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>{m}</button>
            ))}
          </div>
          <p className="text-sm text-slate-500">{milestone === "M2" ? "Implementation & Progress Review 1" : "Implementation & Progress Review 2"}</p>
          <div className="ml-auto flex flex-wrap gap-2">
            <Link href={`/projects/${project.id}/portal/${milestone.toLowerCase()}`} className="btn-secondary px-3 py-2"><Icon name="clipboard" className="h-4 w-4" />{milestone} portal text</Link>
            <button className="btn-secondary px-3 py-2" onClick={() => setDatesOpen(true)} title={`Issue date for all ${milestone} documents`}>
              <Icon name="calendar" className="h-4 w-4" />{project.doc_dates?.[milestone] ? showIso(project.doc_dates[milestone]) : "Dates"}
            </button>
            {documents.some((d) => d.milestone === milestone && d.status !== "archived") && (
              <a className="btn-secondary px-3 py-2" href={`/api/projects/${project.id}/zip?milestone=${milestone}`} download><Icon name="download" className="h-4 w-4" />ZIP</a>
            )}
          </div>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <div className="mb-1.5 flex justify-between text-sm"><span className="font-semibold">{final} of {rows.length} finalized</span><span className="text-slate-500">{drafts} draft{drafts === 1 ? "" : "s"} to review</span></div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-emerald-500 transition-all" style={{ width: `${pct}%` }} /></div>
          </div>
          {!queue && (
            <div className="flex flex-wrap gap-2">
              {nextRow && <button className="btn-primary max-w-full shrink sm:max-w-[26rem]" onClick={() => setPanel(nextRow)}><Icon name="play" className="h-4 w-4 shrink-0" /><span className="truncate">Next: {short(nextRow)}</span></button>}
              <button className={selecting ? "btn-secondary ring-brand-500" : "btn-secondary"} onClick={() => { setSelecting(!selecting); setPicked(new Set()); }}>
                {selecting ? "Cancel" : "Prepare several"}
              </button>
            </div>
          )}
        </div>
        {selecting && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-brand-50 p-3 text-sm text-brand-900">
            <span>Tick the documents to prepare one after another. You can pause or stop at any time.</span>
            <button className="btn-ghost px-2 py-1 text-brand-700" onClick={() => setPicked(new Set(ready.filter((r) => !r.doc).map((r) => r.key)))}>Tick all not started</button>
            <button className="btn-primary ml-auto" disabled={!picked.size} onClick={() => runQueue(ready.filter((r) => picked.has(r.key)))}>Start {picked.size || ""}</button>
          </div>
        )}
      </section>

      {/* run of several */}
      {queue && (
        <section className="card sticky top-16 z-10 space-y-3 p-4 ring-2 ring-brand-200">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                {queue.state === "done" ? `Finished ${queue.log.filter((l) => l.ok).length} of ${queue.rows.length}` :
                  queue.state === "paused" ? `Paused after ${queue.index} of ${queue.rows.length}` :
                    `Preparing ${queue.index + 1} of ${queue.rows.length}: ${short(queue.rows[queue.index])}`}
                {queue.state === "pausing" && " · will pause after this one"}
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(Math.min(queue.index, queue.rows.length) / queue.rows.length) * 100}%` }} /></div>
            </div>
            {queue.state === "running" && <button className="btn-secondary" onClick={() => { pauseRef.current = true; setQueue((x) => x && { ...x, state: "pausing" }); }}><Icon name="pause" className="h-4 w-4" />Pause</button>}
            {(queue.state === "running" || queue.state === "pausing") && <button className="btn-danger" onClick={() => { pauseRef.current = true; ctrl.current?.abort(); }}><Icon name="stop" className="h-4 w-4" />Stop now</button>}
            {queue.state === "paused" && queue.index < queue.rows.length && <button className="btn-primary" onClick={resume}><Icon name="play" className="h-4 w-4" />Resume</button>}
            {(queue.state === "paused" || queue.state === "done") && <button className="btn-ghost" onClick={() => setQueue(null)}>Close</button>}
          </div>
          {queue.log.length > 0 && (
            <ul className="max-h-40 space-y-1 overflow-y-auto text-sm">
              {queue.log.map((l, i) => <li key={i} className={l.ok ? "text-emerald-700" : "text-red-700"}>{l.ok ? "✓" : "✗"} {l.title} <span className="text-slate-500">· {l.note}</span></li>)}
            </ul>
          )}
        </section>
      )}

      {/* the plan */}
      {groups.map((g) => {
        const doneCount = g.rows.filter((r) => r.doc?.status === "final").length;
        const open = openGroups.has(g.key) || (nextRow && g.rows.includes(nextRow)) || g.rows.some((r) => r.doc?.status === "draft");
        const answered = g.no ? answeredCount(g.no, answers[g.no]) : 0;
        return (
          <section key={g.key} className="card overflow-hidden">
            <button className="flex w-full items-center gap-3 p-4 text-left" onClick={() => toggleGroup(g.key)}>
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-bold ${doneCount === g.rows.length ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                {doneCount === g.rows.length ? <Icon name="check" className="h-4 w-4" /> : g.no ?? "★"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{g.name}</span>
                <span className="block text-xs text-slate-500">{doneCount} of {g.rows.length} finalized{g.no ? ` · questionnaire ${answered}/${questionsFor(g.no).length}` : ""}</span>
              </span>
              <Icon name="down" className={`h-4 w-4 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
            </button>
            {open && (
              <div className="space-y-3 border-t border-slate-100 p-3 sm:p-4">
                {g.no && (
                  <details className="group">
                    <summary className="cursor-pointer list-none text-sm font-semibold text-amber-800">
                      <span className="inline-flex items-center gap-1"><Icon name="edit" className="h-4 w-4" />Your observations and opinion for {g.name} ({milestone})</span>
                    </summary>
                    <div className="mt-2"><ParamInputs compact projectId={project.id} milestone={milestone} parameterNo={g.no} /></div>
                  </details>
                )}
                <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl ring-1 ring-slate-100">
                  {g.rows.map((r) => (
                    <li key={r.key} className="flex items-center gap-3 px-3 py-2.5">
                      {selecting && (!r.dt.perItem || r.subject) && !r.doc && (
                        <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={picked.has(r.key)}
                          onChange={() => setPicked((s) => { const n = new Set(s); if (n.has(r.key)) n.delete(r.key); else n.add(r.key); return n; })} />
                      )}
                      <span className="w-12 shrink-0 font-mono text-xs text-slate-400">{r.dt.ref}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium leading-snug">{r.dt.title}{r.subject ? <span className="text-slate-500"> – {r.subject}</span> : null}</span>
                        <span className="mt-0.5 flex flex-wrap gap-1">
                          {templatesFor(r.dt).length > 0 && <span className="chip bg-violet-50 text-violet-700"><Icon name="layers" className="h-3 w-3" />format saved</span>}
                          {r.dt.perItem && !r.subject && <span className="text-xs text-slate-500">Add a {r.dt.perItem.kind} below</span>}
                        </span>
                      </span>
                      {r.doc ? (
                        <Link href={`/projects/${project.id}/documents/${r.doc.id}`} className="flex items-center gap-2">
                          <StatusPill status={r.doc.status} />
                          <Icon name="chevron" className="h-4 w-4 text-slate-400" />
                        </Link>
                      ) : (!r.dt.perItem || r.subject) && !selecting && !queue ? (
                        <button className="btn-secondary px-3 py-1.5" onClick={() => setPanel(r)}>Prepare</button>
                      ) : null}
                    </li>
                  ))}
                </ul>
                {g.rows.filter((r) => r.dt.perItem).map((r) => r.dt).filter((dt, i, a) => a.indexOf(dt) === i).map((dt) => (
                  <AddSubject key={dt.id} kind={dt.perItem!.kind} title={dt.title} onAdd={(s) => setExtra((x) => ({ ...x, [dt.id]: [...(x[dt.id] ?? []), s] }))} />
                ))}
                {g.rows.some((r) => r.dt.perItem) && (
                  <p className="text-xs text-slate-500">
                    The {[...new Set(g.rows.filter((r) => r.dt.perItem).map((r) => r.dt.perItem!.kind))].map((k) => (k === "process" ? "process steps" : `${k}s`)).join(" and ")} listed here come from{" "}
                    <a className="font-semibold text-brand-700 underline" href="?tab=profile">Company details</a>. Add them there once with their IDs; every machine-wise, process-wise and zone-wise document then follows.
                  </p>
                )}
              </div>
            )}
          </section>
        );
      })}
      {!canFinalize && <p className="text-center text-xs text-slate-500">Your consultant reviews and finalizes each document.</p>}

      {panel && (
        <PreparePanel
          projectId={project.id} msmeName={project.msme_name} milestone={milestone} dt={panel.dt} subject={panel.subject}
          templates={templatesFor(panel.dt)} references={references.filter((x) => x.doc_type === panel.dt.id)} userId={userId}
          defaults={{ length: project.default_length, presentation: project.default_presentation ?? "auto" }}
          onClose={() => setPanel(null)} onSaved={() => router.refresh()}
          next={(() => { const n = nextAfter(panel); return n ? { label: short(n), open: () => { setPanel(null); setTimeout(() => setPanel(n), 0); } } : undefined; })()}
        />
      )}
    </div>
  );
}

function pick(list: DocRow[]) {
  return list.find((d) => d.status === "final") ?? list.find((d) => d.status === "draft");
}
const short = (r: PlanRow) => (r.subject ? `${r.dt.title} – ${r.subject}` : r.dt.title);

export function StatusPill({ status }: { status: string }) {
  if (status === "final") return <span className="chip bg-emerald-100 text-emerald-800"><Icon name="lock" className="h-3 w-3" />Final</span>;
  if (status === "draft") return <span className="chip bg-amber-100 text-amber-800">Draft · review</span>;
  return <span className="chip bg-slate-200 text-slate-700">Archived</span>;
}

function AddSubject({ kind, title, onAdd }: { kind: string; title: string; onAdd: (s: string) => void }) {
  const [v, setV] = useState("");
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(""); } }}>
      <input className="input py-2 text-sm" value={v} onChange={(e) => setV(e.target.value)} placeholder={`Add a ${kind} for “${title}”, e.g. ${kind === "machine" ? "CNC lathe 2" : kind === "process" ? "Powder coating" : "Store area"}`} />
      <button className="btn-secondary px-3" disabled={!v.trim()}><Icon name="plus" className="h-4 w-4" /></button>
    </form>
  );
}
