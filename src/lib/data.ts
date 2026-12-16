import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProjectContext } from "@/lib/ai/tasks";
import type { UsageRecord } from "@/lib/ai/client";
import { HttpError } from "@/lib/supabase/server";
import { DETAIL_SECTIONS, detailsText, sectionCount, type CompanyDetails } from "@/lib/zed/details";

export async function loadProject(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase.from("projects").select("*").eq("id", id).single();
  if (error || !data) throw new HttpError(404, "Project not found.");
  return data;
}

export async function projectContext(supabase: SupabaseClient, id: string, userId: string): Promise<ProjectContext> {
  const [p, { data: c }, { data: staff }, { data: det }] = await Promise.all([
    loadProject(supabase, id),
    supabase.from("consultants").select("writing_profile").eq("id", userId).single(),
    supabase.from("employees").select("name, designation, department, zed_role").eq("project_id", id).order("sort").limit(80),
    supabase.from("company_details").select("section, data").eq("project_id", id),
  ]);
  const details = Object.fromEntries((det ?? []).map((d) => [d.section, d.data])) as CompanyDetails;
  const styleNotes = (c?.writing_profile as { notes?: string } | null)?.notes;
  const people = (staff ?? []).map((e) => `${e.name} (${[e.designation, e.department, e.zed_role].filter(Boolean).join(", ")})`).join("; ");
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
    people: people || undefined,
    details: detailsText(details, staff?.length ?? 0) || undefined,
    detailsFilled: DETAIL_SECTIONS.filter((x) => x.kind !== "employees" && sectionCount(details, x) > 0).map((x) => x.key),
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
