"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { saveOrQueue, pendingValues } from "@/lib/offline";
import { Icon } from "./Icon";

interface Emp {
  id: string; project_id: string; name: string; designation: string; department: string; qualification: string;
  experience: string; joining_date: string; phone: string; zed_role: string; notes: string; sort: number;
}
const COLS: { k: keyof Emp; label: string; w: string; hint?: string }[] = [
  { k: "name", label: "Name", w: "min-w-40" },
  { k: "designation", label: "Designation", w: "min-w-36", hint: "e.g. Supervisor" },
  { k: "department", label: "Department", w: "min-w-32", hint: "e.g. Production" },
  { k: "zed_role", label: "ZED role", w: "min-w-36", hint: "e.g. Safety officer" },
  { k: "qualification", label: "Qualification", w: "min-w-28" },
  { k: "experience", label: "Experience", w: "min-w-24", hint: "years" },
  { k: "joining_date", label: "Joined", w: "min-w-28" },
  { k: "phone", label: "Mobile", w: "min-w-32" },
];
const ZED_ROLES = ["ZED coordinator", "Management representative", "Safety officer", "First-aider", "Fire warden", "Quality in-charge", "Internal auditor", "Maintenance in-charge", "Store in-charge", "HR in-charge", "5S / Swachh leader", "Energy in-charge"];

/** Optional list of employees. Names and roles are used in the organogram, responsibilities, trainings and records. */
export function PeopleTab({ projectId, embedded, onCount }: { projectId: string; embedded?: boolean; onCount?: (n: number) => void }) {
  const [rows, setRows] = useState<Emp[] | null>(null);
  useEffect(() => { if (rows) onCount?.(rows.filter((e) => e.name.trim()).length); }, [rows, onCount]);
  const [state, setState] = useState("");
  const [paste, setPaste] = useState(false);

  useEffect(() => {
    let live = true;
    supabaseBrowser().from("employees").select("*").eq("project_id", projectId).order("sort").order("created_at").then(({ data }) => {
      if (!live) return;
      const list = ((data ?? []) as Emp[]).map((e) => pendingValues<Emp>(`emp:${e.id}`) ?? e);
      setRows(list);
    });
    return () => { live = false; };
  }, [projectId]);

  async function save(e: Emp) {
    if (!e.name.trim()) return;
    setState("Saving…");
    const r = await saveOrQueue({ key: `emp:${e.id}`, table: "employees", kind: "upsert", values: { ...e } });
    setState(r === "saved" ? "All saved" : r === "queued" ? "Saved on this device · will sync" : `Not saved: ${r.error}`);
  }
  async function remove(e: Emp) {
    if (!confirm(`Remove ${e.name || "this row"} from the list?`)) return;
    setRows((x) => x!.filter((y) => y.id !== e.id));
    if (e.name.trim()) await saveOrQueue({ key: `emp:${e.id}`, table: "employees", kind: "delete", match: { id: e.id } });
  }
  const blank = (sort: number): Emp => ({ id: crypto.randomUUID(), project_id: projectId, name: "", designation: "", department: "", qualification: "", experience: "", joining_date: "", phone: "", zed_role: "", notes: "", sort });
  const add = () => setRows((x) => [...(x ?? []), blank((x?.length ?? 0) + 1)]);
  const set = (id: string, k: keyof Emp, v: string) => setRows((x) => x!.map((e) => (e.id === id ? { ...e, [k]: v } : e)));

  async function importText(text: string) {
    const lines = text.split(/\r?\n/).map((l) => l.split(/\t|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.replace(/^"|"$/g, "").trim())).filter((c) => c[0]);
    const startSort = rows?.length ?? 0;
    const added = lines.filter((c) => !/^name$/i.test(c[0])).map((c, i) => ({ ...blank(startSort + i + 1), name: c[0], designation: c[1] ?? "", department: c[2] ?? "", zed_role: c[3] ?? "", qualification: c[4] ?? "", experience: c[5] ?? "", joining_date: c[6] ?? "", phone: c[7] ?? "" }));
    setRows((x) => [...(x ?? []), ...added]);
    setPaste(false);
    for (const e of added) await save(e);
  }

  return (
    <section className={embedded ? "space-y-3" : "card space-y-4 p-5"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        {!embedded && <div>
          <h2 className="text-lg font-semibold">Employees (optional)</h2>
          <p className="text-sm text-slate-500">Real names and roles go into the organogram, responsibilities, training records and the ZED team. Add as many as you like, or none.</p>
        </div>}
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={() => setPaste(!paste)}><Icon name="clipboard" className="h-4 w-4" />Paste from Excel</button>
          <button className="btn-primary" onClick={add}><Icon name="plus" className="h-4 w-4" />Add person</button>
        </div>
      </div>
      {paste && <PasteBox onImport={importText} onCancel={() => setPaste(false)} />}
      {!rows ? <div className="skeleton h-24" /> : !rows.length ? (
        <p className={`rounded-2xl p-6 text-center text-sm text-slate-500 ${embedded ? "bg-white ring-1 ring-slate-200" : "bg-slate-50"}`}>No employees added. Documents will use roles (e.g. “Production Supervisor”) instead of names.</p>
      ) : (
        <>
          {/* phones: one card per person */}
          <ul className="space-y-3 md:hidden">
            {rows.map((e) => (
              <li key={e.id} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                {COLS.slice(0, 4).map((c) => (
                  <div key={c.k}><label className="text-xs font-semibold text-slate-500">{c.label}</label>
                    <input className="input py-2" list={c.k === "zed_role" ? "zed-roles" : undefined} value={String(e[c.k] ?? "")} placeholder={c.hint} onChange={(x) => set(e.id, c.k, x.target.value)} onBlur={() => save(rows.find((r) => r.id === e.id)!)} /></div>
                ))}
                <details><summary className="cursor-pointer text-xs font-semibold text-slate-500">More details</summary>
                  <div className="mt-2 space-y-2">{COLS.slice(4).map((c) => (
                    <div key={c.k}><label className="text-xs font-semibold text-slate-500">{c.label}</label>
                      <input className="input py-2" value={String(e[c.k] ?? "")} placeholder={c.hint} onChange={(x) => set(e.id, c.k, x.target.value)} onBlur={() => save(rows.find((r) => r.id === e.id)!)} /></div>
                  ))}</div>
                </details>
                <button className="text-sm font-semibold text-red-600" onClick={() => remove(e)}>Remove</button>
              </li>
            ))}
          </ul>
          {/* computers: a spreadsheet-like table */}
          <div className="hidden overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200 md:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="w-8 p-2" />{COLS.map((c) => <th key={c.k} className={`p-2 font-semibold ${c.w}`}>{c.label}</th>)}<th className="w-10" /></tr>
              </thead>
              <tbody>
                {rows.map((e, i) => (
                  <tr key={e.id} className="border-t border-slate-100">
                    <td className="p-2 text-xs text-slate-400">{i + 1}</td>
                    {COLS.map((c) => (
                      <td key={c.k} className="p-1">
                        <input className="w-full rounded-lg border border-transparent px-2 py-1.5 outline-none hover:border-slate-200 focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
                          list={c.k === "zed_role" ? "zed-roles" : undefined} value={String(e[c.k] ?? "")} placeholder={c.hint}
                          onChange={(x) => set(e.id, c.k, x.target.value)} onBlur={() => save(rows.find((r) => r.id === e.id)!)} />
                      </td>
                    ))}
                    <td className="p-1"><button className="btn-ghost px-2 text-red-600" onClick={() => remove(e)} aria-label="Remove"><Icon name="trash" className="h-4 w-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <datalist id="zed-roles">{ZED_ROLES.map((r) => <option key={r} value={r} />)}</datalist>
      <p className="text-xs text-slate-500">{state || "Changes save when you leave a box."}</p>
    </section>
  );
}

function PasteBox({ onImport, onCancel }: { onImport: (t: string) => void; onCancel: () => void }) {
  const [t, setT] = useState("");
  return (
    <div className="space-y-2 rounded-2xl bg-slate-50 p-3">
      <p className="text-sm text-slate-600">Copy rows from Excel and paste here. Column order: <b>Name, Designation, Department, ZED role, Qualification, Experience, Joined, Mobile</b>. Only the name is needed.</p>
      <textarea className="input min-h-28 font-mono text-xs" value={t} onChange={(e) => setT(e.target.value)} placeholder={"Ramesh Patil\tSupervisor\tProduction\tSafety officer"} />
      <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={onCancel}>Cancel</button><button className="btn-primary" disabled={!t.trim()} onClick={() => onImport(t)}>Add these people</button></div>
    </div>
  );
}
