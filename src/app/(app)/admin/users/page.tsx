import { AdminNav } from "@/components/AdminNav";
import { AdminUsers, type UserRow } from "@/components/AdminUsers";
import { AppHeader } from "@/components/AppHeader";
import { requireAdmin } from "@/lib/admin";

export const metadata = { title: "Logins · Admin · STS ZED Assistance" };

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const { supabase, me } = await requireAdmin();
  const sp = await searchParams;
  const [{ data: people }, { data: projects }, { data: members }] = await Promise.all([
    supabase.from("consultants").select("id, full_name, email, login_id, phone, organisation, role, is_active, is_owner, created_at").order("created_at"),
    supabase.from("projects").select("id, msme_name, owner_id").order("msme_name"),
    supabase.from("project_members").select("project_id, consultant_id"),
  ]);
  const lead = new Map<string, number>();
  for (const p of projects ?? []) lead.set(p.owner_id, (lead.get(p.owner_id) ?? 0) + 1);
  const linked = new Map<string, number>();
  for (const m of members ?? []) linked.set(m.consultant_id, (linked.get(m.consultant_id) ?? 0) + 1);

  const rows: UserRow[] = (people ?? [])
    .map((p) => ({ ...p, full_name: p.full_name ?? "", email: p.email ?? "", lead: lead.get(p.id) ?? 0, linked: linked.get(p.id) ?? 0 }) as UserRow)
    .sort((a, b) => Number(b.is_owner) - Number(a.is_owner) || Number(b.is_active) - Number(a.is_active) || a.full_name.localeCompare(b.full_name));

  return (
    <>
      <AppHeader crumbs={[{ href: "/admin", label: "Admin" }, { label: "Logins" }]} />
      <main className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6 lg:px-8">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="text-2xl font-bold sm:text-3xl">Logins</h1>
          <p className="mt-1 text-sm text-slate-500">Create logins for consultants and SMEs, send their password, and switch off anyone who has left.</p>
        </div>
        <AdminNav />
        <AdminUsers rows={rows} projects={(projects ?? []).map((p) => ({ id: p.id, msme_name: p.msme_name }))}
          myId={me.id} iAmOwner={me.is_owner} openNew={sp.new === "1"} />
      </main>
    </>
  );
}
