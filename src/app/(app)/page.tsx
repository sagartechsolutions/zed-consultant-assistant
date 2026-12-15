import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Dashboard } from "@/components/Dashboard";
import { Icon } from "@/components/Icon";
import { requireMe } from "@/lib/supabase/server";
import { msmeProgress, parameterProgress, type ProjectInput } from "@/lib/zed/progress";

export default async function Home() {
  const { supabase, me } = await requireMe();
  const isAdmin = me.role === "admin";
  const [{ data: projects }, { data: recentDocs }, { data: people }] = await Promise.all([
    supabase.from("projects")
      .select("id, owner_id, msme_name, target_level, status, address, understanding_confirmed_at, updated_at, documents(status, milestone, doc_type, parameter), portal_entries(milestone, ref)")
      .order("updated_at", { ascending: false }),
    supabase.from("documents").select("id, project_id, title, milestone, status, updated_at, projects!inner(msme_name)")
      .in("status", ["draft", "final"]).order("updated_at", { ascending: false }).limit(8),
    isAdmin ? supabase.from("consultants").select("id, full_name, email, role, is_active").order("full_name") : Promise.resolve({ data: [] as { id: string; full_name: string | null; email: string; role: string; is_active: boolean }[] }),
  ]);

  const input = (projects ?? []) as unknown as ProjectInput[];
  const msmes = input.map(msmeProgress);
  const firstName = (me.full_name || "").split(" ")[0];

  return (
    <>
      <AppHeader actions={<div className="flex gap-2">{isAdmin && <Link href="/admin/import" className="btn-secondary px-3 py-2"><Icon name="download" className="h-4 w-4" /><span className="hidden sm:inline">Import from AE ZED</span></Link>}<Link href="/projects/new" className="btn-primary px-3 py-2"><Icon name="plus" className="h-4 w-4" /><span className="hidden sm:inline">New MSME</span></Link></div>} />
      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 lg:px-8">
        {!msmes.length ? (
          <div className="card anim-rise grid place-items-center gap-3 p-12 text-center">
            <span className="anim-float grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Icon name="building" className="h-7 w-7" /></span>
            <p className="text-lg font-semibold">No MSMEs yet</p>
            <p className="max-w-md text-slate-500">{isAdmin ? "Import companies from AE ZED or add one, then allot each to a consultant or SME." : "Add the first MSME to start its baseline report, or ask the admin to allot one to you."}</p>
            <Link href={isAdmin ? "/admin/import" : "/projects/new"} className="btn-primary mt-2"><Icon name="plus" className="h-4 w-4" />{isAdmin ? "Import MSMEs" : "Add MSME"}</Link>
          </div>
        ) : (
          <Dashboard
            msmes={msmes}
            params={parameterProgress(input)}
            recent={(recentDocs ?? []).map((d) => ({
              id: d.id, projectId: d.project_id, title: d.title, milestone: d.milestone, status: d.status, updated: d.updated_at,
              msme: (d.projects as unknown as { msme_name: string }).msme_name,
            }))}
            people={(people ?? []).filter((p) => p.is_active || p.role === "admin").map((p) => ({ id: p.id, name: p.full_name || p.email, role: p.role }))}
            myId={me.id} isAdmin={isAdmin} firstName={firstName} greeting={greeting()}
          />
        )}
      </main>
    </>
  );
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
