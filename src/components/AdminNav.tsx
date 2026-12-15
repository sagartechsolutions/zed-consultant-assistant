"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/admin", label: "Overview", icon: "chart" },
  { href: "/admin/users", label: "Logins", icon: "users" },
  { href: "/admin/msmes", label: "MSMEs and allotment", icon: "building" },
  { href: "/admin/import", label: "Import from AE ZED", icon: "cloud" },
  { href: "/admin/backup", label: "Backup and downloads", icon: "archive" },
];

/** Tabs across the admin pages. */
export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="no-print -mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
      {TABS.map((t) => {
        const on = t.href === "/admin" ? path === "/admin" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href}
            className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${on ? "bg-ink text-white shadow-sm" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900"}`}>
            <Icon name={t.icon} className="h-4 w-4" />{t.label}
          </Link>
        );
      })}
    </nav>
  );
}
