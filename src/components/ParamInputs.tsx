"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { VoiceInput } from "./VoiceInput";
import type { Milestone } from "@/lib/zed/types";

export interface ObsFields { observations?: string; opinion?: string }

/**
 * The consultant's own observations and opinion for one parameter at one milestone.
 * Optional. Saved as typed, and used both for the portal text and for the documents of that parameter.
 */
export function ParamInputs({ projectId, milestone, parameterNo, initial, compact }: {
  projectId: string; milestone: Milestone; parameterNo: number; initial?: ObsFields; compact?: boolean;
}) {
  const [v, setV] = useState<ObsFields>(initial ?? {});
  const [state, setState] = useState<"saved" | "saving" | "error" | null>(null);

  async function save(next: ObsFields) {
    setState("saving");
    const { error } = await supabaseBrowser().from("portal_entries").upsert(
      { project_id: projectId, milestone, ref: `obs-${parameterNo}`, parameter_no: parameterNo, fields: next },
      { onConflict: "project_id,milestone,ref" },
    );
    setState(error ? "error" : "saved");
  }
  const set = (k: keyof ObsFields, text: string) => setV((x) => ({ ...x, [k]: text }));
  const append = (k: keyof ObsFields, text: string) => {
    const next = { ...v, [k]: (v[k] ? v[k] + " " : "") + text };
    setV(next); save(next);
  };

  const obsLabel = milestone === "M1" ? "What you observed (present status, what exists, what is missing)" : "What has been done / what you saw at this visit";
  return (
    <div className={`space-y-2 rounded-lg bg-amber-50/60 p-3 ring-1 ring-amber-200 ${compact ? "text-sm" : ""}`}>
      <p className="text-xs font-bold uppercase tracking-wide text-amber-800">Your inputs for this parameter (optional)</p>
      <div>
        <label className="text-xs font-semibold text-gray-700">{obsLabel}</label>
        <textarea className="input min-h-16 py-1.5 text-sm [field-sizing:content]" value={v.observations ?? ""}
          onChange={(e) => set("observations", e.target.value)} onBlur={() => save(v)}
          placeholder="Short notes are enough, English or Marathi. e.g. no SOP, cleaning done daily without record, fire extinguisher refill due" />
      </div>
      <div>
        <label className="text-xs font-semibold text-gray-700">Your opinion / what you want written</label>
        <textarea className="input min-h-12 py-1.5 text-sm [field-sizing:content]" value={v.opinion ?? ""}
          onChange={(e) => set("opinion", e.target.value)} onBlur={() => save(v)}
          placeholder="e.g. mark 3.2 Partial, owner is serious; suggest Swachhata board; keep actions simple" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <VoiceInput compact projectId={projectId} onText={(t) => append("observations", t)} label="Speak observations" />
          <VoiceInput compact projectId={projectId} onText={(t) => append("opinion", t)} label="Speak opinion" />
        </div>
        <span className="text-xs text-gray-500">{state === "saving" ? "Saving…" : state === "saved" ? "Saved" : state === "error" ? "Not saved, try again" : ""}</span>
      </div>
    </div>
  );
}
