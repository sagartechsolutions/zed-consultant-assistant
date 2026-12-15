import { docTypeById, parameterById, refFor } from "./catalogue";
import type { DocControl } from "./types";
import { companyPrefix } from "./prefix";

export { companyPrefix };

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB");

/** Document control values, derived from the document so the AI never has to write them. */
export function controlFor(
  doc: { doc_type: string; milestone: string; parameter?: string | null; version: number; finalized_at: string | null; created_at: string; updated_at?: string | null },
  project: { msme_name: string; doc_prefix?: string | null; target_level?: string | null; doc_no_pattern?: string | null },
): DocControl {
  const dt = docTypeById(doc.doc_type);
  const prefix = project.doc_prefix?.trim() || companyPrefix(project.msme_name);
  const level = project.target_level === "gold" ? "gold" : "silver";
  const ref = dt ? refFor(dt, level) : doc.milestone;
  const param = doc.parameter ? parameterById(doc.parameter) : null;
  const rev = Math.max(0, doc.version - 1);
  return {
    docNo: formatDocNo(project.doc_no_pattern || DEFAULT_PATTERN, {
      PREFIX: prefix, PP: param ? String(param.no).padStart(2, "0") : doc.milestone, CODE: dt?.code ?? "DOC", REF: ref,
    }),
    issueDate: fmt(doc.created_at),
    revision: String(rev).padStart(2, "0"),
    revisionDate: rev === 0 ? "—" : fmt(doc.finalized_at ?? doc.updated_at ?? doc.created_at),
    preparedBy: "__________",
    approvedBy: "__________",
    orientation: dt?.orientation ?? "portrait",
  };
}

export const DEFAULT_PATTERN = "{PREFIX}/{PP}/{CODE}/{REF}";

/** Fill a document number pattern such as "{PREFIX}/{PP}/{CODE}/{REF}". */
export function formatDocNo(pattern: string, values: Record<"PREFIX" | "PP" | "CODE" | "REF", string>): string {
  return pattern.replace(/\{(PREFIX|PP|CODE|REF)\}/g, (_, k: keyof typeof values) => values[k]);
}
