"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { pendingValues, saveOrQueue } from "@/lib/offline";
import { VoiceInput } from "./VoiceInput";
import type { Milestone } from "@/lib/zed/types";

export interface ObsFields { observations?: string; opinion?: string }
type Row = { project_id: string; milestone: Milestone; ref: string; parameter_no: number; fields: ObsFields };

/**
 * The consultant's own observations and opinion for one parameter at one milestone.
 * Optional. Used for the portal text and for that parameter's documents. Works offline.
 */
export function ParamInputs({ projectId, milestone, parameterNo, initial, compact }: {
  projectId: string; milestone: Milestone; parameterNo: number; initial?: ObsFields; compact?: boolean;
}) {
  const key = `obs:${projectId}:${milestone}:${parameterNo}`;
  const [v, setV] = useState<ObsFields>(() => initial ?? {});
  const [loaded, setLoaded] = useState(!!initial);
  const [state, setState] = useState<"saved" | "saving" | "queued" | "error" | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const pending = pendingValues<Row>(key);
      if (pending) { setV(pending.fields); setLoaded(true); return; }
      if (initial) return;
      const { data } = await supabaseBrowser().from("portal_entries").select("fields").eq("project_id", projectId).eq("milestone", milestone).eq("ref", `obs-${parameterNo}`).maybeSingle();
      if (live) { setV((data?.fields as ObsFields) ?? {}); setLoaded(true); }
    })();
    return () => { live = false; };
  }, [key, initial, projectId, milestone, parameterNo]);

  async function save(next: ObsFields) {
    setState("saving");
    const r = await saveOrQueue({
      key, table: "portal_entries", kind: "upsert", onConflict: "project_id,milestone,ref",
      values: { project_id: projectId, milestone, ref: `obs-${parameterNo}`, parameter_no: parameterNo, fields: next } satisfies Row,
    });
    setState(r === "saved" ? "saved" : r === "queued" ? "queued" : "error");
  }
  const set = (k: keyof ObsFields, text: string) => setV((x) => ({ ...x, [k]: text }));
  const append = (k: keyof ObsFields, text: string) => {
    const next = { ...v, [k]: (v[k] ? v[k] + " " : "") + text };
    setV(next); void save(next);
  };

  const obsLabel = milestone === "M1" ? "What you observed (present status, what exists, what is missing)" : "What has been done / what you saw at this visit";
  return (
    <div className={`space-y-2.5 rounded-2xl bg-amber-50/70 p-3 ring-1 ring-amber-200/70 ${compact ? "text-sm" : ""} ${loaded ? "" : "opacity-60"}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="eyebrow text-amber-800">Your inputs (optional)</p>
        <span className="text-xs text-slate-500">{state === "saving" ? "Saving…" : state === "saved" ? "Saved" : state === "queued" ? "Saved on this device · will sync" : state === "error" ? "Not saved, try again" : ""}</span>
      </div>
      <div>
        <label className="text-xs font-semibold text-slate-700">{obsLabel}</label>
        <textarea className="input mt-1 min-h-16 py-2 text-sm [field-sizing:content]" value={v.observations ?? ""}
          onChange={(e) => set("observations", e.target.value)} onBlur={() => save(v)}
          placeholder="Short notes are enough, English or Marathi. e.g. no SOP, cleaning done daily without record" />
        <div className="mt-1.5"><VoiceInput projectId={projectId} onText={(t) => append("observations", t)} label="Speak" /></div>
      </div>
      <div>
        <label className="text-xs font-semibold text-slate-700">Your opinion / what you want written</label>
        <textarea className="input mt-1 min-h-12 py-2 text-sm [field-sizing:content]" value={v.opinion ?? ""}
          onChange={(e) => set("opinion", e.target.value)} onBlur={() => save(v)}
          placeholder="e.g. mark Partial, owner is serious; keep actions simple" />
        <div className="mt-1.5"><VoiceInput projectId={projectId} onText={(t) => append("opinion", t)} label="Speak" /></div>
      </div>
    </div>
  );
}
