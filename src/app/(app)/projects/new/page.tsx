import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { NewProjectForm } from "@/components/NewProjectForm";
import { requireMe } from "@/lib/supabase/server";

export default async function NewProjectPage() {
  const { me } = await requireMe();
  if (me.role === "msme") redirect("/");
  return (
    <>
      <AppHeader crumbs={[{ label: "New MSME" }]} />
      <NewProjectForm />
    </>
  );
}
