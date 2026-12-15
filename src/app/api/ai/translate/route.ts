import { requireUser } from "@/lib/supabase/server";
import { jsonError, logUsage } from "@/lib/data";
import { toEnglish } from "@/lib/ai/tasks";

/** POST { text, projectId? } - Marathi/mixed dictation to English. Plain English is returned as-is (no tokens spent). */
export async function POST(req: Request) {
  try {
    const { supabase, user } = await requireUser();
    const { text, projectId } = await req.json();
    if (!text?.trim()) return Response.json({ text: "" });
    // Devanagari present? Only then is a translation needed.
    if (!/[ऀ-ॿ]/.test(text)) return Response.json({ text: text.trim() });
    const r = await toEnglish(text);
    await logUsage(supabase, user.id, projectId ?? null, r.usage);
    return Response.json({ text: r.text });
  } catch (e) {
    return jsonError(e);
  }
}
