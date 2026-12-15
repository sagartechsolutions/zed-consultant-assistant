import { docTypeById } from "./catalogue";
import type { DocControl } from "./types";
import { companyPrefix } from "./prefix";

export { companyPrefix };

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB");

/** Document control values, derived from the document so the AI never has to write them. */
export function controlFor(
  doc: { doc_type: string; milestone: string; version: number; finalized_at: string | null; created_at: string; updated_at?: string | null },
  project: { msme_name: string; doc_prefix?: string | null },
): DocControl {
  const dt = docTypeById(doc.doc_type);
  const prefix = project.doc_prefix?.trim() || companyPrefix(project.msme_name);
  const ref = dt?.ref ?? doc.milestone;
  const rev = Math.max(0, doc.version - 1);
  return {
    docNo: `${prefix}/${ref}/${dt?.code ?? "DOC"}`,
    issueDate: fmt(doc.created_at),
    revision: String(rev).padStart(2, "0"),
    revisionDate: rev === 0 ? "—" : fmt(doc.finalized_at ?? doc.updated_at ?? doc.created_at),
    preparedBy: "__________",
    approvedBy: "__________",
    orientation: dt?.orientation ?? "portrait",
  };
}
