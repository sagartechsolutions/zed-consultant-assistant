import type { Presentation } from "@/lib/zed/styles";
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { anthropic, MODEL_DRAFT, MODEL_LIGHT, fallbackFor, usageOf, AiRefusalError, type UsageRecord } from "./client";
import { ZED_KNOWLEDGE, approachFor } from "./knowledge";
import { DocumentContentSchema, type DocumentContent, type DocLength } from "@/lib/zed/types";
import { docTypeById, parameterById, parametersFor, requirementByNo } from "@/lib/zed/catalogue";
import { sectorNotes } from "@/lib/zed/sectors";

type System = Anthropic.Beta.BetaTextBlockParam[];

/** Cached system prefix: fixed ZED knowledge, then (optionally) the company context. */
function system(companyContext?: string): System {
  const blocks: System = [{ type: "text", text: ZED_KNOWLEDGE, cache_control: { type: "ephemeral" } }];
  if (companyContext) {
    blocks.push({ type: "text", text: companyContext, cache_control: { type: "ephemeral" } });
  }
  return blocks;
}

function checkStop(msg: { stop_reason: string | null }) {
  if (msg.stop_reason === "refusal") throw new AiRefusalError("The AI declined this request. Try rewording it.");
  if (msg.stop_reason === "max_tokens") throw new Error("The document was too long for one pass. Choose a shorter length.");
}

export interface ProjectContext {
  id: string;
  msmeName: string;
  targetLevel: "silver" | "gold";
  enterpriseSize?: string | null;
  address?: string | null;
  profile: unknown;
  understanding?: string | null;
  writingTone: string;
  consultantStyle?: string;
  nicDivision?: number | null;
  /** Compact employee list: "Name (Designation, Department, ZED role)" */
  people?: string;
  /** Company details (machines, instruments, products, process flow …) as compact text */
  details?: string;
  /** Keys of the company-detail sections that have entries */
  detailsFilled?: string[];
}

export function companyContext(p: ProjectContext): string {
  // Compact JSON keeps tokens low; stable key order keeps the cache warm.
  return [
    "# Company",
    `Name: ${p.msmeName}`,
    `Target level: ${p.targetLevel}`,
    p.enterpriseSize ? `Size: ${p.enterpriseSize}` : "",
    p.address ? `Address: ${p.address}` : "",
    `Profile: ${JSON.stringify(p.profile)}`,
    sectorNotes(p.nicDivision, parametersFor(p.targetLevel).map((x) => x.no)),
    p.understanding ? `Confirmed understanding: ${p.understanding}` : "",
    p.people ? `People (use these real names and roles where a person is needed): ${p.people}` : "",
    p.details ?? "",
    `Writing tone: ${p.writingTone}`,
    p.consultantStyle ? `Consultant's style notes: ${p.consultantStyle}` : "",
  ].filter(Boolean).join("\n");
}

// ---------------------------------------------------------------------------
// 1. Understand the company from typed text, voice transcripts and uploaded profiles
// ---------------------------------------------------------------------------

const ProfileSchema = z.object({
  businessDescription: z.string(),
  scope: z.string().describe("Scope of the organisation in one sentence, e.g. 'Manufacture and supply of …'; empty if not clear"),
  products: z.array(z.string()),
  processes: z.array(z.string()).describe("Process steps in their real order, from raw material to dispatch"),
  machines: z.array(z.string()),
  instruments: z.array(z.string()).describe("Measuring instruments and gauges mentioned"),
  areas: z.array(z.string()).describe("Plant areas or zones, e.g. Machine shop, Store, Dispatch"),
  rawMaterials: z.array(z.string()),
  customers: z.array(z.string()),
  teamTotal: z.number().int(),
  keyPeople: z.array(z.object({ name: z.string(), role: z.string() })),
  departments: z.array(z.string()),
  shifts: z.string(),
  certifications: z.array(z.string()),
  energySources: z.array(z.string()),
  wasteStreams: z.array(z.string()),
  existingPractices: z.array(z.string()),
  challenges: z.array(z.string()),
  notes: z.string(),
});

const UnderstandingSchema = z.object({
  profile: ProfileSchema,
  understanding: z.string().describe("Short summary (120-200 words) of the company and what the consultant needs, written to the consultant"),
  questions: z.array(z.string()).describe("Up to 5 short questions about missing facts that would most improve the documents"),
});
export type Understanding = z.infer<typeof UnderstandingSchema>;

export async function understandCompany(input: {
  msmeName: string;
  targetLevel: string;
  existingProfile: unknown;
  sources: string[];
  /** An uploaded company profile (PDF or image), read directly by the AI */
  attachment?: { mediaType: string; data: string };
}): Promise<{ result: Understanding; usage: UsageRecord }> {
  const model = MODEL_DRAFT;
  const msg = await anthropic().beta.messages.parse({
    model,
    max_tokens: 8000,
    ...fallbackFor(model),
    output_config: { effort: "low", format: betaZodOutputFormat(UnderstandingSchema) },
    system: system(),
    messages: [{
      role: "user",
      content: [
        ...attachmentBlocks(input.attachment),
        { type: "text", text:
        `Build the company profile for ${input.msmeName} (target ZED ${input.targetLevel}).\n` +
        `Merge the existing profile with the new notes. The notes may be in English or Marathi, ` +
        `or a mix; write everything in English. Use empty values when a fact is unknown; do not guess.\n\n` +
        `Existing profile: ${JSON.stringify(input.existingProfile ?? {})}\n\n` +
        (input.attachment ? "The attached file is the company's own profile.\n\n" : "") +
        input.sources.map((s, i) => `Note ${i + 1}:\n${s}`).join("\n\n") },
      ],
    }],
  });
  checkStop(msg);
  if (!msg.parsed_output) throw new Error("Could not read the AI response.");
  return { result: msg.parsed_output, usage: usageOf("understand", model, msg.usage) };
}

function attachmentBlocks(a?: { mediaType: string; data: string }): Anthropic.Beta.BetaContentBlockParam[] {
  if (!a) return [];
  if (a.mediaType === "application/pdf") {
    return [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: a.data } }];
  }
  if (["image/jpeg", "image/png", "image/webp", "image/gif"].includes(a.mediaType)) {
    return [{ type: "image", source: { type: "base64", media_type: a.mediaType as "image/jpeg", data: a.data } }];
  }
  return [];
}

// ---------------------------------------------------------------------------
// 2. Generate a document
// ---------------------------------------------------------------------------

const LENGTH_HINT: Record<DocLength, string> = {
  short: "Keep it to about one printed page.",
  standard: "Aim for two to three printed pages.",
  detailed: "Be thorough; four to six printed pages is fine.",
};

const PRESENTATION_HINT: Record<Presentation, (kind: string) => string> = {
  auto: (kind) => kind === "register" || kind === "form"
    ? "Presentation: this is a record to be filled in, so use a table with blank rows where needed."
    : "Presentation: write in text form (headings, short paragraphs, numbered steps, bullet lists). Use a table only where the content is truly a grid (responsibilities matrix, schedule, checklist). Where the list below says 'Table:', you may still write it as a list if that reads better.",
  text: (kind) => kind === "register" || kind === "form"
    ? "Presentation: the consultant prefers text form. Explain the record's purpose and method in text, and keep one table only for the part that is filled in by hand."
    : "Presentation: TEXT FORM ONLY. Use headings, paragraphs, numbered steps and bullet lists. Do not use tables, even where the list below says 'Table:'; write those items as lists.",
  tables: () => "Presentation: the consultant prefers table form. Put procedures, responsibilities, frequencies, checks and records in clear tables wherever possible, with short text around them.",
};

export async function generateDocument(input: {
  project: ProjectContext;
  docTypeId: string;
  length: DocLength;
  instructions?: string;
  referenceText?: string;
  avoidSentences?: string[];
  subject?: string;
  secondLanguage?: "mr" | "hi";
  presentation?: Presentation;
  /** The consultant's observations and opinion for this parameter at this milestone */
  consultantInputs?: string;
  milestone?: "M2" | "M3";
  /** Facts the consultant gave in the parameter questionnaire */
  questionnaire?: string;
  /** An approved format to follow exactly (structure only, no company data) */
  formatSkeleton?: string;
  /** "light" = low-cost model, used when an approved format already fixes the structure */
  tier?: "draft" | "light";
  onText?: (chars: number, snapshot: string) => void;
  signal?: AbortSignal;
}): Promise<{ content: DocumentContent; usage: UsageRecord }> {
  const dt = docTypeById(input.docTypeId);
  if (!dt) throw new Error(`Unknown document type ${input.docTypeId}`);
  const param = dt.parameter ? parameterById(dt.parameter) : null;
  const req = dt.requirement ? requirementByNo(dt.requirement) : undefined;
  const model = input.tier === "light" ? MODEL_LIGHT : MODEL_DRAFT;

  const parts = [
    `Write: ${dt.title}${input.subject ? ` for ${input.subject}` : ""} (document ${dt.ref})`,
    input.subject ? `This document covers only ${input.subject} at this company. Where the company details list it, use that row exactly (ID, make, capacity, location, machine, checks). For anything not given, use what is typical and safe for it, and leave blanks for details to fill by hand (make, model, settings).` : "",
    param ? `ZED parameter: ${param.no}. ${param.name}` : `Milestone document (${dt.milestones.join("/")})`,
    req ? `Requirement ${req.no}: ${req.text}. Assessor looks for: ${req.evidence.join("; ")}.` : "",
    `It must cover:\n${dt.mustInclude.map((m) => `- ${m}`).join("\n")}`,
    dt.shopFloor && input.secondLanguage
      ? `Operators use this on the shop floor. Write headings, column headings, checkpoints and instructions in English followed by ${input.secondLanguage === "mr" ? "Marathi" : "Hindi"} in Devanagari, as "English / ${input.secondLanguage === "mr" ? "मराठी" : "हिंदी"}". Keep names, numbers and blanks once. Use simple everyday ${input.secondLanguage === "mr" ? "Marathi" : "Hindi"} that workers speak.`
      : "",
    dt.orientation === "landscape" ? "This prints on a landscape page: tables may have up to 11 columns." : "This prints on a portrait page: keep tables to 7 columns or fewer.",
    `Writing approach for this company: ${approachFor(input.project.id + dt.id)}`,
    LENGTH_HINT[input.length],
    PRESENTATION_HINT[input.presentation ?? "auto"](dt.kind),
    input.milestone === "M3" ? "This is for Milestone 3: the system is now in use, so where it fits refer to records maintained, reviews done and improvements seen." : "",
    input.questionnaire ? `Facts about this company for this parameter (from the consultant's questionnaire). Use them exactly; do not invent other numbers:\n${input.questionnaire}` : "",
    input.consultantInputs ? `The consultant's own observations and opinion for this parameter. Follow them; they override general assumptions:\n${input.consultantInputs}` : "",
    input.formatSkeleton ? `APPROVED FORMAT. The consultant approved this structure for this kind of document. Follow it exactly: same section order, same headings (replace {Company} with this company's name), same table columns, similar length. Write every sentence fresh from THIS company's facts only. Never use names, numbers, machines or products of any other company:\n${input.formatSkeleton}` : "",
    input.instructions ? `Consultant's instructions: ${input.instructions}` : "",
    input.referenceText
      ? `Reference document from another company. Use it only for structure ideas. Do NOT reuse its sentences; write everything fresh for this company:\n"""${input.referenceText.slice(0, 12000)}"""`
      : "",
    input.avoidSentences?.length
      ? `These sentences already exist in other companies' documents. Do not use them or close variants:\n${input.avoidSentences.map((s) => `- ${s}`).join("\n")}`
      : "",
  ].filter(Boolean);

  // Streamed, so the screen can show progress and the consultant can stop it at any moment.
  const stream = anthropic().beta.messages.stream({
    model,
    max_tokens: 16000,
    ...fallbackFor(model),
    output_config: { effort: input.tier === "light" ? "low" : "medium", format: betaZodOutputFormat(DocumentContentSchema) },
    system: system(companyContext(input.project)),
    messages: [{ role: "user", content: parts.join("\n\n") }],
  }, { signal: input.signal });
  if (input.onText) stream.on("text", (_d, snap) => input.onText!(snap.length, snap));
  const msg = await stream.finalMessage();
  checkStop(msg);
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  let content: DocumentContent;
  try { content = DocumentContentSchema.parse(JSON.parse(text)); } catch { throw new Error("Could not read the AI response. Please try again."); }
  return { content, usage: usageOf(input.tier === "light" ? "generate-from-format" : "generate", model, msg.usage) };
}

// ---------------------------------------------------------------------------
// 3. Revise a document from a consultant instruction ("make it shorter", "add forklift hazards")
// ---------------------------------------------------------------------------

export async function reviseDocument(input: {
  project: ProjectContext;
  content: DocumentContent;
  instruction: string;
}): Promise<{ content: DocumentContent; usage: UsageRecord }> {
  const model = MODEL_DRAFT;
  const msg = await anthropic().beta.messages.parse({
    model,
    max_tokens: 16000,
    ...fallbackFor(model),
    output_config: { effort: "low", format: betaZodOutputFormat(DocumentContentSchema) },
    system: system(companyContext(input.project)),
    messages: [{
      role: "user",
      content:
        `Revise this document. Change only what the instruction asks; keep everything else as it is.\n` +
        `Instruction (may be English or Marathi): ${input.instruction}\n\n` +
        `Document: ${JSON.stringify(input.content)}`,
    }],
  });
  checkStop(msg);
  if (!msg.parsed_output) throw new Error("Could not read the AI response.");
  return { content: msg.parsed_output, usage: usageOf("revise", model, msg.usage) };
}

// ---------------------------------------------------------------------------
// Company details read from a photo or PDF of a register (machine list, calibration list, …)
// ---------------------------------------------------------------------------

export async function readDetailRows(input: {
  msmeName: string;
  title: string;
  noun: string;
  columns: { key: string; label: string; hint?: string }[];
  attachment: { mediaType: string; data: string };
}): Promise<{ rows: Record<string, string>[]; usage: UsageRecord }> {
  const model = MODEL_LIGHT;
  const Row = z.object(Object.fromEntries(input.columns.map((c) => [c.key, z.string()])) as Record<string, z.ZodString>);
  const Schema = z.object({ rows: z.array(Row) });
  const blocks = attachmentBlocks(input.attachment);
  if (!blocks.length) throw new Error("Choose a photo (JPG or PNG) or a PDF.");
  const msg = await anthropic().beta.messages.parse({
    model,
    max_tokens: 12000,
    output_config: { effort: "low", format: betaZodOutputFormat(Schema) },
    messages: [{
      role: "user",
      content: [
        ...blocks,
        { type: "text", text:
          `This is a photo, scan or PDF from ${input.msmeName} (a register, list, bill or certificate). ` +
          `Read the ${input.title.toLowerCase()} from it: one row per ${input.noun}, in the order shown.\n` +
          `Columns: ${input.columns.map((c) => `${c.key} = ${c.label}${c.hint ? ` (${c.hint})` : ""}`).join("; ")}.\n` +
          "Copy names, ID numbers, ranges, dates and values exactly as written. Write English (translate Marathi or Hindi words). " +
          "Use an empty string where a value is not shown. Do not add anything that is not in the file. " +
          "If the file has no such list, return no rows." },
      ],
    }],
  });
  checkStop(msg);
  const rows = (msg.parsed_output?.rows ?? []).filter((r) => Object.values(r).some((v) => String(v).trim()));
  return { rows, usage: usageOf("read-details", model, msg.usage) };
}

// ---------------------------------------------------------------------------
// 4. Rewrite only the sentences the uniqueness check flagged (cheap model)
// ---------------------------------------------------------------------------

const RewriteSchema = z.object({ rewrites: z.array(z.string()) });

export async function rewriteSentences(input: {
  msmeName: string;
  sentences: string[];
}): Promise<{ rewrites: string[]; usage: UsageRecord }> {
  const model = MODEL_LIGHT;
  const msg = await anthropic().beta.messages.parse({
    model,
    max_tokens: 4000,
    output_config: { effort: "low", format: betaZodOutputFormat(RewriteSchema) },
    messages: [{
      role: "user",
      content:
        `Rewrite each sentence for ${input.msmeName} so the meaning is the same but the wording and ` +
        `structure are clearly different. Keep any facts, numbers and blanks. Return one rewrite per sentence, in order.\n\n` +
        input.sentences.map((s, i) => `${i + 1}. ${s}`).join("\n"),
    }],
  });
  checkStop(msg);
  const rewrites = msg.parsed_output?.rewrites ?? [];
  if (rewrites.length !== input.sentences.length) throw new Error("Rewrite count mismatch");
  return { rewrites, usage: usageOf("rewrite", model, msg.usage) };
}

// ---------------------------------------------------------------------------
// 5. Marathi / mixed speech to clean English (cheap model)
// ---------------------------------------------------------------------------

export async function toEnglish(text: string): Promise<{ text: string; usage: UsageRecord }> {
  const model = MODEL_LIGHT;
  const msg = await anthropic().beta.messages.create({
    model,
    max_tokens: 4000,
    output_config: { effort: "low" },
    messages: [{
      role: "user",
      content:
        "Convert this dictated note (Marathi, English or mixed) into clear English. Keep every fact, name and number. " +
        "Fix speech-recognition mistakes where obvious. Reply with the English text only.\n\n" + text,
    }],
  });
  checkStop(msg);
  const out = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
  return { text: out, usage: usageOf("translate", model, msg.usage) };
}

/** Polish one portal field written by the consultant: correct, clear, professional, same meaning. */
export async function polishText(input: { text: string; label: string; msmeName?: string }): Promise<{ text: string; usage: UsageRecord }> {
  const model = MODEL_LIGHT;
  const msg = await anthropic().beta.messages.create({
    model,
    max_tokens: 2000,
    output_config: { effort: "low" },
    messages: [{
      role: "user",
      content:
        `Polish this text for the ZED consultancy portal field "${input.label}"${input.msmeName ? ` (MSME: ${input.msmeName})` : ""}. ` +
        "Correct grammar, spelling and ZED terms, make it clear and professional in Indian English, and keep the consultant's meaning, facts, numbers and length roughly the same. " +
        "If it is Marathi or mixed, write it in English. Do not add facts. Reply with the polished text only.\n\n" + input.text,
    }],
  });
  checkStop(msg);
  const out = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
  return { text: out, usage: usageOf("polish", model, msg.usage) };
}

// ---------------------------------------------------------------------------
// 6. ZED assistant Q&A
// ---------------------------------------------------------------------------

export async function askAssistant(input: {
  question: string;
  history: { role: "user" | "assistant"; content: string }[];
  project?: ProjectContext;
  onText?: (delta: string) => void;
  signal?: AbortSignal;
}): Promise<{ answer: string; usage: UsageRecord }> {
  const model = MODEL_LIGHT;
  const history = input.history
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-10)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 6000) }));
  // The conversation must start with the person, so drop a leading answer.
  while (history.length && history[0].role !== "user") history.shift();
  const stream = anthropic().beta.messages.stream({
    model,
    max_tokens: 4000,
    output_config: { effort: "low" },
    system: [
      ...system(input.project ? companyContext(input.project) : undefined),
      {
        type: "text", text: [
          "You are STS ZED Assistance, the helper inside this app for ZED consultants and MSME staff.",
          "Answer in English unless the question is in Marathi or Hindi; then answer in that language, simply.",
          "Be brief and practical: short paragraphs, or a short list with '- ' when there are steps.",
          "Use **bold** only for key words. No tables, no headings longer than one line.",
          "Say clearly when you are not sure, and never invent portal rules, dates or numbers.",
        ].join(" "),
      },
    ],
    messages: [...history, { role: "user", content: input.question.slice(0, 8000) }],
  }, { signal: input.signal });
  if (input.onText) stream.on("text", (delta) => input.onText!(delta));
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") throw new AiRefusalError("The assistant declined this question. Try rewording it.");
  const answer = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
  return { answer, usage: usageOf("assistant", model, msg.usage) };
}

// ---------------------------------------------------------------------------
// 7. Text for the ZED portal (typed by the consultant, field by field)
// ---------------------------------------------------------------------------

const PORTAL_STYLE = [
  "This text is pasted into the ZED consultancy portal, one field at a time. Write plain text only:",
  "no markdown, no headings, no bullet symbols. Where a field lists several actions, write them as short",
  "sentences, or as '1) … 2) …' in one line. Each field is 1 to 4 sentences unless told otherwise.",
  "Write as the consultant reporting what was seen at the site, in the third person, past tense for observations.",
  "Be specific to this company's products, processes, machines, areas and people. Never write text that could",
  "fit any company. Vary sentence openings; do not start several fields the same way.",
  "Do not claim facts that were not given (dates, counts, licence numbers, test results). Where a number is needed",
  "and not known, describe it qualitatively instead.",
].join(" ");

const M1ItemsSchema = z.object({
  items: z.array(z.object({
    no: z.string(),
    conformance: z.enum(["Yes", "No", "Partial"]),
    gaps: z.string(),
    studyRemarks: z.string(),
    plannedActivities: z.string(),
    estimatedDays: z.number().int(),
    planRemarks: z.string(),
    technology: z.string(),
    technologyRationale: z.string(),
    technologyRemarks: z.string(),
  })),
});
export type PortalM1Item = z.infer<typeof M1ItemsSchema>["items"][number];

export async function writePortalM1(input: {
  project: ProjectContext;
  parameter: { no: number; name: string };
  requirements: { no: string; text: string }[];
  siteNotes?: string;
  avoidSentences?: string[];
}): Promise<{ items: PortalM1Item[]; usage: UsageRecord }> {
  const model = MODEL_DRAFT;
  const prompt = [
    `Milestone 1 (Basic Diagnostic Study, Handholding Action Plan, Technology Intervention) for parameter ${input.parameter.no}. ${input.parameter.name}.`,
    "For EACH requirement below return one item with these portal fields:",
    "- conformance: Yes, No or Partial, from what the site notes and company facts show. If nothing formal exists, No; if some practice exists but is not documented or not complete, Partial.",
    "- gaps: what is missing against the requirement at this company (2–3 sentences).",
    "- studyRemarks: what the company does today informally, one or two sentences.",
    "- plannedActivities: concrete actions for the 4-month handholding, naming the documents/records/displays to be put in place and where in the plant.",
    "- estimatedDays: realistic days to implement (usually 10–40; documents only ~10–20, systems that need records over time ~25–40).",
    "- planRemarks: how it will be reviewed or sustained, one sentence.",
    "- technology: a real, affordable technology intervention for this company only where it clearly helps (for example ERP or production/inventory software module, digital energy meters, VFDs, solar PV, sensors or IoT monitoring, CCTV, barcode/QR traceability, calibrated gauges, mobile checklist apps); otherwise exactly 'No technology intervention'.",
    "- technologyRationale and technologyRemarks: why and how it applies here; if no intervention, write 'Not applicable' in both.",
    "Do not suggest the same technology for every requirement.",
    PORTAL_STYLE,
    `Writing approach: ${approachFor(input.project.id + "M1" + input.parameter.no)}`,
    input.siteNotes ? `Consultant's site observations (may be English or Marathi; use as facts):\n${input.siteNotes}` : "No site observations were given; rely on the company facts.",
    input.siteNotes ? "Your job is to turn the consultant's observations and opinion into correct, polished portal text: keep their facts and judgement (including any conformance they state), fix language, add the ZED terms and specific planned activities. Do not contradict them and do not invent facts they did not give." : "",
    `Requirements:\n${input.requirements.map((r) => `${r.no} ${r.text}`).join("\n")}`,
    input.avoidSentences?.length ? `Do not use these sentences or close variants (used for other companies):\n${input.avoidSentences.map((s) => `- ${s}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");

  const msg = await anthropic().beta.messages.parse({
    model,
    max_tokens: 12000,
    ...fallbackFor(model),
    output_config: { effort: "medium", format: betaZodOutputFormat(M1ItemsSchema) },
    system: system(companyContext(input.project)),
    messages: [{ role: "user", content: prompt }],
  });
  checkStop(msg);
  if (!msg.parsed_output) throw new Error("Could not read the AI response.");
  return { items: msg.parsed_output.items, usage: usageOf("portal-m1", model, msg.usage) };
}

const ProgressSchema = z.object({
  items: z.array(z.object({ no: z.string(), completed: z.enum(["Yes", "Partial", "No"]), remarks: z.string() })),
});
export type PortalProgressItem = z.infer<typeof ProgressSchema>["items"][number];

export async function writePortalProgress(input: {
  project: ProjectContext;
  milestone: "M2" | "M3";
  parameter: { no: number; name: string };
  requirements: { no: string; text: string; planned?: string; earlier?: string }[];
  documents: { title: string; status: string }[];
  siteNotes?: string;
}): Promise<{ items: PortalProgressItem[]; usage: UsageRecord }> {
  const model = MODEL_LIGHT;
  const prompt = [
    `${input.milestone === "M2" ? "Milestone 2, Progress Review 1" : "Milestone 3, Progress Review 2"} for parameter ${input.parameter.no}. ${input.parameter.name}.`,
    "For EACH requirement return: completed (Yes, Partial or No) and remarks (2–4 sentences) naming the documents, records or displays prepared,",
    "what has been implemented at the site, and what is still being strengthened. Partial when documents exist but records over time are not yet built;",
    input.milestone === "M3" ? "at M3, Yes when the planned activity is in place and records are being maintained." : "at M2 most items are usually Partial.",
    "Mention only documents from the list below or from the site notes.",
    PORTAL_STYLE,
    `Documents prepared for this parameter: ${input.documents.length ? input.documents.map((d) => `${d.title} (${d.status})`).join("; ") : "none recorded in the app"}`,
    input.siteNotes ? `Consultant's site observations:\n${input.siteNotes}` : "",
    `Requirements with the planned activities from M1${input.milestone === "M3" ? " and the M2 status" : ""}:\n` +
      input.requirements.map((r) => `${r.no} ${r.text}\n  Planned: ${r.planned ?? "not recorded"}${r.earlier ? `\n  Earlier status: ${r.earlier}` : ""}`).join("\n"),
  ].filter(Boolean).join("\n\n");

  const msg = await anthropic().beta.messages.parse({
    model,
    max_tokens: 6000,
    output_config: { effort: "low", format: betaZodOutputFormat(ProgressSchema) },
    system: system(companyContext(input.project)),
    messages: [{ role: "user", content: prompt }],
  });
  checkStop(msg);
  if (!msg.parsed_output) throw new Error("Could not read the AI response.");
  return { items: msg.parsed_output.items, usage: usageOf(`portal-${input.milestone.toLowerCase()}`, model, msg.usage) };
}

export async function writePortalMeetings(input: {
  project: ProjectContext;
  milestone: "M1" | "M2" | "M3";
  fields: { key: string; label: string }[];
  siteNotes?: string;
}): Promise<{ fields: Record<string, string>; usage: UsageRecord }> {
  const model = MODEL_LIGHT;
  const schema = z.object(Object.fromEntries(input.fields.map((f) => [f.key, z.string()])) as Record<string, z.ZodString>);
  const prompt = [
    `Write the ${input.milestone} meeting, training and closing text for the ZED portal.`,
    "Each field is one paragraph of 3–5 sentences describing what was covered with this company's management and team:",
    input.fields.map((f) => `- ${f.key}: ${f.label}`).join("\n"),
    input.milestone === "M1"
      ? "Opening: purpose, scope and method of the diagnostic study. ZED training: scheme, levels and parameters. HAP training: gaps found and the action plan. Closing: key gaps and agreed actions. Final comments: report submitted for review."
      : "Opening: objective of this progress review. Training: progress of the action plan and next steps. Closing: what was completed, what is partial, recommendations. Final comments: report submitted with implementation status.",
    PORTAL_STYLE,
    input.siteNotes ? `Consultant's notes:\n${input.siteNotes}` : "",
  ].filter(Boolean).join("\n\n");

  const msg = await anthropic().beta.messages.parse({
    model,
    max_tokens: 4000,
    output_config: { effort: "low", format: betaZodOutputFormat(schema) },
    system: system(companyContext(input.project)),
    messages: [{ role: "user", content: prompt }],
  });
  checkStop(msg);
  if (!msg.parsed_output) throw new Error("Could not read the AI response.");
  return { fields: msg.parsed_output as Record<string, string>, usage: usageOf(`portal-meetings`, model, msg.usage) };
}
