import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "./Icon";
import { SyncStatus } from "./SyncStatus";

/** Page top bar: breadcrumbs, page actions and (on phones) the logo and sync state. */
export function AppHeader({ crumbs = [], actions }: { crumbs?: { href?: string; label: string }[]; actions?: ReactNode }) {
  return (
    <header className="no-print sticky top-0 z-20 border-b border-slate-200/80 bg-canvas/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 lg:px-8">
        <Link href="/" className="lg:hidden" aria-label="Home"><LogoMark className="h-8 w-8" /></Link>
        <nav className="flex min-w-0 flex-1 items-center gap-1.5 text-sm text-slate-500">
          <Link href="/" className="hidden shrink-0 hover:text-slate-900 sm:inline">Home</Link>
          {crumbs.map((c, i) => (
            <span key={i} className="flex min-w-0 items-center gap-1.5">
              <span className={`text-slate-300 ${i === 0 ? "hidden sm:inline" : ""}`}>/</span>
              {c.href ? <Link href={c.href} className="truncate hover:text-slate-900">{c.label}</Link>
                : <span className="truncate font-semibold text-slate-900">{c.label}</span>}
            </span>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <div className="lg:hidden"><SyncStatus compact /></div>
          {actions}
        </div>
      </div>
    </header>
  );
}
