import { requireUser } from "@/lib/supabase/server";
import { jsonError } from "@/lib/data";
import { styleById } from "@/lib/zed/styles";

/**
 * POST { style, letterhead?, scope: "project" | "document", documentId? }
 * "project": becomes the MSME default and is applied to every draft (finalized documents stay as they are).
 * "document": only that document changes.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireUser();
    const body = await req.json();
    const style = styleById(body.style).id;
    const patch: Record<string, unknown> = { style };
    if (typeof body.letterhead === "boolean") patch.letterhead = body.letterhead;

    if (body.scope === "document") {
      const { error } = await supabase.from("documents").update(patch)
        .eq("id", body.documentId).eq("project_id", id).neq("status", "final");
      if (error) throw error;
      return Response.json({ ok: true });
    }
    const projPatch: Record<string, unknown> = { default_style: style };
    if (typeof body.letterhead === "boolean") projPatch.letterhead = body.letterhead;
    const { error: e1 } = await supabase.from("projects").update(projPatch).eq("id", id);
    if (e1) throw e1;
    // drafts follow the project default again
    const { error: e2 } = await supabase.from("documents").update({ style: null, letterhead: null })
      .eq("project_id", id).eq("status", "draft");
    if (e2) throw e2;
    return Response.json({ ok: true });
  } catch (e) {
    return jsonError(e);
  }
}
