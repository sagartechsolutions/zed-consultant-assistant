import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ProjectWorkspace } from "@/components/ProjectWorkspace";
import { requireMe } from "@/lib/supabase/server";

export default async function ProjectPage({ params, searchParams }: PageProps<"/projects/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const tab = sp.tab;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  const { supabase, me } = await requireMe();
  const [{ data: project }, { data: documents }, { data: references }, { data: usage }, { data: templates }, { data: answers }, { data: members }, { data: details }, { count: employeeCount }] = await Promise.all([
    supabase.from("projects").select("*").eq("id", id).single(),
    supabase.from("documents").select("id, doc_type, milestone, parameter, title, status, archive_label, updated_at, version, subject").eq("project_id", id).order("created_at"),
    supabase.from("documents").select("id, doc_type, title, projects!inner(msme_name)").eq("status", "final").neq("project_id", id).limit(300),
    supabase.from("ai_usage").select("input_tokens, output_tokens").eq("project_id", id),
    supabase.from("format_templates").select("id, doc_type, name, style_id, shared, consultant_id, times_used").order("updated_at", { ascending: false }),
    supabase.from("param_answers").select("parameter_no, answers").eq("project_id", id),
    supabase.from("project_members").select("consultant_id, member_role").eq("project_id", id),
    supabase.from("company_details").select("section, data").eq("project_id", id),
    supabase.from("employees").select("id", { count: "exact", head: true }).eq("project_id", id).neq("name", ""),
  ]);
  if (!project) notFound();
  const ids = [project.owner_id, ...(members ?? []).map((m) => m.consultant_id)];
  const { data: people } = await supabase.from("consultants").select("id, full_name, email").in("id", ids);
  const name = (pid: string) => { const p = people?.find((x) => x.id === pid); return p?.full_name || p?.email || "—"; };

  return (
    <>
      <AppHeader crumbs={[{ label: project.msme_name }]} />
      <ProjectWorkspace
        initialTab={str(tab)}
        initialPrepare={str(sp.prepare)}
        initialMilestone={sp.m === "M2" || sp.m === "M3" ? sp.m : undefined}
        me={{ id: me.id, role: me.role }}
        project={project}
        documents={documents ?? []}
        references={(references ?? []).map((r) => ({ id: r.id, doc_type: r.doc_type, title: r.title, company: (r.projects as unknown as { msme_name: string }).msme_name }))}
        templates={templates ?? []}
        details={Object.fromEntries((details ?? []).map((d) => [d.section, d.data]))}
        employeeCount={employeeCount ?? 0}
        answers={Object.fromEntries((answers ?? []).map((a) => [a.parameter_no, a.answers as Record<string, string>]))}
        team={[{ id: project.owner_id, name: name(project.owner_id), role: "lead" as const }, ...(members ?? []).map((m) => ({ id: m.consultant_id, name: name(m.consultant_id), role: m.member_role as "consultant" | "sme" }))]}
        tokens={(usage ?? []).reduce((a, u) => a + u.input_tokens + u.output_tokens, 0)}
      />
    </>
  );
}
