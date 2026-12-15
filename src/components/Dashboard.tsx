"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { MsmeProgress, ParamProgress, Stage } from "@/lib/zed/progress";
import { STAGES } from "@/lib/zed/progress";
import { CountUp } from "./dash/CountUp";
import { Ring } from "./dash/Ring";
import { useTip } from "./dash/Tip";
import { Icon, type IconName } from "./Icon";

// Chart colours (validated: final vs draft pass colour-blind checks; draft amber always has a text label beside it).
const FINAL = "#2549e8";
const DRAFT = "#f59e0b";
const TRACK = "#e8edf5";
// Ordered blue steps for the stages, light (earliest) to dark (completed).
const STAGE_COLOR: Record<Stage, string> = { profile: "#93b4fd", m1: "#608bfa", m2: "#3b66f5", m3: "#1d38cf", done: "#1e2f84" };

export interface RecentDoc { id: string; projectId: string; title: string; msme: string; milestone: string; status: string; updated: string }
export interface Person { id: string; name: string; role: string }

type Filter = "all" | Stage | "shared";
type Sort = "recent" | "low" | "high" | "name";

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const ago = (iso: string) => {
  const d = (Date.now() - new Date(iso).getTime()) / 86400000;
  return d < 1 ? "today" : d < 2 ? "yesterday" : d < 30 ? `${Math.floor(d)} days ago` : new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

export function Dashboard({ msmes, params, recent, people, myId, isAdmin, firstName, greeting }: {
  msmes: MsmeProgress[]; params: ParamProgress[]; recent: RecentDoc[]; people: Person[];
  myId: string; isAdmin: boolean; firstName: string; greeting: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [level, setLevel] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const [q, setQ] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const personById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const totals = useMemo(() => {
    const planned = msmes.reduce((a, m) => a + m.m2.planned + m.m3.planned, 0);
    const final = msmes.reduce((a, m) => a + m.m2.final + m.m3.final, 0);
    return {
      planned, finalPlanned: final,
      final: msmes.reduce((a, m) => a + m.final, 0),
      drafts: msmes.reduce((a, m) => a + m.drafts, 0),
      toConfirm: msmes.filter((m) => !m.confirmed).length,
      m1Done: msmes.reduce((a, m) => a + m.m1.done, 0),
      m1Total: msmes.reduce((a, m) => a + m.m1.total, 0),
      unallotted: msmes.filter((m) => personById.get(m.ownerId)?.role === "admin" || !personById.has(m.ownerId)).length,
    };
  }, [msmes, personById]);
  const byStage = useMemo(() => Object.fromEntries(STAGES.map((s) => [s.id, msmes.filter((m) => m.stage === s.id).length])) as Record<Stage, number>, [msmes]);

  const show = (f: Filter) => {
    setFilter(f);
    requestAnimationFrame(() => grid.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = msmes.filter((m) =>
      (filter === "all" || (filter === "shared" ? !isAdmin && m.ownerId !== myId : m.stage === filter))
      && (!level || m.level === level)
      && (!t || `${m.name} ${m.place} ${personById.get(m.ownerId)?.name ?? ""}`.toLowerCase().includes(t)));
    const s = [...list];
    if (sort === "low") s.sort((a, b) => a.pct - b.pct);
    if (sort === "high") s.sort((a, b) => b.pct - a.pct);
    if (sort === "name") s.sort((a, b) => a.name.localeCompare(b.name));
    return s;
  }, [msmes, filter, level, sort, q, isAdmin, myId, personById]);

  const overall = pct(totals.finalPlanned, totals.planned);
  const tiles: { label: string; value: number; sub: string; icon: IconName; tone: string; href?: string; pick?: Filter }[] = [
    { label: "MSMEs", value: msmes.length, sub: `${byStage.done} completed`, icon: "building", tone: "bg-brand-50 text-brand-600", pick: "all" },
    { label: "Final documents", value: totals.final, sub: "Open the list", icon: "lock", tone: "bg-emerald-50 text-emerald-600", href: "/documents?status=final" },
    { label: "Drafts to review", value: totals.drafts, sub: "Open the list", icon: "file", tone: "bg-amber-50 text-amber-600", href: "/documents?status=draft" },
    isAdmin
      ? { label: "Not allotted", value: totals.unallotted, sub: "Allot to a consultant or SME", icon: "users", tone: "bg-violet-50 text-violet-600", href: "/admin/msmes?person=none" }
      : { label: "Profiles to confirm", value: totals.toConfirm, sub: "Show these MSMEs", icon: "clipboard", tone: "bg-rose-50 text-rose-600", pick: "profile" },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="anim-rise relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 p-5 text-white shadow-lg sm:p-7">
        <div className="anim-float pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/5" />
        <div className="anim-float pointer-events-none absolute -bottom-24 right-40 h-56 w-56 rounded-full bg-accent-500/10" style={{ animationDelay: "-3s" }} />
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-brand-100">{greeting}{firstName ? `, ${firstName}` : ""}</p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{isAdmin ? "All MSMEs at a glance" : "Your ZED work at a glance"}</h1>
            <p className="mt-2 max-w-xl text-sm text-brand-100/90">
              {msmes.length
                ? <>M1 portal text: <b className="text-white"><CountUp value={totals.m1Done} /></b> of {totals.m1Total.toLocaleString("en-IN")} requirements written. M2 and M3: <b className="text-white"><CountUp value={totals.finalPlanned} /></b> of {totals.planned.toLocaleString("en-IN")} planned documents final.</>
                : "Add or import MSMEs to see their progress here."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/documents" className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold ring-1 ring-white/20 transition hover:bg-white/20"><Icon name="file" className="h-4 w-4" />All documents</Link>
              {isAdmin && <Link href="/admin" className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold ring-1 ring-white/20 transition hover:bg-white/20"><Icon name="chart" className="h-4 w-4" />Admin overview</Link>}
            </div>
          </div>
          <button type="button" onClick={() => { setSort("low"); show("all"); }} className="group flex items-center gap-4 rounded-2xl bg-white/5 p-3 pr-5 ring-1 ring-white/15 transition hover:bg-white/10" title="Show MSMEs with the least progress first">
            <Ring pct={overall} size={92} stroke={9} track="rgba(255,255,255,.15)" color="#fbbf24" label={`${overall}% of planned documents final`}>
              <span className="text-xl font-bold"><CountUp value={overall} suffix="%" /></span>
            </Ring>
            <span className="text-left">
              <span className="block text-sm font-semibold">Overall progress</span>
              <span className="block text-xs text-brand-100/80">Planned M2 and M3 documents final</span>
              <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-accent-100 group-hover:underline">Least progress first <Icon name="chevron" className="h-3 w-3" /></span>
            </span>
          </button>
        </div>
      </section>

      {/* Tiles */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t, i) => {
          const body = (
            <>
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${t.tone}`}><Icon name={t.icon} /></span>
              <span className="min-w-0 text-left">
                <span className="block text-2xl font-bold leading-none"><CountUp value={t.value} /></span>
                <span className="mt-1 block text-xs font-semibold text-slate-600">{t.label}</span>
                <span className="mt-0.5 block truncate text-[11px] text-slate-400 group-hover:text-brand-600">{t.sub} →</span>
              </span>
            </>
          );
          const cls = "card lift anim-rise group flex items-center gap-3 p-4 text-left";
          return t.href
            ? <Link key={t.label} href={t.href} className={cls} style={{ "--d": `${80 + i * 60}ms` } as React.CSSProperties}>{body}</Link>
            : <button key={t.label} type="button" onClick={() => show(t.pick ?? "all")} className={cls} style={{ "--d": `${80 + i * 60}ms` } as React.CSSProperties}>{body}</button>;
        })}
      </section>

      {msmes.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-3">
            <StageCard byStage={byStage} total={msmes.length} active={filter} onPick={show} />
            <ParamChart params={params} />
          </div>
          <div className="space-y-6 lg:col-span-2">
            <RecentCard recent={recent} />
            {isAdmin && <PeopleCard msmes={msmes} people={people} />}
          </div>
        </div>
      )}

      {/* MSME grid */}
      <section ref={grid} className="scroll-mt-20 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">{isAdmin ? "All MSMEs" : "Your MSMEs"}</h2>
            <p className="text-sm text-slate-500">{shown.length} of {msmes.length} shown. Click any number to open it.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select className="input w-auto py-2 text-sm" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Level">
              <option value="">Silver and Gold</option><option value="silver">Silver</option><option value="gold">Gold</option>
            </select>
            <select className="input w-auto py-2 text-sm" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
              <option value="recent">Recently worked on</option><option value="low">Least progress first</option>
              <option value="high">Most progress first</option><option value="name">Name A to Z</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="scrollbar-none -mx-1 flex flex-1 gap-1.5 overflow-x-auto px-1">
            {([["all", "All", msmes.length], ...STAGES.map((s) => [s.id, s.label === "Profile" ? "Profile to confirm" : s.label === "Completed" ? "Completed" : `In ${s.label}`, byStage[s.id]] as const),
              ...(!isAdmin && msmes.some((m) => m.ownerId !== myId) ? [["shared", "Shared with you", msmes.filter((m) => m.ownerId !== myId).length] as const] : [])] as [Filter, string, number][]).map(([k, label, n]) => (
              <button key={k} type="button" onClick={() => setFilter(k)}
                className={`chip shrink-0 px-3 py-1.5 transition ${filter === k ? "bg-ink text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300"}`}>
                {k !== "all" && k !== "shared" && <span className="h-2 w-2 rounded-full" style={{ background: STAGE_COLOR[k as Stage] }} />}
                {label} <span className="opacity-60">{n}</span>
              </button>
            ))}
          </div>
          {msmes.length > 3 && (
            <label className="relative block w-full sm:w-64">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className="input py-2 pl-9 text-sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder={isAdmin ? "Search MSME, place or person" : "Search MSMEs"} />
            </label>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((m, i) => <MsmeCard key={m.id} m={m} i={i} lead={isAdmin ? personById.get(m.ownerId) : undefined} shared={!isAdmin && m.ownerId !== myId} isAdmin={isAdmin} />)}
          {!shown.length && <p className="text-sm text-slate-500">No MSME matches these filters.</p>}
        </div>
      </section>
    </div>
  );
}

function StageCard({ byStage, total, active, onPick }: { byStage: Record<Stage, number>; total: number; active: Filter; onPick: (f: Filter) => void }) {
  const { box, bind, node } = useTip();
  return (
    <section className="card anim-rise relative p-5" style={{ "--d": "200ms" } as React.CSSProperties} ref={box}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Where the MSMEs are</h2>
        <p className="text-xs text-slate-500">Click a stage to see its MSMEs</p>
      </div>
      <div className="mt-4 flex h-11 gap-[2px] overflow-hidden rounded-xl" role="list">
        {STAGES.filter((s) => byStage[s.id] > 0).map((s, i) => (
          <button key={s.id} type="button" role="listitem" onClick={() => onPick(s.id)} {...bind({ value: `${byStage[s.id]} MSME${byStage[s.id] === 1 ? "" : "s"}`, label: s.label === "Completed" ? "Completed" : `In ${s.label}`, hint: s.hint })}
            className={`anim-grow-x relative h-full transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 ${active === s.id ? "ring-2 ring-inset ring-white" : ""}`}
            style={{ flexGrow: byStage[s.id], flexBasis: 0, background: STAGE_COLOR[s.id], "--d": `${250 + i * 90}ms` } as React.CSSProperties}
            aria-label={`${s.label}: ${byStage[s.id]} MSMEs`}>
            <span className={`absolute inset-0 grid place-items-center text-sm font-bold ${s.id === "profile" ? "text-ink" : "text-white"}`}>{byStage[s.id] / total > 0.07 ? byStage[s.id] : ""}</span>
          </button>
        ))}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {STAGES.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => onPick(s.id)} className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-50 ${active === s.id ? "bg-slate-100" : ""}`}>
              <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: STAGE_COLOR[s.id] }} />
              <span className="min-w-0">
                <span className="block text-lg font-bold leading-none"><CountUp value={byStage[s.id]} /></span>
                <span className="block truncate text-[11px] text-slate-500">{s.label === "Profile" ? "Profile" : s.label === "Completed" ? "Completed" : `In ${s.label}`}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {node}
    </section>
  );
}

function ParamChart({ params }: { params: ParamProgress[] }) {
  const { box, bind, node } = useTip();
  const [sortBy, setSortBy] = useState<"no" | "behind">("no");
  const rows = sortBy === "no" ? params : [...params].sort((a, b) => pct(a.final, a.planned) - pct(b.final, b.planned));
  return (
    <section className="card anim-rise relative p-5" style={{ "--d": "260ms" } as React.CSSProperties} ref={box}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">M2 and M3 documents by parameter</h2>
          <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: FINAL }} />Final</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: DRAFT }} />Draft</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] ring-1 ring-slate-300" style={{ background: TRACK }} />Not started</span>
          </div>
        </div>
        <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
          {([["no", "In order"], ["behind", "Most behind"]] as const).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setSortBy(k)} className={`rounded-md px-2.5 py-1 ${sortBy === k ? "bg-white shadow-sm" : "text-slate-500"}`}>{l}</button>
          ))}
        </div>
      </div>
      <ul className="mt-4 space-y-1">
        {rows.map((p, i) => {
          const rest = Math.max(0, p.planned - p.final - p.draft);
          return (
            <li key={p.id}>
              <Link href={`/documents?parameter=${p.id}`} className="group grid grid-cols-[7.5rem_1fr_auto] items-center gap-3 rounded-lg px-1.5 py-1.5 hover:bg-slate-50 sm:grid-cols-[11rem_1fr_auto]"
                {...bind({ value: `${p.final} final · ${p.draft} draft · ${rest} not started`, label: `P${p.no} ${p.name}`, hint: `${pct(p.final, p.planned)}% of ${p.planned} planned` })}>
                <span className="truncate text-xs font-medium text-slate-700 group-hover:text-brand-700"><span className="text-slate-400">P{p.no}</span> {p.name}</span>
                <span className="flex h-3 overflow-hidden rounded-full" style={{ background: TRACK }}>
                  {p.final > 0 && <span className="anim-grow-x h-full rounded-l-full" style={{ width: `${(p.final / p.planned) * 100}%`, background: FINAL, "--d": `${300 + i * 35}ms` } as React.CSSProperties} />}
                  {p.draft > 0 && <span className="anim-grow-x h-full border-l-2 border-white" style={{ width: `${(p.draft / p.planned) * 100}%`, background: DRAFT, "--d": `${380 + i * 35}ms` } as React.CSSProperties} />}
                </span>
                <span className="w-16 text-right text-xs tabular-nums text-slate-500"><b className="text-slate-800">{p.final}</b>/{p.planned}{p.draft ? <span className="text-amber-700"> +{p.draft}</span> : ""}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {node}
    </section>
  );
}

function RecentCard({ recent }: { recent: RecentDoc[] }) {
  return (
    <section className="card anim-rise" style={{ "--d": "300ms" } as React.CSSProperties}>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
        <h2 className="font-semibold">Recent documents</h2>
        <Link href="/documents" className="text-sm font-semibold text-brand-700 hover:underline">See all</Link>
      </div>
      {!recent.length ? <p className="p-5 text-sm text-slate-500">No documents yet. They appear here as soon as one is prepared.</p> : (
        <ul className="divide-y divide-slate-100">
          {recent.map((d, i) => (
            <li key={d.id} className="anim-rise" style={{ "--d": `${340 + i * 50}ms` } as React.CSSProperties}>
              <Link href={`/projects/${d.projectId}/documents/${d.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${d.status === "final" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
                  <Icon name={d.status === "final" ? "lock" : "edit"} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{d.title}</span>
                  <span className="block truncate text-xs text-slate-500">{d.msme} · {d.milestone} · {ago(d.updated)}</span>
                </span>
                <span className={`chip ${d.status === "final" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{d.status === "final" ? "Final" : "Draft"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PeopleCard({ msmes, people }: { msmes: MsmeProgress[]; people: Person[] }) {
  const rows = people.filter((p) => p.role !== "admin").map((p) => {
    const mine = msmes.filter((m) => m.ownerId === p.id);
    const planned = mine.reduce((a, m) => a + m.m2.planned + m.m3.planned, 0);
    const fin = mine.reduce((a, m) => a + m.m2.final + m.m3.final, 0);
    return { ...p, count: mine.length, pct: pct(fin, planned) };
  }).sort((a, b) => b.count - a.count);
  return (
    <section className="card anim-rise" style={{ "--d": "360ms" } as React.CSSProperties}>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
        <h2 className="font-semibold">Consultants and SMEs</h2>
        <Link href="/admin/users" className="text-sm font-semibold text-brand-700 hover:underline">Logins</Link>
      </div>
      {!rows.length ? <p className="p-5 text-sm text-slate-500">No consultant or SME logins yet.</p> : (
        <ul className="divide-y divide-slate-100">
          {rows.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/msmes?person=${p.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50">
                <Ring pct={p.pct} size={38} stroke={4} label={`${p.pct}% of planned documents final`}><span className="text-[10px] font-bold">{p.pct}%</span></Ring>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{p.name}{p.role === "sme" ? <span className="ml-1 text-xs text-slate-400">SME</span> : null}</span>
                  <span className="block text-xs text-slate-500">{p.count} MSME{p.count === 1 ? "" : "s"} as lead</span>
                </span>
                <Icon name="chevron" className="h-4 w-4 text-slate-300" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MsmeCard({ m, i, lead, shared, isAdmin }: { m: MsmeProgress; i: number; lead?: Person; shared: boolean; isAdmin: boolean }) {
  const bars = [
    { k: "M1", done: m.m1.done, total: m.m1.total, href: `/projects/${m.id}?tab=m1`, hint: "requirements written" },
    { k: "M2", done: m.m2.final, draft: m.m2.draft, total: m.m2.planned, href: `/projects/${m.id}?tab=documents&m=M2`, hint: "documents final" },
    { k: "M3", done: m.m3.final, draft: m.m3.draft, total: m.m3.planned, href: `/projects/${m.id}?tab=documents&m=M3`, hint: "documents final" },
  ];
  return (
    <article className="card lift anim-rise relative flex flex-col gap-4 p-5" style={{ "--d": `${Math.min(i, 12) * 45}ms` } as React.CSSProperties}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug">
            <Link href={`/projects/${m.id}`} className="after:absolute after:inset-0 after:rounded-2xl hover:text-brand-700">{m.name}</Link>
          </h3>
          <p className="mt-0.5 truncate text-xs text-slate-500">
            <span className={`mr-1.5 inline-block rounded px-1.5 text-[10px] font-bold uppercase ${m.level === "gold" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{m.level}</span>
            {m.place}
          </p>
        </div>
        <Ring pct={m.pct} size={48} stroke={5} color={STAGE_COLOR[m.stage]} label={`${m.pct}% of planned M2 and M3 documents final`}>
          <span className="text-[11px] font-bold">{m.pct}%</span>
        </Ring>
      </div>
      <div className="relative z-10 space-y-2">
        {bars.map((b, j) => (
          <Link key={b.k} href={b.href} className="group grid grid-cols-[2rem_1fr_3.25rem] items-center gap-2" title={`${b.k}: ${b.done} of ${b.total} ${b.hint}${b.draft ? `, ${b.draft} in draft` : ""}`}>
            <span className="text-xs font-bold text-slate-500 group-hover:text-brand-700">{b.k}</span>
            <span className="flex h-2 overflow-hidden rounded-full" style={{ background: TRACK }}>
              <span className="anim-grow-x h-full" style={{ width: `${pct(b.done, b.total)}%`, background: FINAL, "--d": `${200 + j * 80 + Math.min(i, 12) * 45}ms` } as React.CSSProperties} />
              {!!b.draft && <span className="anim-grow-x h-full" style={{ width: `${pct(b.draft, b.total)}%`, background: DRAFT, "--d": `${260 + j * 80 + Math.min(i, 12) * 45}ms` } as React.CSSProperties} />}
            </span>
            <span className="text-right text-[11px] tabular-nums text-slate-500 group-hover:text-brand-700">{b.done}/{b.total}</span>
          </Link>
        ))}
      </div>
      <div className="relative z-10 mt-auto flex flex-wrap items-center gap-1.5 text-xs">
        {m.final > 0 && <Link href={`/documents?project=${m.id}&status=final`} className="chip bg-emerald-50 text-emerald-700 hover:ring-1 hover:ring-emerald-300">{m.final} final</Link>}
        {m.drafts > 0 && <Link href={`/documents?project=${m.id}&status=draft`} className="chip bg-amber-50 text-amber-800 hover:ring-1 hover:ring-amber-300">{m.drafts} draft{m.drafts === 1 ? "" : "s"}</Link>}
        {!m.confirmed && <Link href={`/projects/${m.id}?tab=profile`} className="chip bg-rose-50 text-rose-700 hover:ring-1 hover:ring-rose-300">Profile to confirm</Link>}
        {shared && <span className="chip bg-brand-50 text-brand-700">Shared with you</span>}
        {isAdmin && (lead && lead.role !== "admin"
          ? <Link href={`/admin/msmes?person=${lead.id}`} className="chip bg-slate-100 text-slate-700 hover:ring-1 hover:ring-slate-300">{lead.name}</Link>
          : <Link href="/admin/msmes?person=none" className="chip bg-violet-50 text-violet-700 hover:ring-1 hover:ring-violet-300">Not allotted</Link>)}
        <span className="ml-auto text-slate-400">{ago(m.updated)}</span>
      </div>
    </article>
  );
}
