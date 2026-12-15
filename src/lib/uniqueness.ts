import type { Block, DocumentContent } from "@/lib/zed/types";

/**
 * Cross-company uniqueness check, done without spending AI tokens.
 *
 * Every sentence of a saved document is normalised (lower case, company name,
 * numbers and punctuation removed) and hashed. Before a new draft is shown,
 * its sentence hashes are looked up among the consultant's OTHER companies.
 * Only matching sentences are sent back to the AI for a rewrite.
 */

const MIN_WORDS = 7;

export function sentencesOf(content: DocumentContent): string[] {
  const texts: string[] = [];
  const push = (t: string) => texts.push(...splitSentences(t));
  for (const b of content.blocks) {
    switch (b.type) {
      case "paragraph": push(b.text); break;
      case "bullets":
      case "numbered": b.items.forEach(push); break;
      case "table": b.rows.forEach((r) => r.forEach(push)); break;
      case "flow": b.steps.forEach((s) => push(s.detail)); break;
      default: break;
    }
  }
  return texts.filter((s) => s.split(/\s+/).length >= MIN_WORDS);
}

function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?;])\s+(?=[A-Z0-9])/).map((s) => s.trim()).filter(Boolean);
}

export function normalise(sentence: string, companyNames: string[] = []): string {
  let s = sentence.toLowerCase();
  for (const n of companyNames) if (n) s = s.split(n.toLowerCase()).join(" ");
  return s.replace(/[0-9]+/g, " ").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
}

/** 64-bit FNV-1a, returned as a signed bigint string to fit Postgres bigint. */
export function hashSentence(normalised: string): string {
  let h = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  for (let i = 0; i < normalised.length; i++) {
    h ^= BigInt(normalised.charCodeAt(i));
    h = (h * prime) & 0xffffffffffffffffn;
  }
  return BigInt.asIntN(64, h).toString();
}

export function fingerprints(content: DocumentContent, companyNames: string[]) {
  const map = new Map<string, string>(); // hash -> original sentence
  for (const s of sentencesOf(content)) {
    const n = normalise(s, companyNames);
    if (n.split(" ").length >= MIN_WORDS) map.set(hashSentence(n), s);
  }
  return map;
}

/** Replace sentences in a document (used after the AI rewrites flagged ones). */
export function replaceSentences(content: DocumentContent, replacements: Map<string, string>): DocumentContent {
  const fix = (t: string) => {
    let out = t;
    for (const [from, to] of replacements) out = out.split(from).join(to);
    return out;
  };
  const blocks: Block[] = content.blocks.map((b) => {
    switch (b.type) {
      case "paragraph": return { ...b, text: fix(b.text) };
      case "bullets":
      case "numbered": return { ...b, items: b.items.map(fix) };
      case "table": return { ...b, rows: b.rows.map((r) => r.map(fix)) };
      case "flow": return { ...b, steps: b.steps.map((s) => ({ ...s, detail: fix(s.detail) })) };
      default: return b;
    }
  });
  return { ...content, blocks };
}

/** Fingerprints for plain text fields (portal text). */
export function fingerprintsOfTexts(texts: string[], companyNames: string[]) {
  return fingerprints({ title: "", blocks: texts.map((text) => ({ type: "paragraph" as const, text })) }, companyNames);
}

export function replaceInText(text: string, rewrites: Map<string, string>): string {
  let out = text;
  for (const [from, to] of rewrites) if (to) out = out.split(from).join(to);
  return out;
}
