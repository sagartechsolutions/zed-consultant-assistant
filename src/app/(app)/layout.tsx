import { requireMe } from "@/lib/supabase/server";
import { Sidebar, PasswordGate, RefreshOnFocus } from "@/components/Shell";
import { AssistantChat } from "@/components/AssistantChat";
import { LogoMark } from "@/components/Icon";
import { SignOutLink } from "@/components/SignOutLink";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { me } = await requireMe();
  if (!me.is_active) {
    return (
      <main className="grid min-h-dvh place-items-center p-4">
        <div className="card max-w-md space-y-3 p-8 text-center">
          <LogoMark className="mx-auto h-12 w-12" />
          <h1 className="text-xl font-bold">Your access is switched off</h1>
          <p className="text-slate-600">The admin has paused this login. Nothing has been deleted. Please contact your admin to switch it on again.</p>
          <SignOutLink />
        </div>
      </main>
    );
  }
  return (
    <div className="flex min-h-dvh">
      <Sidebar me={me} />
      <div className="flex min-w-0 flex-1 flex-col pb-36 lg:pb-20">{children}</div>
      <AssistantChat />
      <PasswordGate need={me.must_change_password} />
      <RefreshOnFocus />
    </div>
  );
}
