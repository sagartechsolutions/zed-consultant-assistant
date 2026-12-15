import { requireUser, HttpError } from "@/lib/supabase/server";
import { jsonError } from "@/lib/data";
import { addMilestone, milestoneHasFiles, safeName, zipResponse, zipStream } from "@/lib/export/zip";
import type { Milestone } from "@/lib/zed/types";

export const maxDuration = 300;

/**
 * GET ?milestone=M1[&final=1]
 * One ZIP for a milestone: every document as Word, in one folder per parameter,
 * plus the portal text (and KPI numbers) as one Word file for reference.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const url = new URL(req.url);
    const milestone = (url.searchParams.get("milestone") ?? "").toUpperCase() as Milestone;
    if (!["M1", "M2", "M3"].includes(milestone)) throw new HttpError(400, "Choose M1, M2 or M3.");
    const finalOnly = url.searchParams.get("final") === "1";

    const { supabase } = await requireUser();
    const { data: project } = await supabase.from("projects").select("*").eq("id", id).single();
    if (!project) throw new HttpError(404, "Project not found.");
    if (!(await milestoneHasFiles(supabase, id, milestone, finalOnly))) throw new HttpError(404, `Nothing to download for ${milestone} yet.`);

    const root = safeName(`${project.msme_name} - ${milestone}`);
    const stream = zipStream(async (add) => { await addMilestone(supabase, project, milestone, finalOnly, root, add); });
    return zipResponse(stream, `${root}${finalOnly ? " - final only" : ""}.zip`);
  } catch (e) {
    return jsonError(e);
  }
}
