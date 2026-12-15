import { requireUser, HttpError } from "@/lib/supabase/server";
import { jsonError, logUsage, projectContext } from "@/lib/data";
import { reviseDocument } from "@/lib/ai/tasks";

export const maxDuration = 300;

/** POST { instruction } - AI edits a draft as the consultant asks. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase, user } = await requireUser();
    const { instruction } = await req.json();
    if (!instruction?.trim()) throw new HttpError(400, "Say what to change.");
    const { data: doc } = await supabase.from("documents").select("*").eq("id", id).single();
    if (!doc) throw new HttpError(404, "Document not found.");
    if (doc.status !== "draft") throw new HttpError(409, "Only drafts can be changed. Create a new version of a finalized document.");
    const project = await projectContext(supabase, doc.project_id, user.id);
    const { content, usage } = await reviseDocument({ project, content: doc.content, instruction });
    await logUsage(supabase, user.id, doc.project_id, usage);
    const { error } = await supabase.from("documents").update({ content }).eq("id", id);
    if (error) throw error;
    return Response.json({ content });
  } catch (e) {
    return jsonError(e);
  }
}
