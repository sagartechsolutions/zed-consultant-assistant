import { requireUser } from "@/lib/supabase/server";
import { jsonError, loadProject, logUsage } from "@/lib/data";
import { understandCompany } from "@/lib/ai/tasks";

export const maxDuration = 120;

/**
 * POST { notes?: string, source?: "typed" | "voice", file?: { name, mediaType, data(base64) } }
 *   Adds the note to the project's sources, rebuilds the profile and the AI's understanding.
 * POST { confirm: true, understanding?: string }
 *   Consultant confirms (optionally after editing) the understanding.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase, user } = await requireUser();
    const body = await req.json();
    const project = await loadProject(supabase, id);

    if (body.confirm) {
      const { error } = await supabase.from("projects").update({
        understanding: typeof body.understanding === "string" ? body.understanding : project.understanding,
        understanding_confirmed_at: new Date().toISOString(),
      }).eq("id", id);
      if (error) throw error;
      return Response.json({ ok: true });
    }

    const sources: { text: string; source: string; at: string }[] = project.profile_sources ?? [];
    if (typeof body.notes === "string" && body.notes.trim()) {
      sources.push({ text: body.notes.trim(), source: body.source ?? "typed", at: new Date().toISOString() });
    }
    const attachment = body.file?.data && body.file?.mediaType ? { mediaType: String(body.file.mediaType), data: String(body.file.data) } : undefined;
    if (attachment) sources.push({ text: `[Uploaded file: ${body.file.name ?? "company profile"}]`, source: "upload", at: new Date().toISOString() });
    if (!sources.length) return Response.json({ error: "Add some details about the company first." }, { status: 400 });

    const { result, usage } = await understandCompany({
      msmeName: project.msme_name,
      targetLevel: project.target_level,
      existingProfile: project.profile,
      // only the newest notes are sent; older ones are already merged into the profile
      sources: sources.slice(-3).map((s) => s.text),
      attachment,
    });
    await logUsage(supabase, user.id, id, usage);

    const { error } = await supabase.from("projects").update({
      profile: result.profile,
      profile_sources: sources,
      understanding: result.understanding,
      understanding_confirmed_at: null,
    }).eq("id", id);
    if (error) throw error;
    return Response.json(result);
  } catch (e) {
    return jsonError(e);
  }
}
