"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { STYLES, type FormatStyle } from "@/lib/zed/styles";
import { supabaseBrowser } from "@/lib/supabase/browser";

export function StyleSwatch({ s, active, onClick }: { s: FormatStyle; active: boolean; onClick: () => void }) {
  const band = s.header === "band";
  return (
    <button type="button" onClick={onClick}
      className={`card overflow-hidden text-left transition ${active ? "ring-2 ring-brand-600" : "hover:ring-gray-400"}`}>
      <div className="h-28 bg-white p-2" style={{ fontFamily: s.cssFont }}>
        <div className="mb-1 text-center text-[9px] font-bold" style={{ background: band ? `#${s.headingColor}` : undefined, color: band ? "#fff" : `#${s.headingColor}`, borderBottom: s.header === "rule" ? `2px solid #${s.accentColor}` : undefined, border: s.header === "box" ? `1px solid #${s.accentColor}` : undefined }}>
          COMPANY NAME
        </div>
        <div className="mb-1 text-[8px] font-bold" style={{ color: `#${s.headingColor}` }}>{s.headingCase === "upper" ? "1. PURPOSE" : "1. Purpose"}</div>
        <div className="mb-1 h-1 w-full rounded bg-gray-200" /><div className="mb-1.5 h-1 w-4/5 rounded bg-gray-200" />
        <div className="grid grid-cols-3 gap-px text-[6px]">
          {[0, 1, 2].map((i) => <div key={i} className="h-2.5" style={{ background: `#${s.tableHeaderFill}`, outline: "1px solid #ccc" }} />)}
          {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-2.5 bg-white" style={{ outline: "1px solid #ddd" }} />)}
        </div>
      </div>
      <div className="border-t border-gray-100 p-2.5">
        <p className="text-sm font-semibold">{s.name}</p>
        <p className="text-xs text-gray-500">{s.description}</p>
      </div>
    </button>
  );
}

export function StylePicker({ project }: { project: { id: string; default_style: string; letterhead: boolean; default_length: string; writing_tone: string } }) {
  const router = useRouter();
  const [style, setStyle] = useState(project.default_style);
  const [letterhead, setLetterhead] = useState(project.letterhead);
  const [length, setLength] = useState(project.default_length);
  const [tone, setTone] = useState(project.writing_tone);
  const [msg, setMsg] = useState<string | null>(null);

  async function save() {
    setMsg("Saving…");
    const r = await fetch(`/api/projects/${project.id}/style`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ style, letterhead, scope: "project" }),
    });
    const { error } = await supabaseBrowser().from("projects").update({ default_length: length, writing_tone: tone }).eq("id", project.id);
    setMsg(r.ok && !error ? "Saved. All drafts now use this format; finalized documents keep theirs." : "Could not save.");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <section>
        <h2 className="mb-1 text-lg font-semibold">Default format for this MSME</h2>
        <p className="mb-3 text-sm text-gray-500">Every document uses this unless you change it on the document itself.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {STYLES.map((s) => <StyleSwatch key={s.id} s={s} active={style === s.id} onClick={() => setStyle(s.id)} />)}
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
        {msg && <span className="text-sm text-gray-600">{msg}</span>}
        <button className="btn-primary" onClick={save}>Apply to whole project</button>
      </div>
    </div>
  );
}
