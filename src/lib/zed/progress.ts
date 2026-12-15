import { docTypesFor, parametersFor, PARAMETERS } from "./catalogue";
import { portalRequirements } from "./portal";

export type Stage = "profile" | "m1" | "m2" | "m3" | "done";
export const STAGES: { id: Stage; label: string; hint: string }[] = [
  { id: "profile", label: "Profile", hint: "Company profile to confirm" },
  { id: "m1", label: "M1", hint: "Baseline report (portal text)" },
  { id: "m2", label: "M2", hint: "First set of documents" },
  { id: "m3", label: "M3", hint: "Second set of documents" },
  { id: "done", label: "Completed", hint: "All planned work done" },
];

export interface MilestoneCount { final: number; draft: number; planned: number }
export interface MsmeProgress {
  id: string; name: string; level: string; place: string; status: string; confirmed: boolean; updated: string;
  ownerId: string;
  m1: { done: number; total: number };
  m2: MilestoneCount; m3: MilestoneCount;
  final: number; drafts: number;
  /** Share of all planned M2 and M3 document types that are final, 0-100. */
  pct: number;
  stage: Stage;
}
export interface ParamProgress { id: string; no: number; name: string; final: number; draft: number; planned: number }

type Doc = { status: string; milestone: string; doc_type: string; parameter: string | null };
type Entry = { milestone: string; ref: string };
export interface ProjectInput {
  id: string; msme_name: string; target_level: string; status: string | null; address: string | null;
  understanding_confirmed_at: string | null; updated_at: string; owner_id: string;
  documents?: Doc[] | null; portal_entries?: Entry[] | null;
}

const lvl = (l: string): "silver" | "gold" => (l === "gold" ? "gold" : "silver");

function count(ids: Set<string>, docs: Doc[]): MilestoneCount {
  const fin = new Set(docs.filter((d) => d.status === "final" && ids.has(d.doc_type)).map((d) => d.doc_type));
  const dr = new Set(docs.filter((d) => d.status === "draft" && ids.has(d.doc_type) && !fin.has(d.doc_type)).map((d) => d.doc_type));
  return { final: fin.size, draft: dr.size, planned: ids.size };
}

/** Where each MSME stands: M1 portal text written, M2 and M3 documents final or in draft, and its current stage. */
export function msmeProgress(p: ProjectInput): MsmeProgress {
  const level = lvl(p.target_level);
  const docs = (p.documents ?? []).filter((d) => d.status !== "archived");
  const reqs = new Set(portalRequirements(level).flatMap((g) => g.requirements.map((r) => r.no)));
  const m1Done = new Set((p.portal_entries ?? []).filter((e) => e.milestone === "M1" && reqs.has(e.ref)).map((e) => e.ref)).size;
  const m2Ids = new Set(docTypesFor(level, "M2").map((t) => t.id));
  const m3Ids = new Set(docTypesFor(level, "M3").map((t) => t.id));
  const all = new Set([...m2Ids, ...m3Ids]);
  const m2 = count(m2Ids, docs.filter((d) => d.milestone === "M2"));
  const m3 = count(m3Ids, docs.filter((d) => d.milestone === "M3"));
  const finalTypes = new Set(docs.filter((d) => d.status === "final" && all.has(d.doc_type)).map((d) => d.doc_type)).size;
  const confirmed = !!p.understanding_confirmed_at;
  const stage: Stage = p.status === "completed" ? "done"
    : !confirmed ? "profile"
    : m1Done < reqs.size ? "m1"
    : m2.final < m2.planned ? "m2"
    : m3.final < m3.planned ? "m3" : "done";
  return {
    id: p.id, name: p.msme_name, level, place: (p.address ?? "").split(",").slice(-2).join(",").trim(),
    status: p.status ?? "active", confirmed, updated: p.updated_at, ownerId: p.owner_id,
    m1: { done: m1Done, total: reqs.size }, m2, m3,
    final: docs.filter((d) => d.status === "final").length, drafts: docs.filter((d) => d.status === "draft").length,
    pct: all.size ? Math.min(100, Math.round((finalTypes / all.size) * 100)) : 0, stage,
  };
}

/** Planned, final and draft document types per ZED parameter, summed over the MSMEs. */
export function parameterProgress(projects: ProjectInput[]): ParamProgress[] {
  const rows = new Map(PARAMETERS.map((x) => [x.id, { id: x.id, no: x.no, name: x.name, final: 0, draft: 0, planned: 0 }]));
  for (const p of projects) {
    const level = lvl(p.target_level);
    const inLevel = new Set(parametersFor(level).map((x) => x.id));
    const types = new Map([...docTypesFor(level, "M2"), ...docTypesFor(level, "M3")].filter((t) => t.parameter && inLevel.has(t.parameter)).map((t) => [t.id, t.parameter!]));
    const docs = (p.documents ?? []).filter((d) => d.status !== "archived" && types.has(d.doc_type));
    const fin = new Set(docs.filter((d) => d.status === "final").map((d) => d.doc_type));
    const dr = new Set(docs.filter((d) => d.status === "draft" && !fin.has(d.doc_type)).map((d) => d.doc_type));
    for (const [id, param] of types) {
      const r = rows.get(param);
      if (!r) continue;
      r.planned++;
      if (fin.has(id)) r.final++; else if (dr.has(id)) r.draft++;
    }
  }
  return [...rows.values()].filter((r) => r.planned > 0).sort((a, b) => a.no - b.no);
}
