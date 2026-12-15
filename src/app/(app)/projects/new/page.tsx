import { AppHeader } from "@/components/AppHeader";
import { NewProjectForm } from "@/components/NewProjectForm";

export default function NewProjectPage() {
  return (
    <>
      <AppHeader crumbs={[{ label: "New project" }]} />
      <NewProjectForm />
    </>
  );
}
