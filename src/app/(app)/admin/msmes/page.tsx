import { AdminMsmes, type MsmeRow, type Person } from "@/components/AdminMsmes";
import { AdminNav } from "@/components/AdminNav";
import { AppHeader } from "@/components/AppHeader";
import { requireAdmin } from "@/lib/admin";

export const metadata = { title: "MSMEs · Admin · STS ZED Assistance" };

export default async function AdminMsmesPage({ searchParams }: PageProps<"/admin/msmes">) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const [{ data: people }, { data: projects }, { data: members }] = await Promise.all([
    supabase.from("consultants").select("id, full_name, email, role, is_active").order("full_name"),
    supabase.from("projects").select("id, msme_name, target_level, status, owner_id, address, updated_at, documents(status)").order("updated_at", { ascending: false }),
    supabase.from("project_members").select("project_id, consultant_id, member_role"),
  ]);

  const team = new Map<string, { id: string; role: "consultant" | "sme" }[]>();
  for (const m of members ?? []) {
    const list = team.get(m.project_id) ?? [];
    list.push({ id: m.consultant_id, role: m.member_role as "consultant" | "sme" });
    team.set(m.project_id, list);
  }
  const rows: MsmeRow[] = (projects ?? []).map((p) => {
    const docs = (p.documents ?? []) as { status: string }[];
    return {
      id: p.id, name: p.msme_name, level: p.target_level, status: p.status, lead: p.owner_id,
      place: (p.address ?? "").split(",").slice(-2).join(",").trim(), updated: p.updated_at,
      final: docs.filter((d) => d.status === "final").length, drafts: docs.filter((d) => d.status === "draft").length,
      team: team.get(p.id) ?? [],
    };
  });
  const persons: Person[] = (people ?? []).map((p) => ({ id: p.id, name: p.full_name || p.email || "No name", email: p.email ?? "", role: p.role, active: p.is_active }));
  const person = typeof sp.person === "string" ? sp.person : "";

  return (
    <>
      <AppHeader crumbs={[{ href: "/admin", label: "Admin" }, { label: "MSMEs" }]} />
      <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 lg:px-8">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="text-2xl font-bold sm:text-3xl">MSMEs and allotment</h1>
          <p className="mt-1 text-sm text-slate-500">Allot each MSME to a lead consultant or SME and add more people to its team. Tick several MSMEs to allot them at once.</p>
        </div>
        <AdminNav />
        <AdminMsmes rows={rows} people={persons} initialPerson={person} />
      </main>
    </>
  );
}
