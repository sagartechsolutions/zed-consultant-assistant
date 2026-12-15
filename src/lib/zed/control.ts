import { DOC_TYPES, docTypeById, parameterById } from "./catalogue";

/** Document control block values, derived from the document so the AI never has to write them. */
export function controlFor(
  doc: { doc_type: string; milestone: string; parameter: string | null; version: number; status: string; finalized_at: string | null; created_at: string },
  project: { msme_name: string },
) {
  const dt = docTypeById(doc.doc_type);
  const param = doc.parameter ? parameterById(doc.parameter) : null;
  const prefix = project.msme_name.replace(/[^A-Za-z ]/g, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 4).toUpperCase() || "MSME";
  const section = param ? `P${String(param.no).padStart(2, "0")}` : doc.milestone;
  const serial = dt ? String(Math.max(1, (DOC_INDEX.get(dt.id) ?? 0) + 1)).padStart(2, "0") : "01";
  const date = new Date(doc.finalized_at ?? doc.created_at);
  return {
    docNo: `${prefix}/ZED/${section}/${serial}`,
    revision: String(Math.max(0, doc.version - 1)).padStart(2, "0"),
    effectiveDate: date.toLocaleDateString("en-GB"),
    preparedBy: "__________",
    approvedBy: "__________",
  };
}

const DOC_INDEX = new Map<string, number>();
{
  const perSection = new Map<string, number>();
  for (const d of DOC_TYPES) {
    const key = d.parameter ?? d.milestones[0];
    const n = perSection.get(key) ?? 0;
    DOC_INDEX.set(d.id, n);
    perSection.set(key, n + 1);
  }
}
