import { AppHeader } from "@/components/AppHeader";
import { AccountForms } from "@/components/AccountForms";
import { requireMe } from "@/lib/supabase/server";

export const metadata = { title: "Account · STS ZED Assistance" };

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const { me } = await requireMe();
  const first = (await searchParams).first === "1" || me.must_change_password;
  return (
    <>
      <AppHeader crumbs={[{ label: "Account" }]} />
      <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 lg:px-8">
        <h1 className="text-2xl font-bold">Your account</h1>
        <AccountForms me={me} first={first} />
      </main>
    </>
  );
}
