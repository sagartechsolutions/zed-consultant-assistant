import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProjectContext } from "@/lib/ai/tasks";
import type { UsageRecord } from "@/lib/ai/client";
import { HttpError } from "@/lib/supabase/server";

export async function loadProject(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase.from("projects").select("*").eq("id", id).single();
  if (error || !data) throw new HttpError(404, "Project not found.");
  return data;
}

export async function projectContext(supabase: SupabaseClient, id: string, userId: string): Promise<ProjectContext> {
  const p = await loadProject(supabase, id);
  const { data: c } = await supabase.from("consultants").select("writing_profile").eq("id", userId).single();
  const styleNotes = (c?.writing_profile as { notes?: string } | null)?.notes;
  return {
    id: p.id,
    msmeName: p.msme_name,
    targetLevel: p.target_level,
    enterpriseSize: p.enterprise_size,
    address: p.address,
    profile: p.profile,
    understanding: p.understanding_confirmed_at ? p.understanding : null,
    writingTone: p.writing_tone,
    consultantStyle: styleNotes,
    nicDivision: p.nic_division,
  };
}

export async function logUsage(supabase: SupabaseClient, userId: string, projectId: string | null, u: UsageRecord) {
  await supabase.from("ai_usage").insert({ ...u, project_id: projectId, consultant_id: userId });
}

export function jsonError(e: unknown) {
  const status = e instanceof HttpError ? e.status : 500;
  const message = e instanceof Error ? e.message : "Something went wrong.";
  if (status === 500) console.error(e);
  return Response.json({ error: message }, { status });
}
