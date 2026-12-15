import { AppHeader } from "@/components/AppHeader";
import { NewProjectForm } from "@/components/NewProjectForm";
import { requireMe } from "@/lib/supabase/server";

export default async function NewProjectPage() {
  const { supabase, me } = await requireMe();
  // The admin does not work on MSMEs directly, so the admin picks who will lead this one.
  const leads = me.role === "admin"
    ? ((await supabase.from("consultants").select("id, full_name, email, role").in("role", ["consultant", "sme"]).eq("is_active", true).order("full_name")).data ?? [])
      .map((p) => ({ id: p.id, name: p.full_name || p.email || "Unnamed", role: p.role as "consultant" | "sme" }))
    : null;
  return (
    <>
      <AppHeader crumbs={[{ label: "New MSME" }]} />
      <NewProjectForm leads={leads} />
    </>
  );
}
