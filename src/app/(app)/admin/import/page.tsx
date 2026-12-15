import { AdminImport } from "@/components/AdminImport";
import { AdminNav } from "@/components/AdminNav";
import { AppHeader } from "@/components/AppHeader";
import { requireAdmin } from "@/lib/admin";

export const metadata = { title: "Import from AE ZED · Admin · STS ZED Assistance" };

export default async function AdminImportPage() {
  const { supabase, me } = await requireAdmin();
  const [{ data: people }, { data: projects }] = await Promise.all([
    supabase.from("consultants").select("id, full_name, email, role").in("role", ["consultant", "sme"]).eq("is_active", true).order("full_name"),
    supabase.from("projects").select("msme_name, zed_id, udyam_number, ae:ae_zed_record->>id"),
  ]);
  const workers = (people ?? []).map((p) => ({ id: p.id, name: p.full_name || p.email || "No name", role: p.role as "consultant" | "sme" }));
  const existing = (projects ?? []).map((p) => ({
    name: p.msme_name, zed: p.zed_id, udyam: p.udyam_number, ae: (p as unknown as { ae: string | null }).ae,
  }));
  return (
    <>
      <AppHeader crumbs={[{ href: "/admin", label: "Admin" }, { label: "Import" }]} />
      <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 lg:px-8">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="text-2xl font-bold sm:text-3xl">Import from AE ZED</h1>
          <p className="mt-1 text-sm text-slate-500">Tick the companies to bring in, choose who will work on them, and import them in one go. Companies already added are marked.</p>
        </div>
        <AdminNav />
        <AdminImport workers={workers} existing={existing} myId={me.id} />
      </main>
    </>
  );
}
