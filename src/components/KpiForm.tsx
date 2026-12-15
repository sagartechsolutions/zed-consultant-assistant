"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { KPI_GROUPS, kpiValues } from "@/lib/zed/kpi";
import type { Milestone } from "@/lib/zed/types";

type Values = Record<string, string | number>;

/**
 * Portal "Basic Information" numbers for one milestone. Saved as the consultant types,
 * with the M1 baseline shown beside M2/M3 values and a Copy button per number.
 */
export function KpiForm({ projectId, milestone, initial, baseline }: {
  projectId: string; milestone: Milestone; initial?: Values; baseline?: Values;
}) {
  const [values, setValues] = useState<Values>(initial ?? {});
  const [saved, setSaved] = useState<"saved" | "saving" | "error" | null>(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const computed = kpiValues(values);
  const base = baseline ? kpiValues(baseline) : null;
  const filled = Object.keys(kpiValues(values)).length;

  async function persist(next: Values) {
    setSaved("saving");
    const { error } = await supabaseBrowser().from("portal_entries").upsert(
      { project_id: projectId, milestone, ref: "basic-info", parameter_no: null, fields: next },
      { onConflict: "project_id,milestone,ref" },
    );
    setSaved(error ? "error" : "saved");
  }

  function set(key: string, raw: string) {
    setValues((v) => ({ ...v, [key]: raw.replace(/[^\d.]/g, "") }));
  }

  async function copy(key: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
  }

  return (
    <section className="card overflow-hidden">
      <button className="flex w-full items-center justify-between gap-3 p-4 text-left" onClick={() => setOpen(!open)}>
        <span>
          <span className="font-semibold">Basic Information: KPI numbers</span>
          <span className="block text-sm text-slate-500">Safety, delivery, energy, environment, HR, quality, resources, financials{milestone !== "M1" ? " (M1 baseline shown for comparison)" : ""}</span>
        </span>
        <span className="whitespace-nowrap text-sm text-slate-500">{filled} filled {open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="space-y-5 border-t border-slate-100 p-4">
          {KPI_GROUPS.map((g) => (
            <div key={g.title}>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{g.title}</h3>
              <div className="grid gap-2 md:grid-cols-2">
                {g.fields.map((f) => {
                  const shown = f.computed ? (computed[f.key] ?? "") : String(values[f.key] ?? "");
                  const b = base?.[f.key];
                  return (
                    <div key={f.key} className="flex items-center gap-2 rounded-lg ring-1 ring-slate-200 px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium leading-tight">{f.label}</p>
                        <p className="text-xs text-slate-500">{f.unit}{b !== undefined ? ` · M1: ${b}` : ""}{f.computed ? " · calculated" : ""}</p>
                      </div>
                      <input
                        className={`input w-28 py-1.5 text-right ${f.computed ? "bg-slate-50" : ""}`}
                        inputMode="decimal" value={shown} readOnly={!!f.computed}
                        onChange={(e) => set(f.key, e.target.value)}
                        onBlur={() => !f.computed && persist(values)}
                      />
                      <button disabled={shown === ""} onClick={() => copy(f.key, String(shown))}
                        className={`btn px-2.5 py-1.5 text-xs ring-1 ${copied === f.key ? "bg-green-50 text-green-700 ring-green-300" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`}>
                        {copied === f.key ? "✓" : "Copy"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          <p className="text-xs text-slate-500">
            {saved === "saving" ? "Saving…" : saved === "error" ? "Could not save. Check your connection and try again." : saved === "saved" ? "Saved." : "Numbers save when you leave a box."}
            {" "}These numbers also guide the M2/M3 progress remarks.
          </p>
        </div>
      )}
    </section>
  );
}
