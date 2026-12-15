"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

export interface FormatRow {
  id: string; name: string; mine: boolean; owner: string; docTitle: string; ref: string; parameter: string | null;
  style: string; presentation: string; length: string; letterhead: boolean; fillIn: boolean; outline: string;
  shared: boolean; used: number; updated: string; source: { href: string; msme: string } | null;
}

const PRESENT: Record<string, string> = { auto: "Text and tables", text: "Mostly text", tables: "Mostly tables" };

export function FormatsList({ rows: initial, isAdmin }: { rows: FormatRow[]; isAdmin: boolean }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [view, setView] = useState<"mine" | "shared">("mine");
  const [open, setOpen] = useState<string | null>(null);
  const [rename, setRename] = useState<FormatRow | null>(null);
  const [del, setDel] = useState<FormatRow | null>(null);
  const [err, setErr] = useState("");
  // Take fresh rows from the server after a refresh.
  const [prev, setPrev] = useState(initial);
  if (prev !== initial) { setPrev(initial); setRows(initial); }

  const sb = supabaseBrowser();
  const mineCount = rows.filter((r) => r.mine).length;
  const shown = rows.filter((r) => (view === "mine" ? r.mine : !r.mine))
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
          {([["mine", `Mine (${mineCount})`], ["shared", `${isAdmin ? "Others'" : "Shared with me"} (${rows.length - mineCount})`]] as const).map(([k, l]) => (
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
          <p className="font-semibold">{view === "mine" ? "No saved formats yet" : "Nothing shared yet"}</p>
          <p className="max-w-md text-sm text-slate-500">
            {view === "mine" ? "Open a document you are happy with and press “Save as my format”. It then appears here and is used for the next MSME." : "When another consultant shares a format, it shows here and you can use it too."}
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
                    {(r.mine || isAdmin) && <button className="btn-secondary px-3 py-2" onClick={() => setRename(r)}><Icon name="edit" className="h-4 w-4" />Rename</button>}
                    {(r.mine || isAdmin) && <button className="btn-secondary px-3 py-2" onClick={() => toggleShare(r)}><Icon name="users" className="h-4 w-4" />{r.shared ? "Stop sharing" : "Share with all consultants"}</button>}
                    {(r.mine || isAdmin) && <button className="btn-ghost px-3 py-2 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setDel(r)}><Icon name="trash" className="h-4 w-4" />Delete</button>}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {rename && <RenameFormat row={rename} onClose={() => setRename(null)} onSaved={(name) => { setRows((rs) => rs.map((x) => (x.id === rename.id ? { ...x, name } : x))); setRename(null); router.refresh(); }} />}
      {del && <DeleteFormat row={del} onClose={() => setDel(null)} onDone={() => { setRows((rs) => rs.filter((x) => x.id !== del.id)); setDel(null); router.refresh(); }} />}
    </div>
  );
}

function RenameFormat({ row, onClose, onSaved }: { row: FormatRow; onClose: () => void; onSaved: (name: string) => void }) {
  const [name, setName] = useState(row.name);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { error } = await supabaseBrowser().from("format_templates").update({ name: name.trim() }).eq("id", row.id);
    if (error) { setErr(error.message); setBusy(false); return; }
    onSaved(name.trim());
  }
  return (
    <Sheet title="Rename format" onClose={onClose} busy={busy}
      footer={<><button className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn-primary" form="rename-format" disabled={busy || !name.trim()}>Save</button></>}>
      <form id="rename-format" onSubmit={save}>
        <label className="block"><span className="label">Name</span><input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} /></label>
        {err && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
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
