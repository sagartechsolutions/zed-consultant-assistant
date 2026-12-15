import { z } from "zod";

/**
 * A document is stored as structured blocks, not as HTML or Word.
 * Claude writes only these blocks; the app turns them into the
 * on-screen view, print/PDF and DOCX in any of the format styles.
 */
export const BlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("heading"), level: z.number().int().min(1).max(3), text: z.string() }),
  z.object({ type: z.literal("paragraph"), text: z.string() }),
  z.object({ type: z.literal("bullets"), items: z.array(z.string()) }),
  z.object({ type: z.literal("numbered"), items: z.array(z.string()) }),
  z.object({
    type: z.literal("table"),
    caption: z.string(),
    columns: z.array(z.string()),
    rows: z.array(z.array(z.string())),
  }),
  z.object({
    type: z.literal("orgchart"),
    nodes: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        role: z.string(),
        parentId: z.string(),
      }),
    ),
  }),
  z.object({
    type: z.literal("flow"),
    caption: z.string(),
    steps: z.array(z.object({ label: z.string(), detail: z.string() })),
  }),
  z.object({
    type: z.literal("signoff"),
    roles: z.array(z.string()),
  }),
]);
export type Block = z.infer<typeof BlockSchema>;

export const DocumentContentSchema = z.object({
  title: z.string(),
  blocks: z.array(BlockSchema),
});
export type DocumentContent = z.infer<typeof DocumentContentSchema>;

/** Document control header shown on every page (ISO style). Filled by the app, not by AI. */
export interface DocControl {
  docNo: string;
  issueDate: string;
  revision: string;
  revisionDate: string;
  preparedBy: string;
  approvedBy: string;
  orientation: "portrait" | "landscape";
}

export type Milestone = "M1" | "M2" | "M3";
export type Level = "bronze" | "silver" | "gold";
export type DocLength = "short" | "standard" | "detailed";

export interface CompanyProfile {
  businessDescription?: string;
  products?: string[];
  processes?: string[];
  machines?: string[];
  rawMaterials?: string[];
  customers?: string[];
  teamSize?: { total?: number; staff?: number; workers?: number; contract?: number };
  keyPeople?: { name: string; role: string }[];
  departments?: string[];
  shifts?: string;
  plantArea?: string;
  certifications?: string[];
  energySources?: string[];
  wasteStreams?: string[];
  existingPractices?: string[];
  challenges?: string[];
  notes?: string;
}
