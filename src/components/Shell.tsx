"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, LogoMark, type IconName } from "./Icon";
import { SyncStatus } from "./SyncStatus";
import { supabaseBrowser } from "@/lib/supabase/browser";
import type { Me } from "@/lib/supabase/server";

type Nav = { href: string; label: string; icon: IconName; match?: (p: string) => boolean };

function navFor(me: Me): Nav[] {
  const items: Nav[] = [
    { href: "/", label: me.role === "admin" ? "All MSMEs" : "MSMEs", icon: "building", match: (p) => p === "/" || p.startsWith("/projects") },
    { href: "/documents", label: "Documents", icon: "file" },
    { href: "/formats", label: me.role === "admin" ? "Formats" : "My formats", icon: "layers" },
  ];
  if (me.role === "admin") items.push({ href: "/admin", label: "Admin", icon: "shield" });
  items.push({ href: "/account", label: "Account", icon: "user" });
  return items;
}

const ROLE_LABEL = { admin: "Admin", consultant: "Consultant", sme: "SME" } as const;

export async function signOut() {
  await supabaseBrowser().auth.signOut();
  localStorage.removeItem("sts-outbox-v1");
  if ("caches" in window) { for (const k of await caches.keys()) if (k.startsWith("sts-pages")) await caches.delete(k); }
  window.location.href = "/login";
}

/** Left sidebar on computers, bottom tab bar on phones. */
export function Sidebar({ me }: { me: Me }) {
  const path = usePathname();
  const items = navFor(me);
  const active = (n: Nav) => (n.match ? n.match(path) : path.startsWith(n.href));
  return (
    <>
      <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <Link href="/" className="flex items-center gap-3 px-5 py-5">
          <LogoMark />
          <span className="leading-tight">
            <span className="block text-[15px] font-bold text-ink">STS ZED Assistance</span>
            <span className="block text-xs text-slate-500">ZED handholding, made simple</span>
          </span>
        </Link>
        <nav className="flex-1 space-y-1 px-3">
          {items.map((n) => (
            <Link key={n.href} href={n.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active(n) ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}>
              <Icon name={n.icon} className="h-[18px] w-[18px]" />{n.label}
            </Link>
          ))}
        </nav>
        <div className="space-y-3 border-t border-slate-100 p-4">
          <SyncStatus />
          <div className="flex items-center gap-3">
            <Avatar name={me.full_name || me.email || "?"} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{me.full_name || me.email}</p>
              <p className="text-xs text-slate-500">{me.is_owner ? "Main admin" : ROLE_LABEL[me.role]}</p>
            </div>
            <button onClick={signOut} className="btn-ghost px-2" title="Sign out"><Icon name="logout" className="h-[18px] w-[18px]" /></button>
          </div>
        </div>
      </aside>

      <nav className="no-print safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
          {items.map((n) => (
            <Link key={n.href} href={n.href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${active(n) ? "text-brand-700" : "text-slate-500"}`}>
              <Icon name={n.icon} className="h-[22px] w-[22px]" />{n.label}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}

export function Avatar({ name, className = "h-9 w-9 text-sm" }: { name: string; className?: string }) {
  const initials = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join("");
  return <span className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent-100 to-accent-50 font-bold text-accent-600 ring-1 ring-accent-100 ${className}`}>{initials}</span>;
}

/** New logins must set their own password before anything else. */
export function PasswordGate({ need }: { need: boolean }) {
  const path = usePathname();
  const router = useRouter();
  useEffect(() => { if (need && path !== "/account") router.replace("/account?first=1"); }, [need, path, router]);
  return null;
}

/** Re-renders the page data when the tab comes back into view after a long time away. */
export function RefreshOnFocus() {
  const router = useRouter();
  const [hiddenAt, setHiddenAt] = useState(0);
  useEffect(() => {
    const on = () => {
      if (document.visibilityState === "hidden") setHiddenAt(Date.now());
      else if (hiddenAt && Date.now() - hiddenAt > 5 * 60_000) router.refresh();
    };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [hiddenAt, router]);
  return null;
}
