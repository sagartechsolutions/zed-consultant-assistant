import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { AdminConsultants, type AdminConsultant } from "@/components/AdminConsultants";
import { supabaseServer } from "@/lib/supabase/server";

function thirtyDaysAgo() {
  return new Date(Date.now() - 30 * 86400_000).toISOString();
}

export const metadata = { title: "Admin · ZED Consultant Assistant" };

export default async function AdminPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: me } = await supabase.from("consultants").select("role, is_active").eq("id", user.id).single();
  if (me?.role !== "admin" || !me.is_active) redirect("/");

  const since = thirtyDaysAgo();
  const [{ data: consultants }, { data: projects }, { data: usage }] = await Promise.all([
    supabase.from("consultants").select("id, full_name, email, organisation, role, is_active, created_at").order("created_at"),
    supabase.from("projects").select("id, owner_id, msme_name, target_level, updated_at, documents(status)").order("updated_at", { ascending: false }),
    supabase.from("ai_usage").select("consultant_id, project_id, model, input_tokens, output_tokens, cache_read_tokens, created_at").gte("created_at", since).limit(20000),
  ]);

  const tokens = new Map<string, number>();
  const projTokens = new Map<string, number>();
  let totalIn = 0, totalOut = 0, totalCache = 0, calls = 0;
  for (const u of usage ?? []) {
    const t = u.input_tokens + u.output_tokens;
    calls++; totalIn += u.input_tokens; totalOut += u.output_tokens; totalCache += u.cache_read_tokens;
    if (u.consultant_id) tokens.set(u.consultant_id, (tokens.get(u.consultant_id) ?? 0) + t);
    if (u.project_id) projTokens.set(u.project_id, (projTokens.get(u.project_id) ?? 0) + t);
  }
  const owned = new Map<string, number>();
  for (const p of projects ?? []) owned.set(p.owner_id, (owned.get(p.owner_id) ?? 0) + 1);
  const names = new Map((consultants ?? []).map((c) => [c.id, c.full_name || c.email || "—"]));

  const rows: AdminConsultant[] = (consultants ?? []).map((c) => ({
    ...c, projects: owned.get(c.id) ?? 0, tokens: tokens.get(c.id) ?? 0,
  }));
  const fmt = (n: number) => n.toLocaleString("en-IN");

  return (
    <>
      <AppHeader crumbs={[{ label: "Admin" }]} />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6">
        <div>
          <h1 className="text-2xl font-bold">Admin</h1>
          <p className="text-sm text-gray-500">Manage consultant accounts and see every MSME project and AI usage.</p>
        </div>

        <section className="grid gap-3 sm:grid-cols-4">
          {[
            ["Consultants", fmt(rows.filter((r) => r.is_active).length) + " active"],
            ["MSME projects", fmt(projects?.length ?? 0)],
            ["AI calls (30 days)", fmt(calls)],
            ["Tokens (30 days)", `${fmt(totalIn)} in · ${fmt(totalOut)} out`],
          ].map(([k, v]) => (
            <div key={k} className="card p-4">
              <p className="text-xs uppercase tracking-wide text-gray-500">{k}</p>
              <p className="mt-1 text-lg font-semibold">{v}</p>
            </div>
          ))}
        </section>
        {totalCache > 0 && <p className="-mt-3 text-xs text-gray-500">{fmt(totalCache)} input tokens were served from cache (cheaper).</p>}

        <section>
          <h2 className="mb-2 text-lg font-semibold">Consultants</h2>
          <p className="mb-3 text-sm text-gray-500">New consultants sign up on the login page. Here you make someone an admin, or switch off access for someone who has left. A switched-off account keeps its projects; an admin can open them.</p>
          <AdminConsultants rows={rows} myId={user.id} />
        </section>

        <section>
          <h2 className="mb-2 text-lg font-semibold">All MSME projects</h2>
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr><th className="p-3">MSME</th><th className="p-3">Lead consultant</th><th className="p-3">Level</th><th className="p-3">Documents</th><th className="p-3">Tokens (30 d)</th><th className="p-3">Updated</th></tr>
              </thead>
              <tbody>
                {(projects ?? []).map((p) => {
                  const docs = (p.documents ?? []) as { status: string }[];
                  return (
                    <tr key={p.id} className="border-t border-gray-100">
                      <td className="p-3"><Link className="font-medium text-brand-700 hover:underline" href={`/projects/${p.id}`}>{p.msme_name}</Link></td>
                      <td className="p-3">{names.get(p.owner_id) ?? "—"}</td>
                      <td className="p-3 capitalize">{p.target_level}</td>
                      <td className="p-3">{docs.filter((d) => d.status === "final").length} final · {docs.filter((d) => d.status === "draft").length} draft</td>
                      <td className="p-3">{fmt(projTokens.get(p.id) ?? 0)}</td>
                      <td className="p-3 whitespace-nowrap">{new Date(p.updated_at).toLocaleDateString("en-IN")}</td>
                    </tr>
                  );
                })}
                {!projects?.length && <tr><td className="p-3 text-gray-500" colSpan={6}>No projects yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
