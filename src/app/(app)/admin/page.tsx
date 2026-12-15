import Link from "next/link";
import { AdminNav } from "@/components/AdminNav";
import { AppHeader } from "@/components/AppHeader";
import { Icon, type IconName } from "@/components/Icon";
import { costUsd, requireAdmin, usd } from "@/lib/admin";

export const metadata = { title: "Admin · STS ZED Assistance" };

const DAY = 86400_000;

export default async function AdminOverview() {
  const { supabase } = await requireAdmin();
  const { since, days } = last30Days();

  const [{ data: people }, { data: projects }, { data: usage }, { data: recent }] = await Promise.all([
    supabase.from("consultants").select("id, full_name, email, role, is_active"),
    supabase.from("projects").select("id, msme_name, owner_id, documents(status, format_template_id)"),
    supabase.from("ai_usage").select("consultant_id, project_id, model, input_tokens, output_tokens, cache_read_tokens, created_at")
      .gte("created_at", since).order("created_at", { ascending: false }).limit(20000),
    supabase.from("documents").select("id, project_id, title, status, milestone, updated_at, projects(msme_name)")
      .order("updated_at", { ascending: false }).limit(8),
  ]);

  const name = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email || "Unknown"]));
  const msme = new Map((projects ?? []).map((p) => [p.id, p.msme_name]));

  // Spend per day, per MSME and per person over the last 30 days.
  const dayIdx = new Map(days.map((d, i) => [d.key, i]));
  const byProject = new Map<string, number>();
  const byPerson = new Map<string, number>();
  let total = 0, calls = 0;
  for (const u of usage ?? []) {
    const c = costUsd(u.model, u.input_tokens, u.output_tokens, u.cache_read_tokens);
    total += c; calls++;
    const i = dayIdx.get(String(u.created_at).slice(0, 10));
    if (i !== undefined) days[i].cost += c;
    if (u.project_id) byProject.set(u.project_id, (byProject.get(u.project_id) ?? 0) + c);
    if (u.consultant_id) byPerson.set(u.consultant_id, (byPerson.get(u.consultant_id) ?? 0) + c);
  }
  const maxDay = Math.max(...days.map((d) => d.cost), 0.0001);
  const top = (m: Map<string, number>, label: Map<string, string>) =>
    [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, c]) => ({ id, label: label.get(id) ?? "Removed", cost: c }));

  const docs = (projects ?? []).flatMap((p) => (p.documents ?? []) as { status: string; format_template_id: string | null }[]);
  const reused = docs.filter((d) => d.format_template_id).length;
  const roles = { admin: 0, consultant: 0, sme: 0, off: 0 };
  for (const p of people ?? []) {
    if (!p.is_active) roles.off++;
    else roles[p.role as "admin" | "consultant" | "sme"]++;
  }

  return (
    <>
      <AppHeader crumbs={[{ label: "Admin" }]} actions={<Link href="/admin/users?new=1" className="btn-primary px-3 py-2"><Icon name="plus" className="h-4 w-4" /><span className="hidden sm:inline">New login</span></Link>} />
      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 lg:px-8">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="text-2xl font-bold sm:text-3xl">Everything at a glance</h1>
        </div>
        <AdminNav />

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile icon="users" label="Active logins" value={String(roles.admin + roles.consultant + roles.sme)}
            sub={`${roles.consultant} consultants · ${roles.sme} SME${roles.off ? ` · ${roles.off} off` : ""}`} href="/admin/users" />
          <Tile icon="building" label="MSMEs" value={String(projects?.length ?? 0)} sub="All consultants" href="/admin/msmes" />
          <Tile icon="lock" label="Final documents" value={String(docs.filter((d) => d.status === "final").length)}
            sub={`${docs.filter((d) => d.status === "draft").length} drafts`} href="/documents?status=final" />
          <Tile icon="sparkles" label="AI cost, 30 days" value={usd(total)}
            sub={`${calls.toLocaleString("en-IN")} calls${reused ? ` · ${reused} docs from saved formats` : ""}`} href="#cost" />
        </section>

        <section id="cost" className="card anim-rise scroll-mt-20 p-5" style={{ "--d": "200ms" } as React.CSSProperties}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold">AI cost per day</h2>
            <p className="text-xs text-slate-500">Last 30 days, approximate, in US$</p>
          </div>
          <div className="mt-4 flex h-36 items-end gap-[3px]" role="img" aria-label="AI cost per day for the last 30 days">
            {days.map((d, i) => (
              <div key={d.key} tabIndex={0} className="group relative flex h-full flex-1 items-end outline-none">
                <div className="anim-grow-y w-full rounded-t-[4px] bg-brand-500/85 transition group-hover:bg-brand-700 group-focus:bg-brand-700"
                  style={{ height: `${d.cost ? Math.max(3, (d.cost / maxDay) * 100) : 0}%`, "--d": `${250 + i * 18}ms` } as React.CSSProperties} />
                <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[11px] text-white group-hover:block group-focus:block">
                  <b>{usd(d.cost)}</b> · {d.label}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-slate-400"><span>{days[0].label}</span><span>Today</span></div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <RankCard title="Cost by MSME" rows={top(byProject, msme)} hrefFor={(id) => `/projects/${id}`} />
          <RankCard title="Cost by person" rows={top(byPerson, name)} hrefFor={(id) => `/admin/msmes?person=${id}`} />
        </div>

        <section className="card anim-rise" style={{ "--d": "320ms" } as React.CSSProperties}>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="font-semibold">Latest documents</h2>
            <Link href="/documents" className="text-sm font-medium text-brand-700 hover:underline">All documents</Link>
          </div>
          {!recent?.length ? <p className="p-5 text-sm text-slate-500">No documents yet.</p> : (
            <ul className="divide-y divide-slate-100">
              {recent.map((d) => {
                const pm = (Array.isArray(d.projects) ? d.projects[0] : d.projects) as { msme_name?: string } | null;
                return (
                  <li key={d.id}>
                    <Link href={`/projects/${d.project_id}/documents/${d.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                      <Icon name="file" className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{d.title}</span>
                        <span className="block truncate text-xs text-slate-500">{pm?.msme_name ?? ""} · {d.milestone}</span>
                      </span>
                      <span className={`chip ${d.status === "final" ? "bg-emerald-50 text-emerald-700" : d.status === "archived" ? "bg-slate-100 text-slate-500" : "bg-amber-50 text-amber-700"}`}>{d.status}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}

/** The last 30 days, oldest first, as empty cost buckets. */
function last30Days() {
  const now = Date.now();
  const days: { key: string; label: string; cost: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now - i * DAY);
    days.push({ key: d.toISOString().slice(0, 10), label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }), cost: 0 });
  }
  return { since: new Date(now - 30 * DAY).toISOString(), days };
}

function Tile({ icon, label, value, sub, href }: { icon: IconName; label: string; value: string; sub: string; href?: string }) {
  const body = (
    <>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon name={icon} /></span>
      <span className="min-w-0">
        <span className="block text-2xl font-bold leading-none">{value}</span>
        <span className="mt-1 block text-xs font-medium text-slate-500">{label}</span>
        <span className="mt-0.5 block truncate text-[11px] text-slate-400 group-hover:text-brand-600">{sub}</span>
      </span>
    </>
  );
  return href
    ? <Link href={href} className="card lift anim-rise group flex items-center gap-3 p-4">{body}</Link>
    : <div className="card anim-rise flex items-center gap-3 p-4">{body}</div>;
}

function RankCard({ title, rows, hrefFor }: { title: string; rows: { id: string; label: string; cost: number }[]; hrefFor?: (id: string) => string }) {
  const max = Math.max(...rows.map((r) => r.cost), 0.0001);
  return (
    <section className="card anim-rise p-5" style={{ "--d": "260ms" } as React.CSSProperties}>
      <h2 className="font-semibold">{title}</h2>
      <p className="text-xs text-slate-500">Last 30 days</p>
      {!rows.length ? <p className="mt-4 text-sm text-slate-500">No AI use yet.</p> : (
        <ul className="mt-4 space-y-3">
          {rows.map((r, i) => {
            const label = hrefFor ? <Link href={hrefFor(r.id)} className="truncate hover:underline">{r.label}</Link> : <span className="truncate">{r.label}</span>;
            return (
              <li key={r.id}>
                <div className="flex items-baseline justify-between gap-3 text-sm">{label}<span className="shrink-0 font-semibold tabular-nums">{usd(r.cost)}</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="anim-grow-x h-1.5 rounded-full bg-brand-500" style={{ width: `${(r.cost / max) * 100}%`, "--d": `${320 + i * 60}ms` } as React.CSSProperties} /></div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
