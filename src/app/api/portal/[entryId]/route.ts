import { requireUser, HttpError } from "@/lib/supabase/server";
import { jsonError } from "@/lib/data";

/** PATCH { fields } saves the consultant's edits; PATCH { copied: "fieldKey" } records a copy to the portal. */
export async function PATCH(req: Request, { params }: { params: Promise<{ entryId: string }> }) {
  try {
    const { entryId } = await params;
    const { supabase } = await requireUser();
    const body = await req.json() as { fields?: Record<string, string | number>; copied?: string };
    const { data: entry } = await supabase.from("portal_entries").select("fields, copied").eq("id", entryId).single();
    if (!entry) throw new HttpError(404, "Not found.");
    const update: Record<string, unknown> = {};
    if (body.fields) update.fields = { ...(entry.fields as object), ...body.fields };
    if (body.copied) update.copied = { ...(entry.copied as object), [body.copied]: new Date().toISOString() };
    const { error } = await supabase.from("portal_entries").update(update).eq("id", entryId);
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (e) {
    return jsonError(e);
  }
}
