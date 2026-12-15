import { AdminNav } from "@/components/AdminNav";
import { AppHeader } from "@/components/AppHeader";
import { Icon } from "@/components/Icon";
import { requireAdmin } from "@/lib/admin";

export const metadata = { title: "Backup and downloads · Admin · STS ZED Assistance" };

export default async function AdminBackupPage() {
  const { supabase } = await requireAdmin();
  const [{ count: msmes }, { count: finals }, { count: drafts }, { count: formats }] = await Promise.all([
    supabase.from("projects").select("id", { count: "exact", head: true }),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("status", "final"),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("status", "draft"),
    supabase.from("format_templates").select("id", { count: "exact", head: true }),
  ]);
  return (
    <>
      <AppHeader crumbs={[{ href: "/admin", label: "Admin" }, { label: "Backup" }]} />
      <main className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6 lg:px-8">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="text-2xl font-bold sm:text-3xl">Backup and downloads</h1>
          <p className="mt-1 text-sm text-slate-500">
            {msmes ?? 0} MSMEs · {finals ?? 0} final documents · {drafts ?? 0} drafts · {formats ?? 0} saved formats
          </p>
        </div>
        <AdminNav />

        <section className="grid gap-4 md:grid-cols-2">
          <div className="card flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name="file" className="h-5 w-5" /></span>
              <h2 className="text-lg font-semibold">All documents, folder-wise</h2>
            </div>
            <p className="text-sm text-slate-600">
              One ZIP with every MSME&apos;s Word documents in folders: MSME, then M1 / M2 / M3, then parameter.
              Each milestone also has its portal text as one Word file.
            </p>
            <div className="mt-auto flex flex-wrap gap-2">
              <a className="btn-primary" href="/api/admin/documents?final=1"><Icon name="download" className="h-4 w-4" />Final documents only</a>
              <a className="btn-secondary" href="/api/admin/documents"><Icon name="download" className="h-4 w-4" />Final and drafts</a>
            </div>
          </div>

          <div className="card flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700"><Icon name="archive" className="h-5 w-5" /></span>
              <h2 className="text-lg font-semibold">Full backup of all data</h2>
            </div>
            <p className="text-sm text-slate-600">
              Every table of the platform (MSMEs, documents with all versions, portal text, formats, questionnaires, employees,
              logins and AI usage) plus uploaded letterheads, logos and files. Passwords are never included.
            </p>
            <div className="mt-auto">
              <a className="btn-primary" href="/api/admin/backup"><Icon name="download" className="h-4 w-4" />Download full backup</a>
            </div>
          </div>
        </section>

        <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
          Large downloads start at once and keep filling while the files are prepared, which can take a few minutes for many MSMEs.
          Keep the backup file private: it holds all company data. A good habit is one full backup every week.
        </p>
      </main>
    </>
  );
}
