import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ProjectWorkspace } from "@/components/ProjectWorkspace";
import { supabaseServer } from "@/lib/supabase/server";

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const { id } = await params;
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: project } = await supabase.from("projects").select("*").eq("id", id).single();
  if (!project) notFound();
  const { data: documents } = await supabase
    .from("documents")
    .select("id, doc_type, milestone, parameter, title, status, archive_label, updated_at, version")
    .eq("project_id", id)
    .order("created_at");
  // finalized documents of the consultant's other companies, offered as references
  const { data: references } = await supabase
    .from("documents")
    .select("id, doc_type, title, projects!inner(msme_name)")
    .eq("status", "final")
    .neq("project_id", id)
    .limit(500);
  const { data: usage } = await supabase.from("ai_usage").select("input_tokens, output_tokens, cache_read_tokens").eq("project_id", id);

  return (
    <>
      <AppHeader crumbs={[{ label: project.msme_name }]} />
      <ProjectWorkspace
        project={project}
        documents={documents ?? []}
        references={(references ?? []).map((r) => ({ id: r.id, doc_type: r.doc_type, title: r.title, company: (r.projects as unknown as { msme_name: string }).msme_name }))}
        userId={user?.id ?? ""}
        tokens={(usage ?? []).reduce((a, u) => a + u.input_tokens + u.output_tokens + u.cache_read_tokens, 0)}
      />
    </>
  );
}
