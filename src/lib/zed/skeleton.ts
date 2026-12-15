import type { Block, DocumentContent } from "./types";

/**
 * A saved format keeps the LOOK and the STRUCTURE of an approved document, never its company data:
 * heading texts, table captions and columns, the order and size of each part.
 * Fill-in forms (records, checksheets) also keep their blank layout, so they can be reused without AI.
 */
export interface Skeleton {
  title: string;
  parts: SkeletonPart[];
  /** For fill-in forms only: the whole blank form, company name replaced by {Company}. */
  form?: DocumentContent;
}
export type SkeletonPart =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; words: number }
  | { type: "bullets" | "numbered"; count: number }
  | { type: "table"; caption: string; columns: string[]; rows: number; blank: boolean }
  | { type: "orgchart" | "flow" | "signoff"; detail?: string[] };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function neutral(text: string, companyName: string) {
  if (!companyName.trim()) return text;
  return text.replace(new RegExp(esc(companyName.trim()), "gi"), "{Company}");
}

const blankRatio = (rows: string[][]) => {
  const cells = rows.flatMap((r) => r.slice(1));
  return cells.length ? cells.filter((c) => !c.trim() || /^[-_.\s☐✓✔]*$/.test(c)).length / cells.length : 1;
};

/** True when the document is mostly a blank form to be filled by hand. */
export function isFillInForm(c: DocumentContent) {
  const tables = c.blocks.filter((b): b is Extract<Block, { type: "table" }> => b.type === "table");
  if (!tables.length) return false;
  const words = c.blocks.filter((b) => b.type === "paragraph").reduce((a, b) => a + (b.type === "paragraph" ? b.text.split(/\s+/).length : 0), 0);
  return words < 120 && tables.every((t) => blankRatio(t.rows) >= 0.7);
}

export function skeletonOf(content: DocumentContent, companyName: string): Skeleton {
  const nt = (s: string) => neutral(s, companyName);
  const parts: SkeletonPart[] = content.blocks.map((b): SkeletonPart => {
    switch (b.type) {
      case "heading": return { type: "heading", level: b.level, text: nt(b.text) };
      case "paragraph": return { type: "paragraph", words: b.text.split(/\s+/).filter(Boolean).length };
      case "bullets": case "numbered": return { type: b.type, count: b.items.length };
      case "table": return { type: "table", caption: nt(b.caption), columns: b.columns.map(nt), rows: b.rows.length, blank: blankRatio(b.rows) >= 0.7 };
      case "orgchart": return { type: "orgchart" };
      case "flow": return { type: "flow" };
      case "signoff": return { type: "signoff", detail: b.roles };
    }
  });
  const skeleton: Skeleton = { title: nt(content.title), parts };
  if (isFillInForm(content)) {
    skeleton.form = JSON.parse(nt(JSON.stringify(content))) as DocumentContent;
  }
  return skeleton;
}

/** Instruction text for the AI: follow this approved structure exactly, with this company's own facts. */
export function skeletonText(s: Skeleton) {
  const lines = s.parts.map((p) => {
    switch (p.type) {
      case "heading": return `${"#".repeat(p.level)} ${p.text}`;
      case "paragraph": return `[paragraph, about ${Math.max(10, Math.round(p.words / 10) * 10)} words]`;
      case "bullets": return `[bullet list, about ${p.count} points]`;
      case "numbered": return `[numbered steps, about ${p.count} steps]`;
      case "table": return `[table "${p.caption}" with columns: ${p.columns.join(" | ")}; about ${p.rows} rows${p.blank ? ", left blank for filling by hand" : ""}]`;
      case "signoff": return `[sign-off for: ${(p.detail ?? []).join(", ")}]`;
      default: return `[${p.type}]`;
    }
  });
  return `Title pattern: ${s.title}\n${lines.join("\n")}`;
}

/** Builds a fill-in form for another company with no AI at all. */
export function formFromSkeleton(s: Skeleton, companyName: string, subject?: string): DocumentContent | null {
  if (!s.form) return null;
  const filled = JSON.parse(JSON.stringify(s.form).replaceAll("{Company}", companyName.replace(/"/g, "'"))) as DocumentContent;
  if (subject) filled.title = filled.title.replace(/–\s*[^–]+$/, "").trim() + ` – ${subject}`;
  return filled;
}
