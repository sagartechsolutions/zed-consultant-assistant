import Link from "next/link";
import { SignOutButton } from "./SignOutButton";
import { AssistantChat } from "./AssistantChat";
import { supabaseServer } from "@/lib/supabase/server";

export async function AppHeader({ crumbs = [] }: { crumbs?: { href?: string; label: string }[] }) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = user
    ? await supabase.from("consultants").select("role, is_active").eq("id", user.id).maybeSingle()
    : { data: null };
  const isAdmin = me?.role === "admin" && me.is_active;
  return (
    <header className="no-print sticky top-0 z-20 border-b border-gray-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-brand-700">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-xs text-white">ZED</span>
          <span className="hidden sm:inline">Consultant Assistant</span>
        </Link>
        <nav className="flex min-w-0 items-center gap-1 text-sm text-gray-500">
          {crumbs.map((c, i) => (
            <span key={i} className="flex min-w-0 items-center gap-1">
              <span>/</span>
              {c.href ? <Link href={c.href} className="truncate hover:text-gray-900">{c.label}</Link> : <span className="truncate text-gray-900">{c.label}</span>}
            </span>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {isAdmin && <Link href="/admin" className="btn-secondary py-1.5">Admin</Link>}
          <SignOutButton />
        </div>
      </div>
      <AssistantChat />
    </header>
  );
}
