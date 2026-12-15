import { AppHeader } from "@/components/AppHeader";
import { FormatsList, type FormatRow } from "@/components/FormatsList";
import { requireMe } from "@/lib/supabase/server";
import { docTypeById, refFor } from "@/lib/zed/catalogue";
import type { Skeleton } from "@/lib/zed/skeleton";
import { skeletonText } from "@/lib/zed/skeleton";
import { styleById } from "@/lib/zed/styles";
import { redirect } from "next/navigation";

export const metadata = { title: "My formats · STS ZED Assistance" };

export default async function FormatsPage() {
  const { supabase, me } = await requireMe();
  if (me.role === "msme") redirect("/");
  const { data } = await supabase.from("format_templates")
    .select("id, consultant_id, doc_type, name, style_id, presentation, length, letterhead, skeleton, shared, source_document_id, times_used, updated_at")
    .order("updated_at", { ascending: false });
  const list = data ?? [];
  const owners = [...new Set(list.map((f) => f.consultant_id))];
  const sources = list.map((f) => f.source_document_id).filter(Boolean) as string[];
  const [{ data: people }, { data: docs }] = await Promise.all([
    owners.length ? supabase.from("consultants").select("id, full_name, email").in("id", owners) : Promise.resolve({ data: [] as { id: string; full_name: string | null; email: string | null }[] }),
    sources.length ? supabase.from("documents").select("id, project_id, projects(msme_name)").in("id", sources) : Promise.resolve({ data: [] as { id: string; project_id: string; projects: unknown }[] }),
  ]);
  const ownerName = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email || ""]));
  const source = new Map((docs ?? []).map((d) => {
    const pm = (Array.isArray(d.projects) ? d.projects[0] : d.projects) as { msme_name?: string } | null;
    return [d.id, { href: `/projects/${d.project_id}/documents/${d.id}`, msme: pm?.msme_name ?? "" }];
  }));

  const rows: FormatRow[] = list.map((f) => {
    const dt = docTypeById(f.doc_type);
    const sk = f.skeleton as Skeleton;
    return {
      id: f.id, name: f.name, mine: f.consultant_id === me.id, owner: ownerName.get(f.consultant_id) ?? "",
      docTitle: dt?.title ?? f.doc_type, ref: dt ? refFor(dt, "silver") : "", parameter: dt?.parameter ?? null,
      style: styleById(f.style_id).name, presentation: f.presentation, length: f.length, letterhead: f.letterhead,
      fillIn: !!sk?.form, outline: sk?.parts ? skeletonText(sk) : "", shared: f.shared, used: f.times_used,
      updated: f.updated_at, source: f.source_document_id ? source.get(f.source_document_id) ?? null : null,
    };
  });

  return (
    <>
      <AppHeader crumbs={[{ label: "My formats" }]} />
      <main className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6 lg:px-8">
        <div>
          <p className="eyebrow">Reusable formats</p>
          <h1 className="text-2xl font-bold sm:text-3xl">My formats</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            When you approve a document, save its format. The next MSME gets the same layout and headings with its own data, using much less AI.
            Fill-in forms such as checksheets and logs are copied with no AI at all. Company data is never carried across.
          </p>
        </div>
        <FormatsList rows={rows} isAdmin={me.role === "admin"} />
      </main>
    </>
  );
}
