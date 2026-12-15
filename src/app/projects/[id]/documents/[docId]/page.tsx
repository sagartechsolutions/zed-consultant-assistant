import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { DocumentWorkspace } from "@/components/DocumentWorkspace";
import { supabaseServer } from "@/lib/supabase/server";
import { controlFor } from "@/lib/zed/control";
import { projectImageUrls } from "@/lib/export/images";

export default async function DocumentPage({ params }: PageProps<"/projects/[id]/documents/[docId]">) {
  const { id, docId } = await params;
  const supabase = await supabaseServer();
  const { data: doc } = await supabase.from("documents").select("*, projects(*)").eq("id", docId).eq("project_id", id).single();
  if (!doc) notFound();
  const project = doc.projects;
  const urls = await projectImageUrls(supabase, project);
  return (
    <>
      <AppHeader crumbs={[{ href: `/projects/${id}`, label: project.msme_name }, { label: `${doc.milestone} · ${doc.title}` }]} />
      <DocumentWorkspace
        doc={{ id: doc.id, title: doc.title, status: doc.status, archive_label: doc.archive_label, milestone: doc.milestone, version: doc.version, content: doc.content, style: doc.style, letterhead: doc.letterhead }}
        project={{ id: project.id, msme_name: project.msme_name, address: project.address, default_style: project.default_style, letterhead: project.letterhead, ...urls }}
        control={controlFor(doc, project)}
      />
    </>
  );
}
