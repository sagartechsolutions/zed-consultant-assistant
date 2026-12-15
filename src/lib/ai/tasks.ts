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
    `Writing tone: ${p.writingTone}`,
    p.consultantStyle ? `Consultant's style notes: ${p.consultantStyle}` : "",
  ].filter(Boolean).join("\n");
}

// ---------------------------------------------------------------------------
// 1. Understand the company from typed text, voice transcripts and uploaded profiles
// ---------------------------------------------------------------------------

const ProfileSchema = z.object({
  businessDescription: z.string(),
  products: z.array(z.string()),
  processes: z.array(z.string()),
  machines: z.array(z.string()),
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

export async function generateDocument(input: {
  project: ProjectContext;
  docTypeId: string;
  length: DocLength;
  instructions?: string;
  referenceText?: string;
  avoidSentences?: string[];
}): Promise<{ content: DocumentContent; usage: UsageRecord }> {
  const dt = docTypeById(input.docTypeId);
  if (!dt) throw new Error(`Unknown document type ${input.docTypeId}`);
  const param = dt.parameter ? parameterById(dt.parameter) : null;
  const req = dt.requirement ? requirementByNo(dt.requirement) : undefined;
  const model = MODEL_DRAFT;

  const parts = [
    `Write: ${dt.title} (document ${dt.ref})`,
    param ? `ZED parameter: ${param.no}. ${param.name}` : `Milestone document (${dt.milestones.join("/")})`,
    req ? `Requirement ${req.no}: ${req.text}. Assessor looks for: ${req.evidence.join("; ")}.` : "",
    `It must cover:\n${dt.mustInclude.map((m) => `- ${m}`).join("\n")}`,
    dt.orientation === "landscape" ? "This prints on a landscape page: tables may have up to 11 columns." : "This prints on a portrait page: keep tables to 7 columns or fewer.",
    `Writing approach for this company: ${approachFor(input.project.id + dt.id)}`,
    LENGTH_HINT[input.length],
    input.instructions ? `Consultant's instructions: ${input.instructions}` : "",
    input.referenceText
      ? `Reference document from another company. Use it only for structure ideas. Do NOT reuse its sentences; write everything fresh for this company:\n"""${input.referenceText.slice(0, 12000)}"""`
      : "",
    input.avoidSentences?.length
      ? `These sentences already exist in other companies' documents. Do not use them or close variants:\n${input.avoidSentences.map((s) => `- ${s}`).join("\n")}`
      : "",
  ].filter(Boolean);

  const msg = await anthropic().beta.messages.parse({
    model,
    max_tokens: 16000,
    ...fallbackFor(model),
    output_config: { effort: "medium", format: betaZodOutputFormat(DocumentContentSchema) },
    system: system(companyContext(input.project)),
    messages: [{ role: "user", content: parts.join("\n\n") }],
  });
  checkStop(msg);
  if (!msg.parsed_output) throw new Error("Could not read the AI response.");
  return { content: msg.parsed_output, usage: usageOf("generate", model, msg.usage) };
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

// ---------------------------------------------------------------------------
// 6. ZED assistant Q&A
// ---------------------------------------------------------------------------

export async function askAssistant(input: {
  question: string;
  history: { role: "user" | "assistant"; content: string }[];
  project?: ProjectContext;
}): Promise<{ answer: string; usage: UsageRecord }> {
  const model = MODEL_LIGHT;
  const msg = await anthropic().beta.messages.create({
    model,
    max_tokens: 4000,
    output_config: { effort: "low" },
    system: [
      ...system(input.project ? companyContext(input.project) : undefined),
      { type: "text", text: "Now act as a helpful ZED expert answering the consultant or MSME. Answer in English unless asked in Marathi, then answer in simple Marathi. Be brief and practical. Say when you are not sure." },
    ],
    messages: [...input.history.slice(-10), { role: "user", content: input.question }],
  });
  checkStop(msg);
  const answer = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
  return { answer, usage: usageOf("assistant", model, msg.usage) };
}
