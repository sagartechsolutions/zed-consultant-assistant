"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PRESENTATIONS, STYLES, type FormatStyle } from "@/lib/zed/styles";
import { DocumentView } from "./DocumentView";
import type { DocControl, DocumentContent } from "@/lib/zed/types";
import { supabaseBrowser } from "@/lib/supabase/browser";

const SAMPLE: DocumentContent = {
  title: "SOP for Housekeeping",
  blocks: [
    { type: "heading", level: 1, text: "1. Purpose" },
    { type: "paragraph", text: "To keep every work area clean, safe and orderly so that defects, accidents and searching time are reduced." },
    { type: "heading", level: 1, text: "2. Responsibility" },
    { type: "bullets", items: ["Supervisor: daily check of all zones", "Operators: clean own machine at shift end"] },
    { type: "table", caption: "", columns: ["Area", "Frequency", "Risk"], rows: [["CNC zone", "Daily", "Medium"], ["Store", "Weekly", "Low"], ["Scrap yard", "Daily", "High"]] },
  ],
};
const SAMPLE_CONTROL: DocControl = { docNo: "PP/02/SOP/2.1.2", issueDate: "15-12-2026", revision: "00", revisionDate: "-", preparedBy: "", approvedBy: "", orientation: "portrait" };

/** A real, scaled-down page in this style, so the consultant sees the whole design and not only colours. */
export function StyleSwatch({ s, active, onClick }: { s: FormatStyle; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className={`card overflow-hidden text-left transition ${active ? "ring-2 ring-brand-600" : "hover:ring-slate-400"}`}>
      <div className="relative h-44 overflow-hidden bg-slate-100">
        <div className="pointer-events-none absolute left-1/2 top-2 w-[210mm] origin-top -translate-x-1/2 scale-[0.27] [&_.doc-page]:!m-0 [&_.doc-page]:!shadow-none">
          <DocumentView content={SAMPLE} style={s} control={SAMPLE_CONTROL} companyName="Prantai Packwell" companyAddress="MIDC Sinnar, Nashik" letterhead draft={false} />
        </div>
      </div>
      <div className="border-t border-slate-100 p-2.5">
        <p className="text-sm font-semibold">{s.name}</p>
        <p className="text-xs text-slate-500">{s.description}</p>
      </div>
    </button>
  );
}

export function StylePicker({ project }: { project: { id: string; default_style: string; letterhead: boolean; default_length: string; writing_tone: string; default_presentation?: string | null } }) {
  const router = useRouter();
  const [style, setStyle] = useState(project.default_style);
  const [letterhead, setLetterhead] = useState(project.letterhead);
  const [length, setLength] = useState(project.default_length);
  const [tone, setTone] = useState(project.writing_tone);
  const [presentation, setPresentation] = useState(project.default_presentation ?? "auto");
  const [msg, setMsg] = useState<string | null>(null);

  async function save() {
    setMsg("Saving…");
    const r = await fetch(`/api/projects/${project.id}/style`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ style, letterhead, scope: "project" }),
    });
    const { error } = await supabaseBrowser().from("projects").update({ default_length: length, writing_tone: tone, default_presentation: presentation }).eq("id", project.id);
    setMsg(r.ok && !error ? "Saved. All drafts now use this format; finalized documents keep theirs." : "Could not save.");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <section>
        <h2 className="mb-1 text-lg font-semibold">Default design for this MSME</h2>
        <p className="mb-3 text-sm text-slate-500">Each design changes the whole page: header layout, headings, tables, lists, spacing, font and colour. Every document uses it unless you change it on the document itself.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {STYLES.map((s) => <StyleSwatch key={s.id} s={s} active={style === s.id} onClick={() => setStyle(s.id)} />)}
        </div>
      </section>
      <section className="card space-y-2 p-5">
        <h2 className="text-lg font-semibold">How content is written</h2>
        <p className="text-sm text-slate-500">Tables are never compulsory. This applies to documents written from now on; you can also choose it each time you prepare documents.</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {PRESENTATIONS.map((p) => (
            <label key={p.id} className={`cursor-pointer rounded-xl p-3 ring-1 ${presentation === p.id ? "bg-brand-50 ring-brand-600" : "ring-slate-200 hover:ring-slate-400"}`}>
              <input type="radio" className="sr-only" checked={presentation === p.id} onChange={() => setPresentation(p.id)} />
              <p className="font-semibold">{p.name}</p><p className="text-xs text-slate-500">{p.hint}</p>
            </label>
          ))}
        </div>
      </section>
      <section className="card grid gap-4 p-5 sm:grid-cols-3">
        <label className="flex items-center gap-3 text-sm font-medium">
          <input type="checkbox" className="h-5 w-5" checked={letterhead} onChange={(e) => setLetterhead(e.target.checked)} />
          Print company letterhead
        </label>
        <div>
          <label className="label">Default length</label>
          <select className="input" value={length} onChange={(e) => setLength(e.target.value)}>
            <option value="short">Short</option><option value="standard">Standard</option><option value="detailed">Detailed</option>
          </select>
        </div>
        <div>
          <label className="label">Writing tone</label>
          <select className="input" value={tone} onChange={(e) => setTone(e.target.value)}>
            <option value="formal">Formal</option>
            <option value="simple">Very simple (for shop floor)</option>
            <option value="technical">Technical</option>
            <option value="friendly">Friendly and motivating</option>
          </select>
        </div>
      </section>
      <div className="flex items-center justify-end gap-3">
        {msg && <span className="text-sm text-slate-600">{msg}</span>}
        <button className="btn-primary" onClick={save}>Apply to whole project</button>
      </div>
    </div>
  );
}
