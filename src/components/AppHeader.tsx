import Link from "next/link";
import { SignOutButton } from "./SignOutButton";
import { AssistantChat } from "./AssistantChat";

export function AppHeader({ crumbs = [] }: { crumbs?: { href?: string; label: string }[] }) {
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
        <div className="ml-auto"><SignOutButton /></div>
      </div>
      <AssistantChat />
    </header>
  );
}
