"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { VoiceInput } from "./VoiceInput";
import { StylePicker } from "./StylePicker";
import { BrandingPanel, TeamPanel } from "./ProjectExtras";
import { DocumentPlan, StatusPill } from "./DocumentPlan";
import { QuestionnaireTab } from "./QuestionnaireTab";
import { CompanyDetailsPanel } from "./CompanyDetails";
import { Avatar } from "./Shell";
import { Icon, type IconName } from "./Icon";
import type { RefRow, TemplateRow } from "./PreparePanel";
import { parametersFor } from "@/lib/zed/catalogue";
import { SECTORS } from "@/lib/zed/sectors";
import { STYLES } from "@/lib/zed/styles";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { filePayload } from "@/lib/upload";
import type { Milestone } from "@/lib/zed/types";
import { pendingValues } from "@/lib/offline";
import { DETAIL_SECTIONS, type CompanyDetails, type DetailFields, type DetailRow } from "@/lib/zed/details";

export interface ProjectRow {
  id: string; msme_name: string; target_level: "silver" | "gold"; address: string | null;
  profile: Record<string, unknown>; profile_sources: { text: string; source: string; at: string }[];
  understanding: string | null; understanding_confirmed_at: string | null;
  default_style: string; letterhead: boolean; default_length: string; writing_tone: string;
  nic_division: number | null; doc_prefix: string | null;
  owner_id: string; letterhead_path: string | null; logo_path: string | null; default_presentation: string | null;
  doc_dates?: Record<string, string> | null;
}
export interface DocRow {
  id: string; doc_type: string; milestone: Milestone; parameter: string | null; title: string; subject?: string | null;
  status: "draft" | "final" | "archived"; archive_label: string | null; updated_at: string; version: number;
}
export interface TeamRow { id: string; name: string; role: "lead" | "consultant" | "sme" }

const TABS: { id: string; label: string; icon: IconName }[] = [
  { id: "profile", label: "Company", icon: "building" },
  { id: "m1", label: "M1 report", icon: "clipboard" },
  { id: "documents", label: "M2 / M3 documents", icon: "file" },
  { id: "questionnaire", label: "Questionnaire", icon: "question" },
  { id: "format", label: "Format", icon: "palette" },
  { id: "team", label: "Team", icon: "user" },
  { id: "archive", label: "Archive", icon: "archive" },
];

export function ProjectWorkspace({ project, documents, references, templates, answers, team, tokens, me, initialTab, initialPrepare, initialMilestone, details: initialDetails, employeeCount }: {
  project: ProjectRow; documents: DocRow[]; references: RefRow[]; templates: TemplateRow[];
  details: CompanyDetails; employeeCount: number;
  answers: Record<number, Record<string, string>>; team: TeamRow[]; tokens: number;
  me: { id: string; role: "consultant" | "sme" | "admin" }; initialTab?: string; initialPrepare?: string; initialMilestone?: Milestone;
}) {
  // The old Employees tab now lives inside Company details
  const [tab, setTab] = useState(() => initialTab === "people" ? "profile" : TABS.some((t) => t.id === initialTab) ? initialTab! : project.understanding_confirmed_at ? "documents" : "profile");
  const [details, setDetails] = useState<CompanyDetails>(initialDetails);
  const [employees, setEmployees] = useState(employeeCount);
  useEffect(() => {
    (async () => {
      // edits made offline on this device and not yet synced win over the server copy
      const merged = { ...initialDetails };
      for (const s of DETAIL_SECTIONS) {
        const p = pendingValues<{ data: DetailRow[] | DetailFields }>(`details:${project.id}:${s.key}`);
        if (p) merged[s.key] = p.data;
      }
      setDetails(merged);
    })();
  }, [initialDetails, project.id]);
  const changeDetail = (key: string, value: DetailRow[] | DetailFields) => setDetails((d) => ({ ...d, [key]: value }));
  const archived = documents.filter((d) => d.status === "archived");
  const sector = SECTORS.find((x) => x.division === project.nic_division);
  const staff = true;
  const go = (id: string) => { setTab(id); window.history.replaceState(null, "", `?tab=${id}`); };

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-5 lg:px-8">
      <section className="mb-4 flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{project.msme_name}</h1>
            <span className={`chip capitalize ${project.target_level === "gold" ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-700"}`}>{project.target_level}</span>
            {project.understanding_confirmed_at ? <span className="chip bg-emerald-50 text-emerald-700"><Icon name="check" className="h-3 w-3" />Profile confirmed</span>
              : <span className="chip bg-red-50 text-red-700">Profile to confirm</span>}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {parametersFor(project.target_level).length} parameters{sector ? ` · ${sector.name}` : ""}{project.address ? ` · ${project.address}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex -space-x-2">
            {team.slice(0, 5).map((t) => <span key={t.id} title={`${t.name} · ${t.role === "lead" ? "Lead" : t.role === "sme" ? "SME" : "Consultant"}`}><Avatar name={t.name} className="h-8 w-8 text-xs ring-2 ring-white" /></span>)}
          </div>
          {staff && <span className="hidden text-xs text-slate-500 sm:inline" title="AI tokens used for this MSME">{tokens.toLocaleString("en-IN")} tokens</span>}
        </div>
      </section>

      <nav className="no-print scrollbar-none -mx-4 mb-5 flex gap-1.5 overflow-x-auto px-4 lg:mx-0 lg:px-0">
        {TABS.filter((t) => staff || t.id !== "team").map((t) => (
          <button key={t.id} onClick={() => go(t.id)}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${tab === t.id ? "bg-brand-600 text-white shadow-sm shadow-brand-600/30" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900"}`}>
            <Icon name={t.icon} className="h-4 w-4" />{t.label}{t.id === "archive" && archived.length ? ` (${archived.length})` : ""}
          </button>
        ))}
      </nav>

      {tab === "profile" && (
        <div className="space-y-5">
          <ProfileTab project={project} onConfirmed={() => go("documents")} />
          <CompanyDetailsPanel projectId={project.id} profile={project.profile} details={details} onChange={changeDetail}
            employees={employees} onEmployees={setEmployees} initialOpen={initialTab === "people" ? "employees" : undefined} />
        </div>
      )}
      {tab === "m1" && <M1Card project={project} />}
      {tab === "documents" && (project.understanding_confirmed_at
        ? <DocumentPlan project={project} details={details} documents={documents} templates={templates} references={references} answers={answers} userId={me.id} canFinalize={staff} initialPrepare={initialPrepare} initialMilestone={initialMilestone} />
        : <NeedsProfile go={go} />)}
      {tab === "questionnaire" && <QuestionnaireTab project={project} answers={answers} />}
      {tab === "format" && <FormatTab project={project} templates={templates} userId={me.id} />}
      {tab === "team" && staff && <TeamPanel project={project} me={me} team={team} />}
      {tab === "archive" && <ArchiveTab project={project} docs={archived} />}
    </main>
  );
}

function NeedsProfile({ go }: { go: (t: string) => void }) {
  return (
    <div className="card grid place-items-center gap-3 p-10 text-center">
      <Icon name="building" className="h-8 w-8 text-brand-600" />
      <p className="font-semibold">First, confirm the company understanding</p>
      <p className="max-w-md text-sm text-slate-500">Documents are written from the confirmed company profile, so they fit this MSME exactly.</p>
      <button className="btn-primary" onClick={() => go("profile")}>Open company profile</button>
    </div>
  );
}

function M1Card({ project }: { project: ProjectRow }) {
  return (
    <section className="card grid gap-5 p-6 md:grid-cols-[1fr_auto] md:items-center">
      <div className="space-y-2">
        <p className="eyebrow">Milestone 1 · Baseline Diagnostic Study & Handholding Action Plan</p>
        <h2 className="text-xl font-bold">M1 is a report, not documents</h2>
        <p className="text-slate-600">Give your observations for the whole unit or parameter by parameter (typed or spoken, English or Marathi). The portal comments are written and polished from them: conformance, gaps, action plan with days, and technology suggestions, ready to copy into the ZED portal.</p>
      </div>
      <Link href={`/projects/${project.id}/portal/m1`} className="btn-primary py-3"><Icon name="clipboard" className="h-4 w-4" />Open M1 observations</Link>
    </section>
  );
}

function FormatTab({ project, templates, userId }: { project: ProjectRow; templates: TemplateRow[]; userId: string }) {
  const mine = templates.filter((t) => t.consultant_id === userId);
  return (
    <div className="space-y-5">
      <StylePicker project={project} />
      <BrandingPanel project={project} />
      <section className="card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Your saved formats</h2>
            <p className="text-sm text-slate-500">Open any document you like and press “Save as my format”. Next time, that document is made in the same format with the new company’s own data, with little or no AI.</p>
          </div>
          <Link href="/formats" className="btn-secondary">Manage formats</Link>
        </div>
        {mine.length ? (
          <ul className="flex flex-wrap gap-2">{mine.slice(0, 24).map((t) => <li key={t.id} className="chip bg-violet-50 py-1 text-violet-700">{t.name} · {STYLES.find((s) => s.id === t.style_id)?.name ?? t.style_id}</li>)}</ul>
        ) : <p className="text-sm text-slate-500">No formats saved yet.</p>}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------

function ProfileTab({ project, onConfirmed }: { project: ProjectRow; onConfirmed: () => void }) {
  const router = useRouter();
  const draftKey = `notes-draft:${project.id}`;
  const [notes, setNotesState] = useState("");
  useEffect(() => { (async () => { const d = localStorage.getItem(draftKey); if (d) setNotesState(d); })(); }, [draftKey]);
  const setNotes = (v: string | ((x: string) => string)) => setNotesState((x) => { const n = typeof v === "function" ? v(x) : v; if (n) localStorage.setItem(draftKey, n); else localStorage.removeItem(draftKey); return n; });
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [understanding, setUnderstanding] = useState(project.understanding ?? "");
  const [questions, setQuestions] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);

  async function analyse() {
    setBusy("Reading and understanding the company…"); setErr(null);
    if (!navigator.onLine) { setBusy(null); setErr("You are offline. Your notes are kept on this device; press again when the network is back."); return; }
    try {
      const upload = file ? await filePayload(file) : undefined;
      const res = await fetch(`/api/projects/${project.id}/understand`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes, file: upload }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setUnderstanding(j.understanding); setQuestions(j.questions ?? []); setNotes(""); setFile(null);
      router.refresh();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  }

  async function confirm() {
    setBusy("Saving…");
    const res = await fetch(`/api/projects/${project.id}/understand`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: true, understanding }),
    });
    setBusy(null);
    if (res.ok) { router.refresh(); onConfirmed(); } else setErr((await res.json()).error);
  }

  const profileEntries = Object.entries(project.profile ?? {}).filter(([, v]) => (Array.isArray(v) ? v.length : v));

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <section className="card space-y-4 p-5 lg:col-span-3">
        <SectorPicker project={project} />
        <div>
          <h2 className="text-lg font-semibold">Tell me about the company</h2>
          <p className="text-sm text-slate-500">Products, processes, machines, team, customers, problems. Type, speak (English or Marathi) or upload the company profile. Nothing is compulsory.</p>
        </div>
        <textarea className="input min-h-36 [field-sizing:content]" value={notes} onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. They make MS fabricated structures and machined shafts for sugar factories. 35 people, 2 shifts. CNC lathes, VMC, welding machines, 2 EOT cranes…" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <VoiceInput projectId={project.id} onText={(t) => setNotes((n) => (n ? n + "\n" : "") + t)} />
          <label className="btn-secondary cursor-pointer max-w-full">
            <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <span className="truncate">{file ? `📎 ${file.name}` : "Upload profile (PDF/photo)"}</span>
          </label>
        </div>
        {err && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <button className="btn-primary w-full sm:w-auto" onClick={analyse} disabled={!!busy || (!notes.trim() && !file && !project.profile_sources?.length)}>
          {busy ?? (project.understanding ? "Update understanding" : "Understand this company")}
        </button>

        {project.profile_sources?.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-slate-500">Notes given so far ({project.profile_sources.length})</summary>
            <ul className="mt-2 space-y-2">{project.profile_sources.map((s, i) => (
              <li key={i} className="rounded-lg bg-slate-50 p-2"><span className="chip mr-2 bg-slate-200 text-slate-700">{s.source}</span>{s.text}</li>
            ))}</ul>
          </details>
        )}
      </section>

      <section className="card space-y-3 p-5 lg:col-span-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">My understanding</h2>
          {project.understanding_confirmed_at
            ? <span className="chip bg-green-100 text-green-800">Confirmed</span>
            : project.understanding ? <span className="chip bg-amber-100 text-amber-800">Please check</span> : null}
        </div>
        {understanding ? (
          <>
            <textarea className="input min-h-48 text-sm leading-relaxed" value={understanding} onChange={(e) => setUnderstanding(e.target.value)} />
            {questions.length > 0 && (
              <div className="rounded-lg bg-brand-50 p-3 text-sm">
                <p className="mb-1 font-semibold text-brand-700">Answering these will improve the documents:</p>
                <ul className="list-disc pl-5 text-slate-700">{questions.map((q, i) => <li key={i}>{q}</li>)}</ul>
              </div>
            )}
            <button className="btn-primary w-full" onClick={confirm} disabled={!!busy}>Correct, use this understanding</button>
          </>
        ) : (
          <p className="text-sm text-slate-500">After you share details, I will summarise the company and what you need here, for you to correct and confirm. Documents are prepared only after you confirm.</p>
        )}
        {profileEntries.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-slate-500">Profile details captured</summary>
            <dl className="mt-2 space-y-1.5">
              {profileEntries.map(([k, v]) => (
                <div key={k}><dt className="font-medium capitalize text-slate-700">{k.replace(/([A-Z])/g, " $1")}</dt>
                  <dd className="text-slate-600">{Array.isArray(v) ? v.map((x) => (typeof x === "object" ? Object.values(x as object).join(" – ") : String(x))).join(", ") : String(v)}</dd></div>
              ))}
            </dl>
          </details>
        )}
      </section>
    </div>
  );
}


// ---------------------------------------------------------------------------

function ArchiveTab({ project, docs }: { project: ProjectRow; docs: DocRow[] }) {
  if (!docs.length) return <div className="card p-8 text-center text-slate-500">Nothing archived. Deleted drafts and deactivated documents appear here, kept apart so they are never mixed up with live documents.</div>;
  return (
    <ul className="card divide-y divide-slate-100 overflow-hidden">
      {docs.map((d) => (
        <li key={d.id}>
          <Link href={`/projects/${project.id}/documents/${d.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
            <span className="text-sm"><span className="mr-2 text-slate-400">{d.milestone}</span><span className="line-through decoration-slate-400">{d.title}</span></span>
            <span className="chip bg-slate-200 text-slate-700">{d.archive_label ?? "Archived"}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function StatusChip({ status, label }: { status: string; label?: string | null }) {
  if (label && status === "archived") return <span className="chip bg-slate-200 text-slate-700">{label}</span>;
  return <StatusPill status={status} />;
}

function SectorPicker({ project }: { project: ProjectRow }) {
  const router = useRouter();
  const [saved, setSaved] = useState<string | null>(null);
  async function save(division: string) {
    const { error } = await supabaseBrowser().from("projects")
      .update({ nic_division: division ? Number(division) : null }).eq("id", project.id);
    setSaved(error ? error.message : "Saved");
    router.refresh();
  }
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <label className="label">Industry sector (NIC division)</label>
      <select className="input" defaultValue={project.nic_division ?? ""} onChange={(e) => save(e.target.value)}>
        <option value="">Not set</option>
        {SECTORS.map((x) => <option key={x.division} value={x.division}>{x.division} – {x.name}</option>)}
      </select>
      <p className="mt-1 text-xs text-slate-500">{saved ?? "Adds what assessors in this sector look for, from the official ZED sector guidance."}</p>
    </div>
  );
}
