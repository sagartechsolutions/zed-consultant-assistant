import { requireUser } from "@/lib/supabase/server";
import { jsonError, logUsage } from "@/lib/data";
import { polishText } from "@/lib/ai/tasks";

/** POST { text, label, projectId? } - polish one portal field the consultant wrote. */
export async function POST(req: Request) {
  try {
    const { supabase, user } = await requireUser();
    const { text, label, projectId } = await req.json();
    if (!String(text ?? "").trim()) return Response.json({ text: "" });
    let msmeName: string | undefined;
    if (projectId) msmeName = (await supabase.from("projects").select("msme_name").eq("id", projectId).single()).data?.msme_name;
    const r = await polishText({ text: String(text).slice(0, 6000), label: String(label ?? "Remarks"), msmeName });
    await logUsage(supabase, user.id, projectId ?? null, r.usage);
    return Response.json({ text: r.text });
  } catch (e) {
    return jsonError(e);
  }
}
