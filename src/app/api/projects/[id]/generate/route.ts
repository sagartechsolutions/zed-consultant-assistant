import { requireUser, HttpError } from "@/lib/supabase/server";
import { logUsage, projectContext } from "@/lib/data";
import { generateDocument, rewriteSentences } from "@/lib/ai/tasks";
import { docTypeById, parameterById } from "@/lib/zed/catalogue";
import { PRESENTATIONS, type Presentation } from "@/lib/zed/styles";
import { answersText } from "@/lib/zed/questions";
import { formFromSkeleton, skeletonText, type Skeleton } from "@/lib/zed/skeleton";
import { DOC_USES } from "@/lib/zed/details";
import { fingerprints, replaceSentences } from "@/lib/uniqueness";
import type { DocLength, DocumentContent } from "@/lib/zed/types";

export const maxDuration = 300;

type Mode = "auto" | "fresh" | "format";
type Event =
  | { type: "stage"; stage: "preparing" | "writing" | "checking" | "saving"; label: string }
  | { type: "progress"; chars: number; heading?: string }
  | { type: "done"; id: string; title: string; rewritten: number; tokens: number; how: "no-ai" | "format" | "fresh" }
  | { type: "error"; error: string };

/**
 * POST { docTypeId, milestone, mode?, formatTemplateId?, length?, presentation?, instructions?, referenceDocumentId?, subject?, secondLanguage? }
 *
 * Prepares ONE document and streams progress as JSON lines. The browser can stop it at any moment
 * (closing the request stops the AI too, so no tokens are wasted).
 *
 * Cost order, cheapest first:
 *   1. an approved fill-in form for this document type  -> copied for this company, no AI at all
 *   2. an approved format for this document type        -> low-cost model follows that structure
 *   3. nothing approved yet                              -> full model writes it fresh
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const enc = new TextEncoder();
  let send: (e: Event) => void = () => {};
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      send = (e) => { try { controller.enqueue(enc.encode(JSON.stringify(e) + "\n")); } catch { /* client left */ } };
      try {
        await run(req, id, send);
      } catch (e) {
        if (!req.signal.aborted) {
          const msg = e instanceof Error ? e.message : "Something went wrong.";
          if (!(e instanceof HttpError)) console.error(e);
          send({ type: "error", error: /abort/i.test(msg) ? "Stopped." : msg });
        }
      } finally {
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" } });
}

async function run(req: Request, id: string, send: (e: Event) => void) {
  const { supabase, user } = await requireUser();
  const b = await req.json();
  const dt = docTypeById(b.docTypeId);
  if (!dt) throw new HttpError(400, "Unknown document type.");
  if (b.milestone === "M1") throw new HttpError(400, "M1 has no documents. Use M1 observations for the baseline report.");
  if (!dt.milestones.includes(b.milestone)) throw new HttpError(400, `${dt.title} does not belong to ${b.milestone}.`);
  const subject = typeof b.subject === "string" && b.subject.trim() ? b.subject.trim().slice(0, 120) : undefined;
  if (dt.perItem && !subject) throw new HttpError(400, `Name the ${dt.perItem.kind} for ${dt.title}.`);
  const mode: Mode = ["auto", "fresh", "format"].includes(b.mode) ? b.mode : "auto";

  send({ type: "stage", stage: "preparing", label: "Reading the company profile and your inputs" });
  const pno = dt.parameter ? parameterById(dt.parameter)?.no : undefined;
  const [project, { data: proj }, { data: obs }, { data: ans }, template] = await Promise.all([
    projectContext(supabase, id, user.id),
    supabase.from("projects").select("default_length, default_presentation, msme_name").eq("id", id).single(),
    pno ? supabase.from("portal_entries").select("fields").eq("project_id", id).eq("milestone", b.milestone).eq("ref", `obs-${pno}`).maybeSingle() : Promise.resolve({ data: null }),
    pno ? supabase.from("param_answers").select("answers").eq("project_id", id).eq("parameter_no", pno).maybeSingle() : Promise.resolve({ data: null }),
    findTemplate(supabase, user.id, dt.id, mode === "fresh" ? null : b.formatTemplateId),
  ]);
  if (!project.understanding) throw new HttpError(409, "Confirm the company understanding before preparing documents.");
  if (mode === "format" && !template) throw new HttpError(400, "There is no saved format for this document yet. Choose “Write fresh”.");

  const presentation: Presentation = PRESENTATIONS.some((p) => p.id === b.presentation) ? b.presentation : (template?.presentation ?? proj?.default_presentation ?? "auto");
  const length: DocLength = b.length ?? template?.length ?? proj?.default_length ?? "standard";
  const f = (obs?.fields ?? {}) as { observations?: string; opinion?: string };
  const consultantInputs = [f.observations && `Observations: ${f.observations}`, f.opinion && `Consultant's opinion: ${f.opinion}`].filter(Boolean).join("\n") || undefined;
  const questionnaire = pno ? answersText(pno, ans?.answers as Record<string, string>) || undefined : undefined;
  const skeleton = template?.skeleton as Skeleton | undefined;

  let content: DocumentContent | null = null;
  let how: "no-ai" | "format" | "fresh" = "fresh";
  let tokens = 0;
  let rewritten = 0;

  // 1. Approved blank form: no AI needed. Not when this document lists real rows from Company details
  //    (machines, instruments, products …): then the form is followed but written with those rows.
  const usesDetails = DOC_USES[dt.id] ? (project.detailsFilled ?? []).includes(DOC_USES[dt.id]) : false;
  if (skeleton?.form && !dt.perItem && !b.instructions && !b.secondLanguage && !usesDetails) {
    content = formFromSkeleton(skeleton, project.msmeName, subject);
    how = "no-ai";
    send({ type: "stage", stage: "writing", label: "Using your approved form (no AI needed)" });
  }

  // 2 and 3. Written by the AI, from the approved structure when there is one.
  if (!content) {
    how = skeleton ? "format" : "fresh";
    send({ type: "stage", stage: "writing", label: skeleton ? "Writing from your approved format (low-cost AI)" : "Writing the document" });
    let referenceText: string | undefined;
    if (b.referenceDocumentId && !skeleton) {
      const { data: ref } = await supabase.from("documents").select("content").eq("id", b.referenceDocumentId).single();
      if (ref) referenceText = JSON.stringify(ref.content);
    }
    let lastSent = 0;
    const gen = await generateDocument({
      project, docTypeId: dt.id, length, instructions: b.instructions, referenceText, subject,
      secondLanguage: b.secondLanguage === "mr" || b.secondLanguage === "hi" ? b.secondLanguage : undefined,
      presentation, consultantInputs, milestone: b.milestone, questionnaire,
      formatSkeleton: skeleton ? skeletonText(skeleton) : undefined,
      tier: skeleton ? "light" : "draft",
      signal: req.signal,
      onText: (chars, snap) => {
        if (chars - lastSent < 300) return;
        lastSent = chars;
        const heads = [...snap.matchAll(/"type":"heading","level":\d,"text":"((?:[^"\\]|\\.)*)"/g)];
        send({ type: "progress", chars, heading: heads.at(-1)?.[1]?.replace(/\\"/g, '"') });
      },
    });
    await logUsage(supabase, user.id, id, gen.usage);
    tokens += gen.usage.input_tokens + gen.usage.output_tokens;
    content = subject ? { ...gen.content, title: `${dt.title} – ${subject}` } : gen.content;
  }

  // Uniqueness: no sentence may repeat another company's documents.
  send({ type: "stage", stage: "checking", label: "Checking that no sentence repeats another company" });
  const names = [project.msmeName];
  let prints = fingerprints(content, names);
  const hashes = [...prints.keys()];
  if (hashes.length && how !== "no-ai") {
    const { data: hits } = await supabase.from("sentence_fingerprints").select("hash").in("hash", hashes).neq("project_id", id);
    const flagged = [...new Set((hits ?? []).map((h) => String(h.hash)))].map((h) => prints.get(h)!).filter(Boolean);
    rewritten = flagged.length;
    if (flagged.length) {
      const rw = await rewriteSentences({ msmeName: project.msmeName, sentences: flagged });
      await logUsage(supabase, user.id, id, rw.usage);
      tokens += rw.usage.input_tokens + rw.usage.output_tokens;
      content = replaceSentences(content, new Map(flagged.map((s, i) => [s, rw.rewrites[i]])));
      prints = fingerprints(content, names);
    }
  }

  send({ type: "stage", stage: "saving", label: "Saving the draft" });
  const { data: doc, error } = await supabase.from("documents").insert({
    project_id: id, doc_type: dt.id, milestone: b.milestone, parameter: dt.parameter,
    title: subject ? `${dt.title} – ${subject}` : content.title || dt.title, content, length, subject: subject ?? null,
    style: template?.style_id ?? null, letterhead: template ? template.letterhead : null, format_template_id: template?.id ?? null,
  }).select("id, title").single();
  if (error) throw error;
  const rows = [...prints.keys()].map((hash) => ({ hash, project_id: id, document_id: doc.id }));
  if (rows.length) await supabase.from("sentence_fingerprints").insert(rows);
  if (template) await supabase.from("format_templates").update({ times_used: (template.times_used ?? 0) + 1 }).eq("id", template.id);

  send({ type: "done", id: doc.id, title: doc.title, rewritten, tokens, how });
}

type Supa = Awaited<ReturnType<typeof requireUser>>["supabase"];
interface Template {
  id: string; style_id: string; presentation: Presentation; length: DocLength; letterhead: boolean;
  skeleton: unknown; times_used: number; consultant_id: string; shared: boolean;
}
const TEMPLATE_COLS = "id, style_id, presentation, length, letterhead, skeleton, times_used, consultant_id, shared";

async function findTemplate(supabase: Supa, userId: string, docType: string, chosen: string | null | undefined): Promise<Template | null> {
  if (chosen === null) return null;
  if (chosen) {
    const { data } = await supabase.from("format_templates").select(TEMPLATE_COLS).eq("id", chosen).maybeSingle();
    return data as Template | null;
  }
  // Auto: my own newest format for this document type, else a format shared by the team.
  const { data } = await supabase.from("format_templates").select(TEMPLATE_COLS).eq("doc_type", docType).order("updated_at", { ascending: false }).limit(10);
  const list = (data ?? []) as Template[];
  return list.find((t) => t.consultant_id === userId) ?? list.find((t) => t.shared) ?? null;
}
