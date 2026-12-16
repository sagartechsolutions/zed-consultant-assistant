"use client";
import { Fragment, useRef, useState } from "react";
import { Icon } from "./Icon";
import { PeopleTab } from "./PeopleTab";
import { saveOrQueue } from "@/lib/offline";
import { filePayload } from "@/lib/upload";
import { supabaseBrowser } from "@/lib/supabase/browser";
import {
  DETAIL_SECTIONS, fieldsFromProfile, fieldsOf, rowsFromProfile, rowsOf, sectionCount, splitPasted,
  type CompanyDetails, type DetailFields, type DetailRow, type DetailSection,
} from "@/lib/zed/details";

type Value = DetailRow[] | DetailFields;
const newId = () => Math.random().toString(36).slice(2, 10);
const plural = (noun: string, n: number) => (n === 1 ? noun : noun === "person" ? "people" : `${noun}s`);
const mainKey = (s: DetailSection) => s.columns[0]?.key ?? "name";
const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
const hasValue = (r: DetailRow) => Object.entries(r).some(([k, v]) => k !== "id" && String(v ?? "").trim());

/**
 * The company's real lists, on the Company tab. Fourteen sections shown as tiles; one opens at a time.
 * Every change saves by itself (offline too) and is used by every document written afterwards.
 */
export function CompanyDetailsPanel({ projectId, profile, details, onChange, employees, onEmployees, initialOpen }: {
  projectId: string; profile: Record<string, unknown> | null; details: CompanyDetails;
  onChange: (key: string, value: Value) => void; employees: number; onEmployees: (n: number) => void; initialOpen?: string;
}) {
  const [open, setOpen] = useState<string | null>(initialOpen ?? null);
  const [status, setStatus] = useState("");
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const editorRef = useRef<HTMLDivElement>(null);

  const count = (s: DetailSection) => (s.kind === "employees" ? employees : sectionCount(details, s));
  const filled = DETAIL_SECTIONS.filter((s) => count(s) > 0).length;
  const pct = Math.round((filled / DETAIL_SECTIONS.length) * 100);

  function update(key: string, value: Value, delay = 700) {
    onChange(key, value);
    clearTimeout(timers.current[key]);
    setStatus("Saving…");
    timers.current[key] = setTimeout(() => void persist(key, value), delay);
  }
  async function persist(key: string, value: Value) {
    const data = Array.isArray(value) ? value.filter(hasValue) : value;
    const r = await saveOrQueue({
      key: `details:${projectId}:${key}`, table: "company_details", kind: "upsert",
      values: { project_id: projectId, section: key, data }, onConflict: "project_id,section",
    });
    setStatus(r === "saved" ? "All changes saved" : r === "queued" ? "Saved on this device · will sync when online" : `Not saved: ${r.error}`);
  }

  // Lists that are still empty but were mentioned in the company notes
  const fillable = DETAIL_SECTIONS.filter((s) => {
    if (count(s) > 0) return false;
    if (s.kind === "fields") return Object.keys(fieldsFromProfile(profile)).length > 0;
    return s.kind === "list" && rowsFromProfile(profile, s.key).length > 0;
  });
  function fillAll() {
    for (const s of fillable) {
      if (s.kind === "fields") update(s.key, { ...fieldsOf(details, s.key), ...fieldsFromProfile(profile) }, 0);
      else update(s.key, rowsFromProfile(profile, s.key).map((r) => ({ ...r, id: newId() }) as DetailRow), 0);
    }
  }

  function toggle(key: string) {
    const next = open === key ? null : key;
    setOpen(next);
    if (next) requestAnimationFrame(() => editorRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }

  const groups = [
    { title: "Main details", hint: "These make the biggest difference to the documents.", list: DETAIL_SECTIONS.filter((s) => s.core) },
    { title: "More details (optional)", hint: "Fill what you have. Each one sharpens a few more documents.", list: DETAIL_SECTIONS.filter((s) => !s.core) },
  ];
  const openSection = DETAIL_SECTIONS.find((s) => s.key === open);

  return (
    <section className="card space-y-5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">Company details</h2>
          <p className="text-sm text-slate-500">Real lists from the unit. Documents use them exactly: every machine in the PM plan, every instrument in the calibration plan, every step in the process flow. Nothing is compulsory.</p>
        </div>
        <div className="w-full sm:w-56">
          <div className="flex items-baseline justify-between text-xs font-semibold text-slate-500"><span>{filled} of {DETAIL_SECTIONS.length} filled</span><span>{pct}%</span></div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-emerald-500 transition-[width] duration-700" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      {fillable.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-50 p-3 text-sm">
          <span className="text-brand-800"><Icon name="sparkles" className="mr-1 inline h-4 w-4" />Your company notes mention {fillable.map((s) => s.short.toLowerCase()).join(", ")}. Start these lists from the notes, then add IDs and details.</span>
          <button className="btn-primary" onClick={fillAll}>Fill from company notes</button>
        </div>
      )}

      {groups.map((g) => (
        <div key={g.title} className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-x-2"><h3 className="text-sm font-bold text-slate-800">{g.title}</h3><p className="text-xs text-slate-500">{g.hint}</p></div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            {g.list.map((s, i) => {
              const n = count(s); const on = open === s.key;
              return (
                <button key={s.key} onClick={() => toggle(s.key)} aria-expanded={on}
                  style={{ "--d": `${i * 40}ms` } as React.CSSProperties}
                  className={`anim-rise group flex min-w-0 items-center gap-2.5 rounded-2xl p-2.5 text-left ring-1 transition-colors ${on ? "bg-brand-600 text-white shadow-md shadow-brand-600/25 ring-brand-600" : n ? "bg-emerald-50/70 ring-emerald-200 hover:ring-emerald-400" : "bg-white ring-slate-200 hover:ring-brand-300"}`}>
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${on ? "bg-white/15" : n ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500 group-hover:text-brand-600"}`}>
                    <Icon name={s.icon} className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold leading-tight" title={s.title}>{s.short}</span>
                    <span className={`block truncate text-xs ${on ? "text-white/80" : n ? "text-emerald-700" : "text-slate-400"}`}>
                      {n ? (s.kind === "fields" ? "Filled" : `${n} ${plural(s.noun, n)}`) : "Not added"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {openSection && g.list.includes(openSection) && (
            <div ref={editorRef} className="anim-rise scroll-mt-24 rounded-2xl bg-slate-50/70 p-3 ring-1 ring-slate-200 sm:p-4">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="flex items-center gap-2 font-semibold"><Icon name={openSection.icon} className="h-5 w-5 text-brand-600" />{openSection.title}</h3>
                  <p className="text-sm text-slate-500">{openSection.why}</p>
                </div>
                <button className="btn-ghost px-2" onClick={() => setOpen(null)} aria-label="Close"><Icon name="x" className="h-4 w-4" /></button>
              </div>
              {openSection.kind === "fields" && <FieldsEditor s={openSection} value={fieldsOf(details, openSection.key)} onValue={(v) => update(openSection.key, v)} />}
              {openSection.kind === "list" && (
                <ListEditor key={openSection.key} s={openSection} rows={rowsOf(details, openSection.key)} projectId={projectId} profile={profile}
                  employees={employees} onRows={(rows, delay) => update(openSection.key, rows, delay)} onStatus={setStatus} />
              )}
              {openSection.kind === "employees" && <PeopleTab projectId={projectId} embedded onCount={onEmployees} />}
              {openSection.kind !== "employees" && <p className="mt-3 text-xs text-slate-500">{status || "Changes save by themselves, also without network."}</p>}
            </div>
          )}
        </div>
      ))}
    </section>
  );
}

// ---------------------------------------------------------------------------

function FieldsEditor({ s, value, onValue }: { s: DetailSection; value: DetailFields; onValue: (v: DetailFields) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {s.columns.map((c) => (
        <div key={c.key} className={c.wide ? "sm:col-span-2" : ""}>
          <label className="label">{c.label}</label>
          {c.wide
            ? <textarea className="input min-h-20 [field-sizing:content]" value={value[c.key] ?? ""} placeholder={c.hint} onChange={(e) => onValue({ ...value, [c.key]: e.target.value })} />
            : <input className="input" value={value[c.key] ?? ""} placeholder={c.hint} onChange={(e) => onValue({ ...value, [c.key]: e.target.value })} />}
        </div>
      ))}
    </div>
  );
}

function ListEditor({ s, rows, projectId, profile, employees, onRows, onStatus }: {
  s: DetailSection; rows: DetailRow[]; projectId: string; profile: Record<string, unknown> | null; employees: number;
  onRows: (rows: DetailRow[], delay?: number) => void; onStatus: (t: string) => void;
}) {
  const [paste, setPaste] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [removed, setRemoved] = useState<{ row: DetailRow; at: number } | null>(null);
  const [preview, setPreview] = useState(true);
  const mk = mainKey(s);

  const present = new Set(rows.map((r) => norm(r[mk])));
  const fresh = (list: Omit<DetailRow, "id">[]) => list.filter((r) => norm(r[mk]) && !present.has(norm(r[mk])));
  const fromProfile = fresh(rowsFromProfile(profile, s.key));

  function append(list: Omit<DetailRow, "id">[], what: string) {
    const add = fresh(list).map((r) => ({ ...r, id: newId() }) as DetailRow);
    const kept = rows.filter(hasValue);
    onRows([...kept, ...add], 0);
    onStatus(add.length ? `Added ${add.length} ${plural(s.noun, add.length)} from ${what}` : `Nothing new in ${what}`);
  }
  const set = (id: string, key: string, v: string) => onRows(rows.map((r) => (r.id === id ? { ...r, [key]: v } : r)));
  function add() {
    const r = { id: newId() } as DetailRow;
    onRows([...rows, r], 1500);
    setFocusId(r.id);
  }
  function remove(r: DetailRow) {
    const at = rows.findIndex((x) => x.id === r.id);
    onRows(rows.filter((x) => x.id !== r.id), 0);
    if (hasValue(r)) setRemoved({ row: r, at });
  }
  function undo() {
    if (!removed) return;
    const next = [...rows]; next.splice(Math.min(removed.at, next.length), 0, removed.row);
    onRows(next, 0); setRemoved(null);
  }
  function move(i: number, d: -1 | 1) {
    const j = i + d; if (j < 0 || j >= rows.length) return;
    const next = [...rows]; [next[i], next[j]] = [next[j], next[i]];
    onRows(next, 0);
  }

  function importText(text: string) {
    let lines = splitPasted(text);
    if (lines.length && (norm(lines[0][0]) === norm(s.columns[0].label) || /^(sr\.?|s\.?\s?no\.?|no\.?)$/i.test(lines[0][0]))) lines = lines.slice(1);
    const list = lines.map((cells) => {
      const c = /^\d+\.?$/.test(cells[0]) && cells.length > 1 ? cells.slice(1) : cells; // drop a serial-number column
      return Object.fromEntries(s.columns.map((col, i) => [col.key, c[i] ?? ""])) as Omit<DetailRow, "id">;
    });
    append(list, "the pasted rows");
    setPaste(false);
  }

  async function readFile(file: File) {
    setErr(null);
    if (!navigator.onLine) { setErr("Reading a photo needs network. Add rows by hand, or try again when online."); return; }
    setBusy(`Reading ${file.name}…`);
    try {
      const upload = await filePayload(file);
      const res = await fetch(`/api/projects/${projectId}/details`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: s.key, file: upload }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      append(j.rows ?? [], "the file");
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  }

  async function fromEmployees() {
    setBusy("Reading the employee list…");
    const { data } = await supabaseBrowser().from("employees").select("name, designation, department, zed_role").eq("project_id", projectId).order("sort");
    setBusy(null);
    append((data ?? []).map((e) => ({ position: String(e.designation || e.zed_role || ""), name: String(e.name ?? ""), department: String(e.department ?? ""), reportsTo: "" })), "the employee list");
  }

  const cols = s.columns;
  const listId = (k: string) => `opts-${s.key}-${k}`;
  const cellInput = (r: DetailRow, c: (typeof cols)[number], first: boolean, className: string) => (
    <input className={className} value={r[c.key] ?? ""} placeholder={c.hint ?? (c.options ? `e.g. ${c.options[0]}` : undefined)} list={c.options ? listId(c.key) : undefined}
      autoFocus={first && r.id === focusId} onChange={(e) => set(r.id, c.key, e.target.value)} aria-label={c.label} />
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" onClick={add}><Icon name="plus" className="h-4 w-4" />Add {s.noun}</button>
        <button className="btn-secondary" onClick={() => setPaste(!paste)}><Icon name="clipboard" className="h-4 w-4" />Paste from Excel</button>
        <label className={`btn-secondary cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
          <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void readFile(f); }} />
          <Icon name="camera" className="h-4 w-4" />Read from photo or PDF
        </label>
        {fromProfile.length > 0 && <button className="btn-secondary" onClick={() => append(fromProfile, "the company notes")}><Icon name="sparkles" className="h-4 w-4" />Add {fromProfile.length} from company notes</button>}
        {s.key === "org" && employees > 0 && <button className="btn-secondary" onClick={fromEmployees}><Icon name="users" className="h-4 w-4" />Fill from employees</button>}
      </div>
      {busy && <p className="flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-800"><span className="h-3 w-3 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />{busy}</p>}
      {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      {paste && <PasteBox s={s} onImport={importText} onCancel={() => setPaste(false)} />}
      {removed && (
        <p className="flex items-center justify-between gap-3 rounded-xl bg-amber-50 p-2.5 text-sm text-amber-900">
          Removed {removed.row[mk] || `this ${s.noun}`}.<button className="font-semibold underline" onClick={undo}>Undo</button>
        </p>
      )}

      {!rows.length ? (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 ring-1 ring-slate-200">No {plural(s.noun, 2)} yet. Add them one by one, paste from Excel, or photograph a written list.</p>
      ) : (
        <>
          {/* phones: one card per row */}
          <ol className="space-y-2.5 md:hidden">
            {rows.map((r, i) => (
              <li key={r.id} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-400">{s.ordered ? `Step ${i + 1}` : `${i + 1}`}</span>
                  <span className="flex gap-1">
                    {s.ordered && <><button className="btn-ghost px-2" onClick={() => move(i, -1)} aria-label="Move up"><Icon name="up" className="h-4 w-4" /></button>
                      <button className="btn-ghost px-2" onClick={() => move(i, 1)} aria-label="Move down"><Icon name="down" className="h-4 w-4" /></button></>}
                    <button className="btn-ghost px-2 text-red-600" onClick={() => remove(r)} aria-label="Remove"><Icon name="trash" className="h-4 w-4" /></button>
                  </span>
                </div>
                {cols.slice(0, 3).map((c, ci) => (
                  <div key={c.key}><label className="text-xs font-semibold text-slate-500">{c.label}</label>{cellInput(r, c, ci === 0, "input py-2")}</div>
                ))}
                {cols.length > 3 && (
                  <details><summary className="cursor-pointer text-xs font-semibold text-brand-700">More details</summary>
                    <div className="mt-2 space-y-2">{cols.slice(3).map((c) => (
                      <div key={c.key}><label className="text-xs font-semibold text-slate-500">{c.label}</label>{cellInput(r, c, false, "input py-2")}</div>
                    ))}</div>
                  </details>
                )}
              </li>
            ))}
          </ol>
          {/* computers: a spreadsheet-like table */}
          <div className="hidden overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200 md:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="w-10 p-2">{s.ordered ? "Step" : "#"}</th>
                  {cols.map((c) => <th key={c.key} className={`p-2 font-semibold ${c.wide ? "min-w-64" : "min-w-32"}`}>{c.label}</th>)}
                  <th className={s.ordered ? "w-28" : "w-10"} />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.id} className="border-t border-slate-100">
                    <td className="p-2 text-xs font-semibold text-slate-400">{i + 1}</td>
                    {cols.map((c, ci) => (
                      <td key={c.key} className="p-1">
                        {cellInput(r, c, ci === 0, "w-full rounded-lg border border-transparent px-2 py-1.5 outline-none placeholder:text-slate-300 hover:border-slate-200 focus:border-brand-400 focus:ring-2 focus:ring-brand-100")}
                      </td>
                    ))}
                    <td className="whitespace-nowrap p-1 text-right">
                      {s.ordered && <><button className="btn-ghost px-1.5" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up"><Icon name="up" className="h-4 w-4" /></button>
                        <button className="btn-ghost px-1.5" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down"><Icon name="down" className="h-4 w-4" /></button></>}
                      <button className="btn-ghost px-1.5 text-red-600" onClick={() => remove(r)} aria-label="Remove"><Icon name="trash" className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {cols.filter((c) => c.options).map((c) => <datalist key={c.key} id={listId(c.key)}>{c.options!.map((o) => <option key={o} value={o} />)}</datalist>)}

      {(s.key === "org" || s.key === "process") && rows.some(hasValue) && (
        <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
          <button className="flex w-full items-center justify-between text-sm font-semibold text-slate-700" onClick={() => setPreview(!preview)}>
            Preview: how it is drawn in the document<Icon name={preview ? "up" : "down"} className="h-4 w-4" />
          </button>
          {preview && <div className="mt-3">{s.key === "org" ? <OrgPreview rows={rows.filter(hasValue)} /> : <FlowPreview rows={rows.filter(hasValue)} />}</div>}
        </div>
      )}
    </div>
  );
}

function PasteBox({ s, onImport, onCancel }: { s: DetailSection; onImport: (t: string) => void; onCancel: () => void }) {
  const [t, setT] = useState("");
  return (
    <div className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
      <p className="text-sm text-slate-600">Copy the rows from Excel (or type one per line) and paste here. Column order: <b>{s.columns.map((c) => c.label).join(", ")}</b>. Only the first column is needed; a serial-number column is skipped.</p>
      <textarea className="input min-h-28 font-mono text-xs" value={t} onChange={(e) => setT(e.target.value)} placeholder={s.columns.map((c) => c.hint?.replace(/^e\.g\. /, "") ?? c.label).slice(0, 4).join("\t")} />
      <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={onCancel}>Cancel</button><button className="btn-primary" disabled={!t.trim()} onClick={() => onImport(t)}>Add these rows</button></div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Previews: the same shapes the documents draw

interface OrgNode { row: DetailRow; children: OrgNode[] }
function OrgPreview({ rows }: { rows: DetailRow[] }) {
  const byPos = new Map(rows.map((r) => [norm(r.position), r]));
  const nodes = new Map(rows.map((r) => [r.id, { row: r, children: [] as OrgNode[] }]));
  const roots: OrgNode[] = [];
  for (const r of rows) {
    const parent = byPos.get(norm(r.reportsTo));
    if (parent && parent.id !== r.id) nodes.get(parent.id)!.children.push(nodes.get(r.id)!);
    else roots.push(nodes.get(r.id)!);
  }
  const unlinked = roots.length > 1 ? roots.filter((n) => !n.children.length && norm(n.row.reportsTo)).length : 0;
  return (
    <div className="space-y-2">
      <ul className="space-y-2">{roots.map((n) => <OrgItem key={n.row.id} n={n} depth={0} />)}</ul>
      {unlinked > 0 && <p className="text-xs text-amber-700">{unlinked} {unlinked === 1 ? "position reports" : "positions report"} to a position that is not in the list. Check the spelling in “Reports to”.</p>}
    </div>
  );
}
function OrgItem({ n, depth }: { n: OrgNode; depth: number }) {
  if (depth > 8) return null;
  return (
    <li>
      <div className={`inline-flex flex-col rounded-xl px-3 py-1.5 text-sm ring-1 ${depth === 0 ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-slate-200"}`}>
        <span className="font-semibold">{n.row.position || "Position?"}</span>
        {n.row.name && <span className={`text-xs ${depth === 0 ? "text-white/80" : "text-slate-500"}`}>{n.row.name}</span>}
      </div>
      {n.children.length > 0 && <ul className="ml-4 mt-2 space-y-2 border-l-2 border-brand-100 pl-4">{n.children.map((c) => <OrgItem key={c.row.id} n={c} depth={depth + 1} />)}</ul>}
    </li>
  );
}

function FlowPreview({ rows }: { rows: DetailRow[] }) {
  return (
    <ol className="flex flex-wrap items-stretch gap-y-3">
      {rows.map((r, i) => (
        <Fragment key={r.id}>
          <li className="flex w-40 flex-col rounded-xl bg-white p-2.5 text-sm ring-1 ring-slate-200">
            <span className="text-[11px] font-bold uppercase tracking-wide text-brand-600">Step {i + 1}</span>
            <span className="font-semibold leading-snug">{r.step || "Step?"}</span>
            {r.machine && <span className="mt-0.5 text-xs text-slate-500">{r.machine}</span>}
            {r.check && <span className="mt-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-800">Check: {r.check}</span>}
          </li>
          {i < rows.length - 1 && <li aria-hidden className="grid w-7 place-items-center text-brand-400"><Icon name="chevron" className="h-5 w-5" /></li>}
        </Fragment>
      ))}
    </ol>
  );
}
