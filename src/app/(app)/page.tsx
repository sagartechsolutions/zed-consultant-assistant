import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { Icon } from "@/components/Icon";
import { ProjectSearch } from "@/components/ProjectSearch";
import { requireMe } from "@/lib/supabase/server";
import { docTypesFor } from "@/lib/zed/catalogue";
import type { Level } from "@/lib/zed/types";

export default async function Home() {
  const { supabase, me } = await requireMe();
  const isAdmin = me.role === "admin";
  const { data: projects } = await supabase
    .from("projects")
    .select("id, owner_id, msme_name, target_level, status, address, understanding_confirmed_at, updated_at, documents(status, milestone, doc_type)")
    .order("updated_at", { ascending: false });

  const list = (projects ?? []).map((p) => {
    const docs = ((p.documents ?? []) as { status: string; milestone: string; doc_type: string }[]).filter((d) => d.status !== "archived");
    const planned = new Set([...docTypesFor(p.target_level as Level, "M2"), ...docTypesFor(p.target_level as Level, "M3")].map((t) => t.id)).size;
    const finalTypes = new Set(docs.filter((d) => d.status === "final").map((d) => d.doc_type)).size;
    return {
      id: p.id, name: p.msme_name, level: p.target_level as string, place: (p.address ?? "").split(",").slice(-2).join(",").trim(),
      shared: !isAdmin && p.owner_id !== me.id, confirmed: !!p.understanding_confirmed_at,
      final: docs.filter((d) => d.status === "final").length, drafts: docs.filter((d) => d.status === "draft").length,
      pct: planned ? Math.min(100, Math.round((finalTypes / planned) * 100)) : 0, updated: p.updated_at as string,
    };
  });
  const totals = list.reduce((a, p) => ({ final: a.final + p.final, drafts: a.drafts + p.drafts }), { final: 0, drafts: 0 });
  const firstName = (me.full_name || "").split(" ")[0];

  return (
    <>
      <AppHeader actions={<div className="flex gap-2">{isAdmin && <Link href="/admin/import" className="btn-secondary px-3 py-2"><Icon name="download" className="h-4 w-4" /><span className="hidden sm:inline">Import from AE ZED</span></Link>}<Link href="/projects/new" className="btn-primary px-3 py-2"><Icon name="plus" className="h-4 w-4" /><span className="hidden sm:inline">New MSME</span></Link></div>} />
      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">{greeting()}{firstName ? `, ${firstName}` : ""}</p>
            <h1 className="text-2xl font-bold sm:text-3xl">{isAdmin ? "All MSMEs" : "Your MSMEs"}</h1>
          </div>
        </div>

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="MSMEs" value={list.length} icon="building" />
          <Stat label="Finalized documents" value={totals.final} icon="lock" tone="emerald" />
          <Stat label="Drafts to review" value={totals.drafts} icon="file" tone="amber" />
          <Stat label="Profiles to confirm" value={list.filter((p) => !p.confirmed).length} icon="clipboard" tone="slate" />
        </section>

        {!list.length ? (
          <div className="card grid place-items-center gap-3 p-12 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Icon name="building" className="h-7 w-7" /></span>
            <p className="text-lg font-semibold">No MSMEs yet</p>
            <p className="max-w-md text-slate-500">{isAdmin ? "Import companies from AE ZED or add one, then allot each to a consultant or SME." : "Add the first MSME to start its baseline report, or ask the admin to allot one to you."}</p>
            <Link href={isAdmin ? "/admin/import" : "/projects/new"} className="btn-primary mt-2"><Icon name="plus" className="h-4 w-4" />{isAdmin ? "Import MSMEs" : "Add MSME"}</Link>
          </div>
        ) : (
          <ProjectSearch projects={list} />
        )}
      </main>
    </>
  );
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Stat({ label, value, icon, tone = "brand" }: { label: string; value: number; icon: "building" | "lock" | "file" | "clipboard"; tone?: "brand" | "emerald" | "amber" | "slate" }) {
  const tones = { brand: "bg-brand-50 text-brand-600", emerald: "bg-emerald-50 text-emerald-600", amber: "bg-amber-50 text-amber-600", slate: "bg-slate-100 text-slate-600" };
  return (
    <div className="card flex items-center gap-3 p-4">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tones[tone]}`}><Icon name={icon} /></span>
      <div><p className="text-2xl font-bold leading-none">{value.toLocaleString("en-IN")}</p><p className="mt-1 text-xs font-medium text-slate-500">{label}</p></div>
    </div>
  );
}
