import { AppHeader } from "@/components/AppHeader";
import { DocumentsBrowser } from "@/components/DocumentsBrowser";
import { requireMe } from "@/lib/supabase/server";

export default async function DocumentsPage({ searchParams }: PageProps<"/documents">) {
  const sp = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const { supabase, me } = await requireMe();
  const { data } = await supabase
    .from("documents")
    .select("id, project_id, title, milestone, parameter, status, archive_label, version, updated_at, projects!inner(msme_name)")
    .order("updated_at", { ascending: false })
    .limit(3000);
  const docs = (data ?? []).map((d) => ({
    id: d.id, projectId: d.project_id, title: d.title, milestone: d.milestone, parameter: d.parameter, status: d.status,
    label: d.archive_label, version: d.version, updated: d.updated_at, msme: (d.projects as unknown as { msme_name: string }).msme_name,
  }));
  return (
    <>
      <AppHeader crumbs={[{ label: "Documents" }]} />
      <main className="mx-auto w-full max-w-7xl px-4 py-6 lg:px-8">
        <DocumentsBrowser
          docs={docs}
          isAdmin={me.role === "admin"}
          initial={{ status: str(sp.status), milestone: str(sp.milestone), parameter: str(sp.parameter), project: str(sp.project), q: str(sp.q) }}
        />
      </main>
    </>
  );
}
