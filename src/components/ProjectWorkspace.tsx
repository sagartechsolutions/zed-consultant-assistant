"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { VoiceInput } from "./VoiceInput";
import { StylePicker } from "./StylePicker";
import { BrandingPanel, TeamPanel } from "./ProjectExtras";
import { ParamInputs, type ObsFields } from "./ParamInputs";
import { PRESENTATIONS } from "@/lib/zed/styles";
import { docTypeById, docTypesFor, parameterById, parametersFor } from "@/lib/zed/catalogue";
import { SECTORS } from "@/lib/zed/sectors";
import { supabaseBrowser } from "@/lib/supabase/browser";
import type { Level, Milestone } from "@/lib/zed/types";

export interface ProjectRow {
  id: string; msme_name: string; target_level: "silver" | "gold"; address: string | null;
  profile: Record<string, unknown>; profile_sources: { text: string; source: string; at: string }[];
  understanding: string | null; understanding_confirmed_at: string | null;
  default_style: string; letterhead: boolean; default_length: string; writing_tone: string;
  nic_division: number | null; doc_prefix: string | null;
  owner_id: string; letterhead_path: string | null; logo_path: string | null; default_presentation: string | null;
}
export interface DocRow {
  id: string; doc_type: string; milestone: Milestone; parameter: string | null; title: string;
  status: "draft" | "final" | "archived"; archive_label: string | null; updated_at: string; version: number;
}
interface RefRow { id: string; doc_type: string; title: string; company: string }

const TABS = ["Company profile", "Documents", "Format & style", "Team", "Archive"] as const;
type Tab = (typeof TABS)[number];

export function ProjectWorkspace({ project, documents, references, tokens, userId }: { project: ProjectRow; documents: DocRow[]; references: RefRow[]; tokens: number; userId: string }) {
  const [tab, setTab] = useState<Tab>(project.understanding_confirmed_at ? "Documents" : "Company profile");
  const archived = documents.filter((d) => d.status === "archived");
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{project.msme_name}</h1>
          <p className="text-sm text-gray-500">
            Target: <span className="font-medium capitalize text-gray-700">{project.target_level}</span> ·{" "}
            {parametersFor(project.target_level).length} parameters · AI used so far: {tokens.toLocaleString("en-IN")} tokens
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-gray-500">Portal text:</span>
          {(["m1", "m2", "m3"] as const).map((m) => (
            <Link key={m} href={`/projects/${project.id}/portal/${m}`} className="btn-secondary px-3 py-1.5">{m.toUpperCase()}</Link>
          ))}
        </div>
      </div>
      <div className="no-print mb-5 flex gap-1 overflow-x-auto border-b border-gray-200">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === t ? "border-brand-600 text-brand-700" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
            {t}{t === "Archive" && archived.length ? ` (${archived.length})` : ""}
          </button>
        ))}
      </div>
      {tab === "Company profile" && <ProfileTab project={project} onConfirmed={() => setTab("Documents")} />}
      {tab === "Documents" && <DocumentsTab project={project} documents={documents} references={references} />}
      {tab === "Format & style" && <><StylePicker project={project} /><BrandingPanel project={project} /></>}
      {tab === "Team" && <TeamPanel project={project} userId={userId} />}
      {tab === "Archive" && <ArchiveTab project={project} docs={archived} />}
    </main>
  );
}

// ---------------------------------------------------------------------------

function ProfileTab({ project, onConfirmed }: { project: ProjectRow; onConfirmed: () => void }) {
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [understanding, setUnderstanding] = useState(project.understanding ?? "");
  const [questions, setQuestions] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);

  async function analyse() {
    setBusy("Reading and understanding the company…"); setErr(null);
    try {
      let filePayload: { name: string; mediaType: string; data: string } | undefined;
      if (file) {
        if (file.size > 4 * 1024 * 1024) throw new Error("File is larger than 4 MB. Upload a smaller PDF or photo.");
        const buf = new Uint8Array(await file.arrayBuffer());
        let bin = ""; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
        filePayload = { name: file.name, mediaType: file.type, data: btoa(bin) };
      }
      const res = await fetch(`/api/projects/${project.id}/understand`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes, file: filePayload }),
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
          <p className="text-sm text-gray-500">Products, processes, machines, team, customers, problems. Type, speak (English or Marathi) or upload the company profile. Nothing is compulsory.</p>
        </div>
        <textarea className="input min-h-36" value={notes} onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. They make MS fabricated structures and machined shafts for sugar factories. 35 people, 2 shifts. CNC lathes, VMC, welding machines, 2 EOT cranes…" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <VoiceInput projectId={project.id} onText={(t) => setNotes((n) => (n ? n + "\n" : "") + t)} />
          <label className="btn-secondary cursor-pointer">
            <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            {file ? `📎 ${file.name}` : "Upload profile (PDF/photo)"}
          </label>
        </div>
        {err && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <button className="btn-primary w-full sm:w-auto" onClick={analyse} disabled={!!busy || (!notes.trim() && !file && !project.profile_sources?.length)}>
          {busy ?? (project.understanding ? "Update understanding" : "Understand this company")}
        </button>

        {project.profile_sources?.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-gray-500">Notes given so far ({project.profile_sources.length})</summary>
            <ul className="mt-2 space-y-2">{project.profile_sources.map((s, i) => (
              <li key={i} className="rounded-lg bg-gray-50 p-2"><span className="chip mr-2 bg-gray-200 text-gray-700">{s.source}</span>{s.text}</li>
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
                <ul className="list-disc pl-5 text-gray-700">{questions.map((q, i) => <li key={i}>{q}</li>)}</ul>
              </div>
            )}
            <button className="btn-primary w-full" onClick={confirm} disabled={!!busy}>Correct, use this understanding</button>
          </>
        ) : (
          <p className="text-sm text-gray-500">After you share details, I will summarise the company and what you need here, for you to correct and confirm. Documents are prepared only after you confirm.</p>
        )}
        {profileEntries.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-gray-500">Profile details captured</summary>
            <dl className="mt-2 space-y-1.5">
              {profileEntries.map(([k, v]) => (
                <div key={k}><dt className="font-medium capitalize text-gray-700">{k.replace(/([A-Z])/g, " $1")}</dt>
                  <dd className="text-gray-600">{Array.isArray(v) ? v.map((x) => (typeof x === "object" ? Object.values(x as object).join(" – ") : String(x))).join(", ") : String(v)}</dd></div>
              ))}
            </dl>
          </details>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------

const MILESTONES: { id: Milestone; name: string }[] = [
  { id: "M2", name: "M2 · Implementation & Progress Review 1" },
  { id: "M3", name: "M3 · Implementation & Progress Review 2" },
];

function DocumentsTab({ project, documents, references }: { project: ProjectRow; documents: DocRow[]; references: RefRow[] }) {
  const [open, setOpen] = useState<Milestone | null>("M2");
  const [generateFor, setGenerateFor] = useState<Milestone | null>(null);
  const live = documents.filter((d) => d.status !== "archived");

  if (!project.understanding_confirmed_at) {
    return <div className="card p-6 text-center text-gray-600">Confirm the company understanding on the <b>Company profile</b> tab first. Then documents can be prepared.</div>;
  }

  return (
    <div className="space-y-3">
      <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="font-semibold">📁 M1 · Baseline Diagnostic Study & Handholding Action Plan</p>
          <p className="text-sm text-gray-500">No documents in M1. Give your observations (whole unit or parameter-wise) and the portal comments are written and polished from them.</p>
        </div>
        <Link href={`/projects/${project.id}/portal/m1`} className="btn-primary">Open M1 observations</Link>
      </section>
      {MILESTONES.map((m) => {
        const docs = live.filter((d) => d.milestone === m.id);
        const groups = new Map<string, DocRow[]>();
        for (const d of docs) {
          const key = d.parameter ? `${parameterById(d.parameter)?.no}. ${parameterById(d.parameter)?.name}` : "General";
          groups.set(key, [...(groups.get(key) ?? []), d]);
        }
        const sorted = [...groups.entries()].sort(([a], [b]) => (a === "General" ? -1 : b === "General" ? 1 : parseInt(a) - parseInt(b)));
        return (
          <section key={m.id} className="card overflow-hidden">
            <button className="flex w-full items-center justify-between gap-3 p-4 text-left" onClick={() => setOpen(open === m.id ? null : m.id)}>
              <span className="flex items-center gap-2 font-semibold">📁 {m.name}</span>
              <span className="text-sm text-gray-500">{docs.filter((d) => d.status === "final").length} final · {docs.filter((d) => d.status === "draft").length} drafts {open === m.id ? "▴" : "▾"}</span>
            </button>
            {open === m.id && (
              <div className="border-t border-gray-100 p-4">
                <div className="mb-3 flex flex-wrap justify-end gap-2">
                  {docs.length > 0 && (
                    <>
                      <a className="btn-secondary" href={`/api/projects/${project.id}/zip?milestone=${m.id}`} download>⬇ Download {m.id} (ZIP)</a>
                      {docs.some((d) => d.status === "final") && (
                        <a className="btn-secondary" href={`/api/projects/${project.id}/zip?milestone=${m.id}&final=1`} download>⬇ Final only</a>
                      )}
                    </>
                  )}
                  <button className="btn-primary" onClick={() => setGenerateFor(m.id)}>+ Prepare {m.id} documents</button>
                </div>
                {!docs.length && <p className="py-4 text-center text-sm text-gray-500">No documents yet in {m.id}.</p>}
                <div className="space-y-3">
                  {sorted.map(([folder, list]) => [folder, [...list].sort((a, b) => refKey(a.doc_type).localeCompare(refKey(b.doc_type)))] as const).map(([folder, list]) => (
                    <div key={folder}>
                      <p className="mb-1 text-xs font-bold uppercase tracking-wide text-gray-500">📂 {folder}</p>
                      <ul className="divide-y divide-gray-100 rounded-lg ring-1 ring-gray-100">
                        {list.map((d) => (
                          <li key={d.id}>
                            <Link href={`/projects/${project.id}/documents/${d.id}`} className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-gray-50">
                              <span className="text-sm font-medium"><span className="mr-2 font-mono text-xs text-gray-400">{docTypeById(d.doc_type)?.ref}</span>{d.title}</span>
                              <StatusChip status={d.status} />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        );
      })}
      {generateFor && (
        <GenerateDialog project={project} milestone={generateFor} existing={documents} references={references} onClose={() => setGenerateFor(null)} />
      )}
    </div>
  );
}

export function StatusChip({ status, label }: { status: string; label?: string | null }) {
  const cls = status === "final" ? "bg-green-100 text-green-800" : status === "draft" ? "bg-amber-100 text-amber-800" : "bg-gray-200 text-gray-700";
  return <span className={`chip ${cls}`}>{label ?? (status === "final" ? "Finalized 🔒" : status === "draft" ? "Draft" : "Archived")}</span>;
}

function GenerateDialog({ project, milestone, existing, references, onClose }: {
  project: ProjectRow; milestone: Milestone; existing: DocRow[]; references: RefRow[]; onClose: () => void;
}) {
  const router = useRouter();
  const types = useMemo(() => docTypesFor(project.target_level as Level, milestone), [project.target_level, milestone]);
  const have = new Set(existing.filter((d) => d.milestone === milestone && d.status !== "archived").map((d) => d.doc_type));
  const [picked, setPicked] = useState<Set<string>>(new Set(types.filter((t) => !have.has(t.id)).map((t) => t.id)));
  const [length, setLength] = useState(project.default_length);
  const [instructions, setInstructions] = useState("");
  const [secondLanguage, setSecondLanguage] = useState<"" | "mr" | "hi">("mr");
  const [presentation, setPresentation] = useState(project.default_presentation ?? "auto");
  const [obs, setObs] = useState<Map<number, ObsFields> | null>(null);
  useEffect(() => {
    let live = true;
    supabaseBrowser().from("portal_entries").select("ref, fields").eq("project_id", project.id).eq("milestone", milestone).like("ref", "obs-%")
      .then(({ data }) => { if (live) setObs(new Map((data ?? []).map((r) => [Number(r.ref.slice(4)), r.fields as ObsFields]))); });
    return () => { live = false; };
  }, [project.id, milestone]);
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [items, setItems] = useState<Record<string, string>>(() => Object.fromEntries(types.filter((t) => t.perItem).map((t) => {
    const fromProfile = t.perItem?.profileKey ? project.profile?.[t.perItem.profileKey] : undefined;
    return [t.id, Array.isArray(fromProfile) ? fromProfile.map(String).join("\n") : ""];
  })));
  const [progress, setProgress] = useState<{ done: number; total: number; current?: string; log: string[] } | null>(null);

  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  async function run() {
    const list = types.filter((t) => picked.has(t.id)).flatMap((t) => {
      if (!t.perItem) return [{ ...t, subject: undefined as string | undefined }];
      return (items[t.id] ?? "").split("\n").map((x) => x.trim()).filter(Boolean)
        .map((subject) => ({ ...t, title: `${t.title} – ${subject}`, subject }));
    });
    const log: string[] = [];
    setProgress({ done: 0, total: list.length, log });
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      setProgress({ done: i, total: list.length, current: t.title, log: [...log] });
      try {
        const res = await fetch(`/api/projects/${project.id}/generate`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ docTypeId: t.id, milestone, length, presentation, instructions: instructions || undefined, referenceDocumentId: refs[t.id] || undefined, subject: t.subject, secondLanguage: secondLanguage || undefined }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error);
        log.push(`✓ ${t.title}${j.rewrittenForUniqueness ? ` (${j.rewrittenForUniqueness} sentences rewritten to stay unique)` : ""}`);
      } catch (e) {
        log.push(`✗ ${t.title}: ${(e as Error).message}`);
      }
    }
    setProgress({ done: list.length, total: list.length, log: [...log] });
    router.refresh();
  }

  const grouped = new Map<string, typeof types>();
  const groupParam = new Map<string, number>();
  for (const t of types) {
    const p = t.parameter ? parameterById(t.parameter) : undefined;
    const key = p ? `${p.no}. ${p.name}` : "General";
    if (p) groupParam.set(key, p.no);
    grouped.set(key, [...(grouped.get(key) ?? []), t]);
  }

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-black/40 p-3" onClick={progress ? undefined : onClose}>
      <div className="card flex max-h-[92vh] w-full max-w-2xl flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-gray-100 p-4">
          <h3 className="text-lg font-semibold">Prepare {milestone} documents</h3>
          <p className="text-sm text-gray-500">Each document is written fresh for {project.msme_name}. You review every draft before finalizing.</p>
        </div>
        {!progress ? (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                Tip: open “Your inputs” under any parameter to add what you saw and what you want written. Documents of that parameter will follow it.
              </p>
              {[...grouped.entries()].map(([g, list]) => (
                <div key={g}>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-gray-500">{g}</p>
                  {groupParam.has(g) && obs && list.some((t) => picked.has(t.id)) && (
                    <details className="mb-1" open={!!(obs.get(groupParam.get(g)!)?.observations || obs.get(groupParam.get(g)!)?.opinion)}>
                      <summary className="cursor-pointer text-xs font-semibold text-amber-800">Your inputs for this parameter{obs.get(groupParam.get(g)!)?.observations || obs.get(groupParam.get(g)!)?.opinion ? " ✓" : ""}</summary>
                      <div className="mt-1"><ParamInputs compact projectId={project.id} milestone={milestone} parameterNo={groupParam.get(g)!} initial={obs.get(groupParam.get(g)!)} /></div>
                    </details>
                  )}
                  {list.map((t) => {
                    const refOptions = references.filter((r) => r.doc_type === t.id);
                    return (
                      <div key={t.id} className="flex flex-wrap items-center gap-2 py-1">
                        <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                          <input type="checkbox" className="h-4 w-4" checked={picked.has(t.id)} onChange={() => toggle(t.id)} />
                          <span><span className="mr-2 font-mono text-xs text-gray-400">{t.ref}</span>{t.title}{t.shopFloor && secondLanguage ? <span className="ml-1 text-xs text-brand-700">{secondLanguage === "mr" ? "· मराठी" : "· हिंदी"}</span> : null}</span>
                          {have.has(t.id) && <span className="chip bg-gray-100 text-gray-600">exists</span>}
                        </label>
                        {picked.has(t.id) && t.perItem && (
                          <div className="w-full pl-6">
                            <textarea className="input min-h-16 py-1.5 text-sm" value={items[t.id] ?? ""}
                              onChange={(e) => setItems({ ...items, [t.id]: e.target.value })}
                              placeholder={`One ${t.perItem.kind} per line, e.g. ${t.perItem.kind === "machine" ? "CNC lathe 1" : t.perItem.kind === "process" ? "Laser cutting" : "Zone 1 – machining"}`} />
                            <p className="text-xs text-gray-500">One document per {t.perItem.kind}: {(items[t.id] ?? "").split("\n").filter((x) => x.trim()).length}</p>
                          </div>
                        )}
                        {picked.has(t.id) && refOptions.length > 0 && (
                          <select className="rounded-md border border-gray-300 px-2 py-1 text-xs" value={refs[t.id] ?? ""} onChange={(e) => setRefs({ ...refs, [t.id]: e.target.value })}>
                            <option value="">Create new</option>
                            {refOptions.map((r) => <option key={r.id} value={r.id}>Adapt from {r.company}</option>)}
                          </select>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="space-y-3 border-t border-gray-100 p-4">
              <div className="flex flex-wrap gap-3">
                <div>
                  <label className="label">Length</label>
                  <select className="input" value={length} onChange={(e) => setLength(e.target.value)}>
                    <option value="short">Short</option><option value="standard">Standard</option><option value="detailed">Detailed</option>
                  </select>
                </div>
                <div>
                  <label className="label">Write as</label>
                  <select className="input" value={presentation} onChange={(e) => setPresentation(e.target.value)}>
                    {PRESENTATIONS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Shop-floor checksheets</label>
                  <select className="input" value={secondLanguage} onChange={(e) => setSecondLanguage(e.target.value as "" | "mr" | "hi")}>
                    <option value="">English only</option><option value="mr">English + Marathi</option><option value="hi">English + Hindi</option>
                  </select>
                </div>
                <div className="min-w-0 flex-1">
                  <label className="label">Extra instructions (optional)</label>
                  <input className="input" value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="e.g. mention the new paint booth; keep policies very simple" />
                </div>
              </div>
              <VoiceInput compact projectId={project.id} onText={(t) => setInstructions((x) => (x ? x + " " : "") + t)} />
              <div className="flex justify-end gap-2">
                <button className="btn-secondary" onClick={onClose}>Cancel</button>
                <button className="btn-primary" onClick={run} disabled={!picked.size}>Prepare {picked.size} document{picked.size === 1 ? "" : "s"}</button>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-3 p-4">
            <div className="h-2 overflow-hidden rounded-full bg-gray-100">
              <div className="h-full bg-brand-600 transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            </div>
            <p className="text-sm text-gray-600">
              {progress.done < progress.total ? `Writing ${progress.current} (${progress.done + 1} of ${progress.total})…` : `Done: ${progress.total} processed.`}
            </p>
            <ul className="max-h-64 space-y-1 overflow-y-auto text-sm">{progress.log.map((l, i) => <li key={i}>{l}</li>)}</ul>
            {progress.done >= progress.total && <div className="flex justify-end"><button className="btn-primary" onClick={onClose}>Close</button></div>}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function ArchiveTab({ project, docs }: { project: ProjectRow; docs: DocRow[] }) {
  if (!docs.length) return <div className="card p-6 text-center text-gray-500">Nothing archived. Deleted drafts and deactivated documents appear here, kept apart so they are never mixed up with live documents.</div>;
  return (
    <ul className="card divide-y divide-gray-100">
      {docs.map((d) => (
        <li key={d.id}>
          <Link href={`/projects/${project.id}/documents/${d.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-gray-50">
            <span className="text-sm"><span className="mr-2 text-gray-400">{d.milestone}</span><span className="line-through decoration-gray-400">{d.title}</span></span>
            <StatusChip status="archived" label={d.archive_label} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Sort key so 2.10.1 comes after 2.9.1 and milestone documents come first. */
function refKey(docType: string) {
  const ref = docTypeById(docType)?.ref ?? "Z";
  return ref.split(".").map((x) => (/^\d+$/.test(x) ? x.padStart(3, "0") : x)).join(".");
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
    <div className="rounded-lg bg-gray-50 p-3">
      <label className="label">Industry sector (NIC division)</label>
      <select className="input" defaultValue={project.nic_division ?? ""} onChange={(e) => save(e.target.value)}>
        <option value="">Not set</option>
        {SECTORS.map((x) => <option key={x.division} value={x.division}>{x.division} – {x.name}</option>)}
      </select>
      <p className="mt-1 text-xs text-gray-500">{saved ?? "Adds what assessors in this sector look for, from the official ZED sector guidance."}</p>
    </div>
  );
}
