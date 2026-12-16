import { requireUser, HttpError } from "@/lib/supabase/server";
import { jsonError, loadProject, logUsage } from "@/lib/data";
import { readDetailRows } from "@/lib/ai/tasks";
import { sectionByKey } from "@/lib/zed/details";

export const maxDuration = 120;

/**
 * POST { section, file: { name, mediaType, data(base64) } }
 *   Reads one company-details list (machines, instruments, …) from a photo or PDF and returns the rows.
 *   Nothing is saved here: the rows are added in the browser, where the consultant checks them.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase, user } = await requireUser();
    const body = await req.json();
    const s = sectionByKey(String(body.section ?? ""));
    if (!s || s.kind !== "list") throw new HttpError(400, "Unknown list.");
    if (!body.file?.data || !body.file?.mediaType) throw new HttpError(400, "Choose a photo or a PDF.");
    const project = await loadProject(supabase, id); // also checks this user may open the MSME

    const { rows, usage } = await readDetailRows({
      msmeName: project.msme_name, title: s.title, noun: s.noun,
      columns: s.columns.map(({ key, label, hint }) => ({ key, label, hint })),
      attachment: { mediaType: String(body.file.mediaType), data: String(body.file.data) },
    });
    await logUsage(supabase, user.id, id, usage);
    return Response.json({ rows });
  } catch (e) {
    return jsonError(e);
  }
}
