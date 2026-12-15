import { requireUser } from "@/lib/supabase/server";
import { jsonError, logUsage, projectContext } from "@/lib/data";
import { askAssistant } from "@/lib/ai/tasks";

export const maxDuration = 60;

/** POST { question, history, projectId? } */
export async function POST(req: Request) {
  try {
    const { supabase, user } = await requireUser();
    const { question, history, projectId } = await req.json();
    const project = projectId ? await projectContext(supabase, projectId, user.id) : undefined;
    const r = await askAssistant({ question, history: Array.isArray(history) ? history : [], project });
    await logUsage(supabase, user.id, projectId ?? null, r.usage);
    return Response.json({ answer: r.answer });
  } catch (e) {
    return jsonError(e);
  }
}
