import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user ? await supabase.from("consultants").select("is_active").eq("id", user.id).maybeSingle() : { data: null };
  const { data: projects } = await supabase
    .from("projects")
    .select("id, owner_id, msme_name, target_level, status, understanding_confirmed_at, updated_at, documents(status)")
    .order("updated_at", { ascending: false });

  return (
    <>
      <AppHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">MSME projects</h1>
            <p className="text-sm text-gray-500">One project per MSME. Documents are kept milestone-wise inside each project.</p>
          </div>
          <Link href="/projects/new" className="btn-primary">+ New MSME project</Link>
        </div>

        {me && !me.is_active ? (
          <div className="card p-10 text-center">
            <p className="text-lg font-semibold">Your access is switched off</p>
            <p className="mt-1 text-gray-500">An admin of your consultancy has paused this account. Ask them to switch it on again. Nothing has been deleted.</p>
          </div>
        ) : !projects?.length ? (
          <div className="card p-10 text-center">
            <p className="text-lg font-semibold">No projects yet</p>
            <p className="mt-1 text-gray-500">Create the first MSME project to start preparing documents.</p>
            <Link href="/projects/new" className="btn-primary mt-5">Create project</Link>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => {
              const docs = (p.documents ?? []) as { status: string }[];
              const final = docs.filter((d) => d.status === "final").length;
              const drafts = docs.filter((d) => d.status === "draft").length;
              return (
                <Link key={p.id} href={`/projects/${p.id}`} className="card block p-4 transition hover:ring-brand-500">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold leading-snug">{p.msme_name}</h2>
                    <span className="flex gap-1">
                      {p.owner_id !== user?.id && <span className="chip bg-amber-50 text-amber-800">Shared</span>}
                      <span className="chip bg-brand-50 text-brand-700 capitalize">{p.target_level}</span>
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-gray-500">
                    {final} finalized · {drafts} drafts
                    {!p.understanding_confirmed_at && <span className="ml-2 text-amber-700">· profile not confirmed</span>}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
