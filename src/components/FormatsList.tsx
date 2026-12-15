"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import type { Skeleton, SkeletonPart } from "@/lib/zed/skeleton";
import { PRESENTATIONS, STYLES } from "@/lib/zed/styles";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

export interface FormatRow {
  id: string; name: string; mine: boolean; owner: string; docTitle: string; ref: string; parameter: string | null;
  style: string; styleId: string; skeleton: Skeleton | null; presentation: string; length: string; letterhead: boolean; fillIn: boolean; outline: string;
  shared: boolean; used: number; updated: string; source: { href: string; msme: string } | null;
}

const PRESENT: Record<string, string> = { auto: "Text and tables", text: "Mostly text", tables: "Mostly tables" };

export function FormatsList({ rows: initial, isAdmin }: { rows: FormatRow[]; isAdmin: boolean }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [view, setView] = useState<"mine" | "shared" | "all">(isAdmin ? "all" : "mine");
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<FormatRow | null>(null);
  const [del, setDel] = useState<FormatRow | null>(null);
  const [err, setErr] = useState("");
  // Take fresh rows from the server after a refresh.
  const [prev, setPrev] = useState(initial);
  if (prev !== initial) { setPrev(initial); setRows(initial); }

  const sb = supabaseBrowser();
  const mineCount = rows.filter((r) => r.mine).length;
  const shown = rows.filter((r) => (view === "all" ? true : view === "mine" ? r.mine : isAdmin ? r.shared : !r.mine))
    .filter((r) => { const s = q.trim().toLowerCase(); return !s || `${r.name} ${r.docTitle} ${r.ref} ${r.owner}`.toLowerCase().includes(s); });

  async function toggleShare(r: FormatRow) {
    setErr("");
    const { error } = await sb.from("format_templates").update({ shared: !r.shared }).eq("id", r.id);
    if (error) { setErr(error.message); return; }
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, shared: !r.shared } : x)));
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl bg-white p-1 ring-1 ring-slate-200">
          {(isAdmin
            ? [["all", `All (${rows.length})`], ["shared", `Shared (${rows.filter((r) => r.shared).length})`]] as const
            : [["mine", `Mine (${mineCount})`], ["shared", `Shared with me (${rows.length - mineCount})`]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setView(k)} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${view === k ? "bg-ink text-white" : "text-slate-600"}`}>{l}</button>
          ))}
        </div>
        <div className="relative min-w-[12rem] flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search formats…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      {err && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{err}</p>}

      {!shown.length ? (
        <div className="card grid place-items-center gap-2 p-10 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Icon name="layers" className="h-6 w-6" /></span>
          <p className="font-semibold">{view === "shared" ? "Nothing shared yet" : "No saved formats yet"}</p>
          <p className="max-w-md text-sm text-slate-500">
            {view === "shared" ? "When a consultant or SME shares a format, it shows here and everyone can use it." : isAdmin ? "When consultants and SMEs save the format of an approved document, it shows here for you to review and edit." : "Open a document you are happy with and press “Save as my format”. It then appears here and is used for the next MSME."}
          </p>
        </div>
      ) : (
        <ul className="card divide-y divide-slate-100">
          {shown.map((r) => (
            <li key={r.id}>
              <button className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${r.fillIn ? "bg-emerald-50 text-emerald-600" : "bg-brand-50 text-brand-600"}`}>
                  <Icon name={r.fillIn ? "clipboard" : "layers"} className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-medium">{r.name}</span>
                    {r.fillIn && <span className="chip bg-emerald-50 text-emerald-700">No AI needed</span>}
                    {r.shared && <span className="chip bg-violet-50 text-violet-700">Shared</span>}
                  </span>
                  <span className="block truncate text-xs text-slate-500">{r.ref ? `${r.ref} · ` : ""}{r.docTitle}{!r.mine && r.owner ? ` · by ${r.owner}` : ""}</span>
                </span>
                <span className="hidden shrink-0 text-right text-xs text-slate-500 sm:block">Used {r.used} time{r.used === 1 ? "" : "s"}</span>
                <Icon name="chevron" className={`h-4 w-4 shrink-0 text-slate-400 transition ${open === r.id ? "rotate-90" : ""}`} />
              </button>
              {open === r.id && (
                <div className="space-y-3 px-4 pb-4 sm:pl-[4.25rem]">
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    <span className="chip bg-slate-100 text-slate-700">Style: {r.style}</span>
                    <span className="chip bg-slate-100 text-slate-700">{PRESENT[r.presentation] ?? r.presentation}</span>
                    <span className="chip bg-slate-100 text-slate-700">Length: {r.length}</span>
                    <span className="chip bg-slate-100 text-slate-700">{r.letterhead ? "With letterhead" : "No letterhead"}</span>
                    <span className="chip bg-slate-100 text-slate-700 sm:hidden">Used {r.used}×</span>
                  </div>
                  {r.outline && (
                    <details className="rounded-xl bg-slate-50 p-3 text-sm">
                      <summary className="cursor-pointer font-medium">Outline that the next document follows</summary>
                      <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-slate-600">{r.outline}</pre>
                    </details>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {r.source && <Link href={r.source.href} className="btn-secondary px-3 py-2"><Icon name="file" className="h-4 w-4" />Original{r.source.msme ? ` (${r.source.msme})` : ""}</Link>}
                    {(r.mine || isAdmin) && <button className="btn-secondary px-3 py-2" onClick={() => setEdit(r)}><Icon name="edit" className="h-4 w-4" />Edit format</button>}
                    {(r.mine || isAdmin) && <button className="btn-secondary px-3 py-2" onClick={() => toggleShare(r)}><Icon name="users" className="h-4 w-4" />{r.shared ? "Stop sharing" : "Share with all consultants"}</button>}
                    {(r.mine || isAdmin) && <button className="btn-ghost px-3 py-2 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setDel(r)}><Icon name="trash" className="h-4 w-4" />Delete</button>}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {edit && <EditFormat row={edit} onClose={() => setEdit(null)} onSaved={(p) => { setRows((rs) => rs.map((x) => (x.id === edit.id ? { ...x, ...p } : x))); setEdit(null); router.refresh(); }} />}
      {del && <DeleteFormat row={del} onClose={() => setDel(null)} onDone={() => { setRows((rs) => rs.filter((x) => x.id !== del.id)); setDel(null); router.refresh(); }} />}
    </div>
  );
}

const LENGTHS = [["short", "Short"], ["standard", "Standard"], ["detailed", "Detailed"]] as const;

function partLabel(p: SkeletonPart) {
  switch (p.type) {
    case "paragraph": return `Paragraph, about ${Math.max(10, Math.round(p.words / 10) * 10)} words`;
    case "bullets": return `Bullet list, about ${p.count} points`;
    case "numbered": return `Numbered steps, about ${p.count}`;
    case "table": return `Table${p.caption ? ` “${p.caption}”` : ""}: ${p.columns.join(" | ")}`;
    case "signoff": return `Sign-off: ${(p.detail ?? []).join(", ")}`;
    case "orgchart": return "Organisation chart";
    case "flow": return "Flow chart";
    default: return "";
  }
}

/** Edit any setting of a saved format: name, look, layout, length, letterhead, sharing and the outline. */
function EditFormat({ row, onClose, onSaved }: { row: FormatRow; onClose: () => void; onSaved: (p: Partial<FormatRow>) => void }) {
  const [f, setF] = useState({ name: row.name, style_id: row.styleId, presentation: row.presentation, length: row.length, letterhead: row.letterhead, shared: row.shared });
  const [title, setTitle] = useState(row.skeleton?.title ?? "");
  const [parts, setParts] = useState<SkeletonPart[]>(row.skeleton?.parts ?? []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const isForm = !!row.skeleton?.form;
  const setPart = (i: number, p: SkeletonPart) => setParts((x) => x.map((y, j) => (j === i ? p : y)));
  const move = (i: number, d: -1 | 1) => setParts((x) => { const y = [...x]; const j = i + d; if (j < 0 || j >= y.length) return x; [y[i], y[j]] = [y[j], y[i]]; return y; });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) { setErr("Give the format a name."); return; }
    setBusy(true); setErr("");
    const skeleton: Skeleton | null = row.skeleton ? {
      ...row.skeleton,
      title: title.trim() || row.skeleton.title,
      parts: parts.filter((p) => p.type !== "heading" || p.text.trim()),
      ...(row.skeleton.form ? { form: { ...row.skeleton.form, title: title.trim() || row.skeleton.form.title } } : {}),
    } : null;
    const { error } = await supabaseBrowser().from("format_templates")
      .update({ ...f, name: f.name.trim(), ...(skeleton ? { skeleton } : {}) }).eq("id", row.id);
    if (error) { setErr(error.message); setBusy(false); return; }
    const style = STYLES.find((s) => s.id === f.style_id);
    onSaved({ ...f, name: f.name.trim(), styleId: f.style_id, style: style?.name ?? row.style, skeleton });
  }

  return (
    <Sheet title="Edit format" subtitle={`${row.ref ? `${row.ref} · ` : ""}${row.docTitle}`} onClose={onClose} busy={busy} wide
      footer={<><button className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn-primary" form="edit-format" disabled={busy}>{busy ? "Saving…" : "Save format"}</button></>}>
      <form id="edit-format" onSubmit={save} className="space-y-4">
        <label className="block"><span className="label">Name</span><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block"><span className="label">Style (whole design)</span>
            <select className="input" value={f.style_id} onChange={(e) => setF({ ...f, style_id: e.target.value })}>
              {STYLES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block"><span className="label">Layout</span>
            <select className="input" value={f.presentation} onChange={(e) => setF({ ...f, presentation: e.target.value })}>
              {PRESENTATIONS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="block"><span className="label">Length</span>
            <select className="input" value={f.length} onChange={(e) => setF({ ...f, length: e.target.value })}>
              {LENGTHS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        </div>
        <p className="-mt-2 text-xs text-slate-500">{STYLES.find((s) => s.id === f.style_id)?.description}</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={f.letterhead} onChange={(e) => setF({ ...f, letterhead: e.target.checked })} />Print on the MSME&apos;s letterhead</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={f.shared} onChange={(e) => setF({ ...f, shared: e.target.checked })} />Share with all consultants and SMEs</label>
        </div>

        {row.skeleton && (
          <div className="space-y-2">
            <label className="block"><span className="label">Title pattern ({"{Company}"} is replaced by each MSME&apos;s name)</span>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
            {isForm ? (
              <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">This is a fill-in form. It is copied as it is for each MSME with no AI, so its layout is edited in the document itself before saving the format again.</p>
            ) : (
              <>
                <span className="label">Outline the next documents follow</span>
                <ol className="space-y-1.5 rounded-xl bg-slate-50 p-2">
                  {parts.map((p, i) => (
                    <li key={i} className="flex items-center gap-1.5">
                      {p.type === "heading" ? (
                        <>
                          <select className="input w-20 shrink-0 px-2 py-1.5 text-xs" value={p.level} onChange={(e) => setPart(i, { ...p, level: Number(e.target.value) })} aria-label="Heading level">
                            {[1, 2, 3].map((l) => <option key={l} value={l}>H{l}</option>)}
                          </select>
                          <input className="input py-1.5 text-sm font-medium" value={p.text} onChange={(e) => setPart(i, { ...p, text: e.target.value })} aria-label="Heading" />
                        </>
                      ) : (
                        <span className="min-w-0 flex-1 truncate px-2 text-xs text-slate-600">{partLabel(p)}</span>
                      )}
                      <button type="button" className="btn-ghost shrink-0 px-1.5 py-1" onClick={() => move(i, -1)} aria-label="Move up" disabled={i === 0}><Icon name="chevron" className="h-3.5 w-3.5 -rotate-90" /></button>
                      <button type="button" className="btn-ghost shrink-0 px-1.5 py-1" onClick={() => move(i, 1)} aria-label="Move down" disabled={i === parts.length - 1}><Icon name="chevron" className="h-3.5 w-3.5 rotate-90" /></button>
                      <button type="button" className="btn-ghost shrink-0 px-1.5 py-1 text-red-600" onClick={() => setParts((x) => x.filter((_, j) => j !== i))} aria-label="Remove"><Icon name="x" className="h-3.5 w-3.5" /></button>
                    </li>
                  ))}
                </ol>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary px-3 py-1.5 text-sm" onClick={() => setParts((x) => [...x, { type: "heading", level: 2, text: "New section" }])}><Icon name="plus" className="h-4 w-4" />Heading</button>
                  <button type="button" className="btn-secondary px-3 py-1.5 text-sm" onClick={() => setParts((x) => [...x, { type: "paragraph", words: 80 }])}><Icon name="plus" className="h-4 w-4" />Paragraph</button>
                  <button type="button" className="btn-secondary px-3 py-1.5 text-sm" onClick={() => setParts((x) => [...x, { type: "numbered", count: 6 }])}><Icon name="plus" className="h-4 w-4" />Steps</button>
                </div>
              </>
            )}
          </div>
        )}
        {err && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      </form>
    </Sheet>
  );
}

function DeleteFormat({ row, onClose, onDone }: { row: FormatRow; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function go() {
    setBusy(true);
    const { error } = await supabaseBrowser().from("format_templates").delete().eq("id", row.id);
    if (error) { setErr(error.message); setBusy(false); return; }
    onDone();
  }
  return (
    <Sheet title="Delete this format?" subtitle={row.name} onClose={onClose} busy={busy}
      footer={<><button className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn-danger" onClick={go} disabled={busy}>Delete format</button></>}>
      <p className="text-sm text-slate-600">Documents already made with it stay as they are. New documents of this type will be written fresh until you save a format again.</p>
      {err && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
    </Sheet>
  );
}
