import { docTypeById, parameterById, refFor } from "./catalogue";
import type { DocControl } from "./types";
import { companyPrefix } from "./prefix";

export { companyPrefix };

/** Values a person typed for one document. Dates are stored as YYYY-MM-DD. */
export interface ControlOverrides { docNo?: string; issueDate?: string; revision?: string; revisionDate?: string }

const ISO = /^\d{4}-\d{2}-\d{2}$/;
/** "2027-01-31" -> "31/01/2027". */
export const showIso = (iso: string) => { const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}`; };
/** The calendar date in India of a timestamp, as YYYY-MM-DD. */
export const isoInIndia = (ts: string | Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ts));
const fmt = (ts: string) => showIso(isoInIndia(ts));
const date = (v: unknown) => (typeof v === "string" && ISO.test(v) ? v : undefined);
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** Clean values read from documents.control. */
export function overridesOf(v: unknown): ControlOverrides {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { docNo: text(o.docNo), issueDate: date(o.issueDate), revision: text(o.revision), revisionDate: date(o.revisionDate) };
}

/** Issue date that applies to a document before any per-document change: the milestone date, else the day it was prepared. */
export function defaultIssueIso(doc: { milestone: string; created_at: string }, project: { doc_dates?: unknown }): string {
  const m = (project.doc_dates && typeof project.doc_dates === "object" ? project.doc_dates : {}) as Record<string, unknown>;
  return date(m[doc.milestone]) ?? isoInIndia(doc.created_at);
}

/**
 * Document control values. Derived from the document so the AI never has to write them,
 * and every one can be changed by hand (documents.control) or for a whole milestone (projects.doc_dates).
 */
export function controlFor(
  doc: { doc_type: string; milestone: string; parameter?: string | null; version: number; finalized_at: string | null; created_at: string; updated_at?: string | null; control?: unknown },
  project: { msme_name: string; doc_prefix?: string | null; target_level?: string | null; doc_no_pattern?: string | null; doc_dates?: unknown },
): DocControl {
  const dt = docTypeById(doc.doc_type);
  const o = overridesOf(doc.control);
  const prefix = project.doc_prefix?.trim() || companyPrefix(project.msme_name);
  const level = project.target_level === "gold" ? "gold" : "silver";
  const ref = dt ? refFor(dt, level) : doc.milestone;
  const param = doc.parameter ? parameterById(doc.parameter) : null;
  const revision = o.revision ?? "00";
  const firstIssue = revision === "00" || revision === "0";
  return {
    docNo: o.docNo ?? formatDocNo(project.doc_no_pattern || DEFAULT_PATTERN, {
      PREFIX: prefix, PP: param ? String(param.no).padStart(2, "0") : "00", CODE: dt?.code ?? "DOC", REF: ref,
    }),
    issueDate: showIso(o.issueDate ?? defaultIssueIso(doc, project)),
    revision,
    revisionDate: o.revisionDate ? showIso(o.revisionDate) : firstIssue ? "—" : fmt(doc.finalized_at ?? doc.updated_at ?? doc.created_at),
    preparedBy: "__________",
    approvedBy: "__________",
    orientation: dt?.orientation ?? "portrait",
  };
}

/** Control values for a new revision made from a finalized document: same issue date and number, next revision. */
export function nextRevision(doc: { milestone: string; created_at: string; control?: unknown }, project: { doc_dates?: unknown }): ControlOverrides {
  const o = overridesOf(doc.control);
  const n = Number.parseInt(o.revision ?? "0", 10);
  return {
    ...(o.docNo ? { docNo: o.docNo } : {}),
    issueDate: o.issueDate ?? defaultIssueIso(doc, project),
    revision: String((Number.isFinite(n) ? n : 0) + 1).padStart(2, "0"),
  };
}

export const DEFAULT_PATTERN = "{PREFIX}/{PP}/{CODE}/{REF}";

/** Fill a document number pattern such as "{PREFIX}/{PP}/{CODE}/{REF}". */
export function formatDocNo(pattern: string, values: Record<"PREFIX" | "PP" | "CODE" | "REF", string>): string {
  return pattern.replace(/\{(PREFIX|PP|CODE|REF)\}/g, (_, k: keyof typeof values) => values[k]);
}
