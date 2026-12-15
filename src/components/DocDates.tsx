"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { overridesOf, showIso, type ControlOverrides } from "@/lib/zed/control";
import type { DocControl } from "@/lib/zed/types";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

const toIso = (shown: string) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(shown); return m ? `${m[3]}-${m[2]}-${m[1]}` : ""; };

/** Edit the control block of one document: number, issue date, revision number and revision date. Works on final documents too. */
export function DocDatesSheet({ docId, raw, control, onClose }: { docId: string; raw: unknown; control: DocControl; onClose: () => void }) {
  const router = useRouter();
  const o = overridesOf(raw);
  const [docNo, setDocNo] = useState(o.docNo ?? "");
  const [issue, setIssue] = useState(o.issueDate ?? toIso(control.issueDate));
  const [rev, setRev] = useState(o.revision ?? control.revision);
  const [revDate, setRevDate] = useState(o.revisionDate ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save(next: ControlOverrides) {
    setBusy(true); setErr(null);
    const clean = Object.fromEntries(Object.entries(next).filter(([, v]) => typeof v === "string" && v.trim()).map(([k, v]) => [k, (v as string).trim()]));
    const { error } = await supabaseBrowser().from("documents").update({ control: clean }).eq("id", docId);
    setBusy(false);
    if (error) { setErr(error.message); return; }
    onClose(); router.refresh();
  }
  const autoIssue = toIso(control.issueDate) === issue && !o.issueDate;

  return (
    <Sheet title="Document dates and number" subtitle="Shown in the header of the document, its Word file and its print." onClose={onClose} busy={busy}
      footer={<>
        <button className="btn-ghost mr-auto" disabled={busy} onClick={() => save({})}>Use automatic values</button>
        <button className="btn-secondary" disabled={busy} onClick={onClose}>Cancel</button>
        <button className="btn-primary" disabled={busy || !/^\d{4}-\d{2}-\d{2}$/.test(issue)}
          onClick={() => save({ docNo, issueDate: autoIssue ? undefined : issue, revision: rev === "00" && !o.revision ? undefined : rev, revisionDate: revDate || undefined })}>
          {busy ? "Saving…" : "Save"}
        </button>
      </>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Issue date</span>
          <input type="date" className="input" value={issue} onChange={(e) => setIssue(e.target.value)} required />
          {/^\d{4}-\d{2}-\d{2}$/.test(issue) && <span className="mt-1 block text-xs text-slate-500">On the document: {showIso(issue)}</span>}
        </label>
        <label className="block"><span className="label">Revision no.</span>
          <input className="input" value={rev} onChange={(e) => setRev(e.target.value.slice(0, 6))} placeholder="00" inputMode="numeric" />
        </label>
        <label className="block"><span className="label">Revision date</span>
          <input type="date" className="input" value={revDate} onChange={(e) => setRevDate(e.target.value)} />
          <span className="mt-1 block text-xs text-slate-500">{revDate ? `On the document: ${showIso(revDate)}` : `Empty: ${control.revisionDate === "—" ? "shows a dash for the first issue" : `shows ${control.revisionDate}`}`}.</span>
        </label>
        <label className="block"><span className="label">Document no.</span>
          <input className="input" value={docNo} onChange={(e) => setDocNo(e.target.value.slice(0, 60))} placeholder={o.docNo ? "" : control.docNo} />
          <span className="mt-1 block text-xs text-slate-500">Empty: {o.docNo ? "the automatic number" : control.docNo}.</span>
        </label>
      </div>
      <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
        These can be changed at any time, also after the document is finalized. The document text itself stays locked once final.
      </p>
      {err && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
    </Sheet>
  );
}

/** Set one issue date for every document of a milestone of one MSME (or go back to the date each was prepared). */
export function MilestoneDatesSheet({ projectId, milestone, current, count, onClose }: {
  projectId: string; milestone: string; current: string | null; count: number; onClose: () => void;
}) {
  const router = useRouter();
  const [date, setDate] = useState(current ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function save(value: string | null) {
    setBusy(true); setErr(null);
    const { error } = await supabaseBrowser().rpc("set_milestone_issue_date", { p_project: projectId, p_milestone: milestone, p_date: value });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    onClose(); router.refresh();
  }
  return (
    <Sheet title={`Issue date for all ${milestone} documents`} subtitle={`${count} document${count === 1 ? "" : "s"} now, and every one you prepare later in ${milestone}.`} onClose={onClose} busy={busy}
      footer={<>
        {current && <button className="btn-ghost mr-auto" disabled={busy} onClick={() => save(null)}>Use the day each was prepared</button>}
        <button className="btn-secondary" disabled={busy} onClick={onClose}>Cancel</button>
        <button className="btn-primary" disabled={busy || !/^\d{4}-\d{2}-\d{2}$/.test(date)} onClick={() => save(date)}>{busy ? "Saving…" : "Apply to all"}</button>
      </>}>
      <label className="block max-w-xs"><span className="label">Issue date</span>
        <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        {/^\d{4}-\d{2}-\d{2}$/.test(date) && <span className="mt-1 block text-xs text-slate-500">On the documents: {showIso(date)}</span>}
      </label>
      <p className="mt-3 text-sm text-slate-600">
        {current ? <>Now: <b>{showIso(current)}</b> for all {milestone} documents.</> : <>Now: each document shows the day it was prepared.</>}
        {" "}A date you set on one document is replaced by this one. You can still change single documents afterwards from their Dates button.
      </p>
      {err && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
    </Sheet>
  );
}

export function DatesButton({ onClick, label = "Dates" }: { onClick: () => void; label?: string }) {
  return <button className="btn-secondary px-3 py-2" onClick={onClick}><Icon name="calendar" className="h-4 w-4" />{label}</button>;
}
