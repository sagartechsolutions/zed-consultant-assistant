import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { PortalWorkspace, type PortalEntry } from "@/components/PortalWorkspace";
import { supabaseServer } from "@/lib/supabase/server";
import type { Milestone } from "@/lib/zed/types";

export default async function PortalPage({ params }: PageProps<"/projects/[id]/portal/[milestone]">) {
  const { id, milestone } = await params;
  const m = milestone.toUpperCase() as Milestone;
  if (!["M1", "M2", "M3"].includes(m)) notFound();
  const supabase = await supabaseServer();
  const { data: project } = await supabase.from("projects").select("id, msme_name, target_level, understanding_confirmed_at").eq("id", id).single();
  if (!project) notFound();
  const { data: entries } = await supabase.from("portal_entries").select("id, ref, parameter_no, fields, copied, updated_at")
    .eq("project_id", id).eq("milestone", m);
  const { data: kpis } = await supabase.from("portal_entries").select("milestone, fields")
    .eq("project_id", id).eq("ref", "basic-info");
  const kpiOf = (ms: string) => (kpis ?? []).find((k) => k.milestone === ms)?.fields as Record<string, string | number> | undefined;
  return (
    <>
      <AppHeader crumbs={[{ label: project.msme_name, href: `/projects/${id}` }, { label: `${m} portal text` }]} />
      <PortalWorkspace project={project} milestone={m} entries={(entries ?? []).filter((e) => e.ref !== "basic-info") as PortalEntry[]}
        kpi={kpiOf(m)} kpiBaseline={m === "M1" ? undefined : kpiOf("M1")} />
    </>
  );
}
