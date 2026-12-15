import { requireUser, HttpError } from "@/lib/supabase/server";
import { jsonError } from "@/lib/data";
import { DocumentContentSchema } from "@/lib/zed/types";
import { nextRevision } from "@/lib/zed/control";

/**
 * PATCH { content? , title? }           edit a draft
 * PATCH { action: "finalize" }          lock it (cannot be deleted afterwards)
 * PATCH { action: "archive", label }    draft "delete" or finalized "deactivate": moved to Archive with a label
 * PATCH { action: "new-version" }       copy a finalized document into a new draft
 * There is deliberately no DELETE.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireUser();
    const body = await req.json();
    const { data: doc } = await supabase.from("documents").select("*").eq("id", id).single();
    if (!doc) throw new HttpError(404, "Document not found.");

    if (body.action === "finalize") {
      if (doc.status !== "draft") throw new HttpError(409, "Only drafts can be finalized.");
      const { error } = await supabase.from("documents").update({ status: "final" }).eq("id", id);
      if (error) throw error;
      return Response.json({ ok: true });
    }
    if (body.action === "archive") {
      if (doc.status === "archived") return Response.json({ ok: true });
      const label = doc.status === "final" ? "Deactivated" : "Deleted draft";
      const { error } = await supabase.from("documents").update({ status: "archived", archive_label: body.label || label }).eq("id", id);
      if (error) throw error;
      return Response.json({ ok: true });
    }
    if (body.action === "new-version") {
      const { data: project } = await supabase.from("projects").select("doc_dates").eq("id", doc.project_id).single();
      const { data: copy, error } = await supabase.from("documents").insert({
        project_id: doc.project_id, doc_type: doc.doc_type, milestone: doc.milestone, parameter: doc.parameter,
        title: doc.title, content: doc.content, style: doc.style, letterhead: doc.letterhead, length: doc.length,
        control: nextRevision(doc, project ?? {}),
      }).select("id").single();
      if (error) throw error;
      return Response.json({ id: copy.id });
    }

    if (doc.status !== "draft") throw new HttpError(409, "This document is locked.");
    const patch: Record<string, unknown> = {};
    if (body.content) patch.content = DocumentContentSchema.parse(body.content);
    if (typeof body.title === "string") patch.title = body.title;
    const { error } = await supabase.from("documents").update(patch).eq("id", id);
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (e) {
    return jsonError(e);
  }
}
