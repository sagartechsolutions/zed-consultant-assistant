import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { DocumentWorkspace } from "@/components/DocumentWorkspace";
import { requireMe } from "@/lib/supabase/server";
import { controlFor } from "@/lib/zed/control";
import { projectImageUrls } from "@/lib/export/images";

export default async function DocumentPage({ params }: PageProps<"/projects/[id]/documents/[docId]">) {
  const { id, docId } = await params;
  const { supabase, me } = await requireMe();
  const [{ data: doc }, { data: fmt }] = await Promise.all([
    supabase.from("documents").select("*, projects(*)").eq("id", docId).eq("project_id", id).single(),
    supabase.from("format_templates").select("name").eq("source_document_id", docId).eq("consultant_id", me.id).limit(1).maybeSingle(),
  ]);
  if (!doc) notFound();
  const project = doc.projects;
  const urls = await projectImageUrls(supabase, project);
  return (
    <>
      <AppHeader crumbs={[{ href: `/projects/${id}?tab=documents`, label: project.msme_name }, { label: `${doc.milestone} · ${doc.title}` }]} />
      <DocumentWorkspace
        doc={{ id: doc.id, title: doc.title, doc_type: doc.doc_type, length: doc.length, status: doc.status, archive_label: doc.archive_label, milestone: doc.milestone, version: doc.version, content: doc.content, style: doc.style, letterhead: doc.letterhead, control: doc.control }}
        project={{ id: project.id, msme_name: project.msme_name, address: project.address, default_style: project.default_style, default_presentation: project.default_presentation, letterhead: project.letterhead, ...urls }}
        control={controlFor(doc, project)}
        canFinalize
        userId={me.id}
        savedFormat={fmt?.name ?? null}
      />
    </>
  );
}
