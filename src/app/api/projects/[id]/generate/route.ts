import { requireUser, HttpError } from "@/lib/supabase/server";
import { jsonError, logUsage, projectContext } from "@/lib/data";
import { generateDocument, rewriteSentences } from "@/lib/ai/tasks";
import { docTypeById, parameterById } from "@/lib/zed/catalogue";
import { PRESENTATIONS, type Presentation } from "@/lib/zed/styles";
import { fingerprints, replaceSentences } from "@/lib/uniqueness";
import type { DocLength, DocumentContent } from "@/lib/zed/types";

export const maxDuration = 300;

/**
 * POST { docTypeId, milestone, length?, instructions?, referenceDocumentId?, subject? }
 * Generates ONE document (the browser calls this once per document and shows progress),
 * runs the cross-company uniqueness check, and saves it as a draft.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase, user } = await requireUser();
    const body = await req.json();
    const dt = docTypeById(body.docTypeId);
    if (!dt) throw new HttpError(400, "Unknown document type.");
    if (body.milestone === "M1") throw new HttpError(400, "M1 has no documents. Use M1 portal text for the baseline study.");
    if (!dt.milestones.includes(body.milestone)) throw new HttpError(400, `${dt.title} does not belong to ${body.milestone}.`);

    const project = await projectContext(supabase, id, user.id);
    if (!project.understanding) throw new HttpError(409, "Confirm the company understanding before generating documents.");
    const { data: proj } = await supabase.from("projects").select("default_length, default_presentation").eq("id", id).single();
    const presentation: Presentation = PRESENTATIONS.some((p) => p.id === body.presentation) ? body.presentation : (proj?.default_presentation ?? "auto");
    // The consultant's inputs for this parameter at this milestone (shared with the portal page).
    let consultantInputs: string | undefined;
    if (dt.parameter) {
      const pno = parameterById(dt.parameter)?.no;
      const { data: obs } = await supabase.from("portal_entries").select("fields").eq("project_id", id).eq("milestone", body.milestone).eq("ref", `obs-${pno}`).maybeSingle();
      const f = (obs?.fields ?? {}) as { observations?: string; opinion?: string };
      consultantInputs = [f.observations && `Observations: ${f.observations}`, f.opinion && `Consultant's opinion: ${f.opinion}`].filter(Boolean).join("\n") || undefined;
    }
    const length: DocLength = body.length ?? proj?.default_length ?? "standard";

    let referenceText: string | undefined;
    if (body.referenceDocumentId) {
      const { data: ref } = await supabase.from("documents").select("content").eq("id", body.referenceDocumentId).single();
      if (ref) referenceText = JSON.stringify(ref.content);
    }

    // 1. draft
    const subject = typeof body.subject === "string" && body.subject.trim() ? body.subject.trim().slice(0, 120) : undefined;
    if (dt.perItem && !subject) throw new HttpError(400, `Name the ${dt.perItem.kind} for ${dt.title}.`);
    const gen = await generateDocument({ project, docTypeId: dt.id, length, instructions: body.instructions, referenceText, subject,
      secondLanguage: body.secondLanguage === "mr" || body.secondLanguage === "hi" ? body.secondLanguage : undefined,
      presentation, consultantInputs, milestone: body.milestone });
    await logUsage(supabase, user.id, id, gen.usage);
    let content: DocumentContent = subject ? { ...gen.content, title: `${dt.title} – ${subject}` } : gen.content;

    // 2. uniqueness: look up sentence hashes among the consultant's OTHER companies
    const names = [project.msmeName];
    let prints = fingerprints(content, names);
    const hashes = [...prints.keys()];
    let repeated = 0;
    if (hashes.length) {
      const { data: hits } = await supabase.from("sentence_fingerprints")
        .select("hash").in("hash", hashes).neq("project_id", id);
      const flagged = [...new Set((hits ?? []).map((h) => String(h.hash)))].map((h) => prints.get(h)!).filter(Boolean);
      repeated = flagged.length;
      if (flagged.length) {
        const rw = await rewriteSentences({ msmeName: project.msmeName, sentences: flagged });
        await logUsage(supabase, user.id, id, rw.usage);
        content = replaceSentences(content, new Map(flagged.map((s, i) => [s, rw.rewrites[i]])));
        prints = fingerprints(content, names);
      }
    }

    // 3. save draft
    const { data: doc, error } = await supabase.from("documents").insert({
      project_id: id, doc_type: dt.id, milestone: body.milestone, parameter: dt.parameter,
      title: subject ? `${dt.title} – ${subject}` : content.title || dt.title, content, length, subject: subject ?? null,
    }).select("id, title").single();
    if (error) throw error;

    const rows = [...prints.keys()].map((hash) => ({ hash, project_id: id, document_id: doc.id }));
    if (rows.length) await supabase.from("sentence_fingerprints").insert(rows);

    return Response.json({ id: doc.id, title: doc.title, rewrittenForUniqueness: repeated });
  } catch (e) {
    return jsonError(e);
  }
}
