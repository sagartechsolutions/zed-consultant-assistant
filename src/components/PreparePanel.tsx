"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { VoiceInput } from "./VoiceInput";
import { ParamInputs } from "./ParamInputs";
import { PRESENTATIONS } from "@/lib/zed/styles";
import { parameterById, type DocType } from "@/lib/zed/catalogue";
import { prepareDocument, type PrepareEvent } from "@/lib/prepare";
import type { Milestone } from "@/lib/zed/types";

export interface TemplateRow { id: string; doc_type: string; name: string; style_id: string; shared: boolean; consultant_id: string; times_used: number }
export interface RefRow { id: string; doc_type: string; title: string; company: string }

const STAGES = ["preparing", "writing", "checking", "saving"] as const;
type Stage = (typeof STAGES)[number];
const STAGE_NAME = { preparing: "Reading inputs", writing: "Writing", checking: "Uniqueness check", saving: "Saving" };

/** Prepare ONE document: choose how, see live progress, stop at any time, then review it. */
export function PreparePanel({ projectId, msmeName, milestone, dt, subject, templates, references, defaults, userId, onClose, onSaved, next }: {
  projectId: string; msmeName: string; milestone: Milestone; dt: DocType; subject?: string;
  templates: TemplateRow[]; references: RefRow[]; userId: string;
  defaults: { length: string; presentation: string };
  onClose: () => void; onSaved: () => void;
  next?: { label: string; open: () => void };
}) {
  const mine = templates.find((t) => t.consultant_id === userId) ?? templates.find((t) => t.shared);
  const [mode, setMode] = useState<"auto" | "fresh" | "format">("auto");
  const [templateId, setTemplateId] = useState(mine?.id ?? "");
  const [length, setLength] = useState(defaults.length);
  const [presentation, setPresentation] = useState(defaults.presentation);
  const [secondLanguage, setSecondLanguage] = useState<"" | "mr" | "hi">(dt.shopFloor ? "mr" : "");
  const [instructions, setInstructions] = useState("");
  const [referenceId, setReferenceId] = useState("");
  const [run, setRun] = useState<{ stage: Stage; label: string; chars: number; heading?: string; started: number } | null>(null);
  const [result, setResult] = useState<Extract<PrepareEvent, { type: "done" }> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const ctrl = useRef<AbortController | null>(null);
  const param = dt.parameter ? parameterById(dt.parameter) : null;

  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [run]);
  useEffect(() => () => ctrl.current?.abort(), []);

  const chosen = templates.find((t) => t.id === templateId);
  const usesFormat = mode === "format" || (mode === "auto" && !!chosen);
  const costNote = mode === "fresh" || !chosen
    ? "Full AI writes it fresh for this company."
    : "Follows your approved format with this company's data. Fill-in forms need no AI; other documents use the low-cost AI.";

  async function start() {
    setErr(null); setResult(null);
    const c = new AbortController(); ctrl.current = c;
    setRun({ stage: "preparing", label: "Starting", chars: 0, started: Date.now() });
    try {
      const done = await prepareDocument(projectId, {
        docTypeId: dt.id, milestone: milestone as "M2" | "M3", subject,
        mode: mode === "auto" && !chosen ? "fresh" : mode, formatTemplateId: usesFormat ? templateId || undefined : undefined,
        length, presentation, instructions: instructions || undefined, secondLanguage: secondLanguage || undefined,
        referenceDocumentId: !usesFormat && referenceId ? referenceId : undefined,
      }, (e) => {
        if (e.type === "stage") setRun((r) => r && { ...r, stage: e.stage, label: e.label });
        if (e.type === "progress") setRun((r) => r && { ...r, chars: e.chars, heading: e.heading ?? r.heading });
      }, c.signal);
      setResult(done);
      onSaved();
    } catch (e) {
      setErr(c.signal.aborted ? "Stopped. Nothing was saved, and the AI stopped writing." : (e as Error).message);
    } finally {
      setRun(null); ctrl.current = null;
    }
  }

  const elapsed = run ? Math.max(0, Math.round(((now || run.started) - run.started) / 1000)) : 0;
  const title = subject ? `${dt.title} – ${subject}` : dt.title;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={run ? undefined : onClose}>
      <div className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3 border-b border-slate-100 p-5">
          <div className="min-w-0 flex-1">
            <p className="eyebrow">{milestone} · {param ? `${param.no}. ${param.name}` : "General"} · {dt.ref}</p>
            <h3 className="mt-1 text-lg font-bold leading-snug">{title}</h3>
          </div>
          {!run && <button className="btn-ghost px-2" onClick={onClose} aria-label="Close"><Icon name="x" /></button>}
        </div>

        {run ? (
          <div className="space-y-5 p-5">
            <ol className="grid grid-cols-4 gap-2">
              {STAGES.map((s, i) => {
                const at = STAGES.indexOf(run.stage);
                const state = i < at ? "done" : i === at ? "now" : "todo";
                return (
                  <li key={s} className="space-y-1.5">
                    <div className={`h-1.5 rounded-full ${state === "done" ? "bg-brand-600" : state === "now" ? "animate-pulse bg-brand-400" : "bg-slate-200"}`} />
                    <p className={`text-[11px] font-semibold ${state === "todo" ? "text-slate-400" : "text-slate-700"}`}>{STAGE_NAME[s]}</p>
                  </li>
                );
              })}
            </ol>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="font-semibold">{run.label}…</p>
              <p className="mt-1 text-sm text-slate-500">
                {run.chars > 0 ? `About ${Math.round(run.chars / 9).toLocaleString("en-IN")} words written` : "Getting ready"}
                {run.heading ? <> · now on <b className="text-slate-700">{run.heading}</b></> : null}
              </p>
              <p className="mt-1 text-xs text-slate-400">{elapsed}s · you can stop at any time</p>
            </div>
            <button className="btn-danger w-full" onClick={() => ctrl.current?.abort()}><Icon name="stop" className="h-4 w-4" />Stop</button>
          </div>
        ) : result ? (
          <div className="space-y-4 p-5">
            <div className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-4 text-emerald-900">
              <Icon name="check" className="mt-0.5 h-5 w-5" />
              <div className="text-sm">
                <p className="font-semibold">Draft ready: {result.title}</p>
                <p className="mt-0.5">
                  {result.how === "no-ai" ? "Made from your approved form, no AI used." : result.how === "format" ? "Written from your approved format with the low-cost AI." : "Written fresh by the AI."}
                  {result.rewritten ? ` ${result.rewritten} sentence(s) were reworded so they do not repeat another company.` : ""}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link href={`/projects/${projectId}/documents/${result.id}`} className="btn-primary flex-1">Open and review</Link>
              {next && <button className="btn-secondary flex-1" onClick={next.open}>Next: {next.label}<Icon name="chevron" className="h-4 w-4" /></button>}
            </div>
            <button className="btn-ghost w-full" onClick={onClose}>Back to the list</button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {dt.mustInclude.length > 0 && (
                <details className="rounded-2xl bg-slate-50 p-3 text-sm">
                  <summary className="cursor-pointer font-semibold text-slate-700">What this document covers</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600">{dt.mustInclude.map((m) => <li key={m}>{m}</li>)}</ul>
                </details>
              )}

              <div>
                <p className="label">How to prepare it</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {([
                    ["auto", "Best option", chosen ? `Uses your format “${chosen.name}”` : "No saved format yet, so fresh"],
                    ["format", "My saved format", templates.length ? `${templates.length} saved for this document` : "None saved yet"],
                    ["fresh", "Write fresh", "Full AI, new structure"],
                  ] as const).map(([id, name, hint]) => (
                    <button key={id} type="button" disabled={id === "format" && !templates.length} onClick={() => setMode(id)}
                      className={`rounded-2xl p-3 text-left ring-1 transition disabled:opacity-40 ${mode === id ? "bg-brand-50 ring-2 ring-brand-500" : "bg-white ring-slate-200 hover:ring-slate-300"}`}>
                      <span className="block text-sm font-semibold">{name}</span>
                      <span className="block text-xs text-slate-500">{hint}</span>
                    </button>
                  ))}
                </div>
                {mode === "format" && templates.length > 0 && (
                  <select className="input mt-2" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                    {templates.map((t) => <option key={t.id} value={t.id}>{t.name}{t.consultant_id !== userId ? " (team)" : ""} · used {t.times_used}×</option>)}
                  </select>
                )}
                <p className="mt-2 text-xs text-slate-500">{costNote}</p>
              </div>

              {param && <ParamInputs compact projectId={projectId} milestone={milestone} parameterNo={param.no} />}
              {param && (
                <Link href={`/projects/${projectId}?tab=questionnaire&p=${param.no}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
                  Answer the {param.name} questionnaire (optional)<Icon name="chevron" className="h-4 w-4" />
                </Link>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Length</label>
                  <select className="input" value={length} onChange={(e) => setLength(e.target.value)}>
                    <option value="short">Short (about 1 page)</option><option value="standard">Standard (2–3 pages)</option><option value="detailed">Detailed (4–6 pages)</option>
                  </select>
                </div>
                <div>
                  <label className="label">Write as</label>
                  <select className="input" value={presentation} onChange={(e) => setPresentation(e.target.value)}>
                    {PRESENTATIONS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                {dt.shopFloor && (
                  <div>
                    <label className="label">Language for workers</label>
                    <select className="input" value={secondLanguage} onChange={(e) => setSecondLanguage(e.target.value as "" | "mr" | "hi")}>
                      <option value="">English only</option><option value="mr">English + मराठी</option><option value="hi">English + हिंदी</option>
                    </select>
                  </div>
                )}
                {!usesFormat && references.length > 0 && (
                  <div>
                    <label className="label">Start from</label>
                    <select className="input" value={referenceId} onChange={(e) => setReferenceId(e.target.value)}>
                      <option value="">Nothing (new)</option>
                      {references.map((r) => <option key={r.id} value={r.id}>Ideas from {r.company}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <div>
                <label className="label">Anything special for this document? (optional)</label>
                <textarea className="input min-h-20" value={instructions} onChange={(e) => setInstructions(e.target.value)}
                  placeholder={`e.g. mention the new paint booth; keep it very simple for ${msmeName}`} />
                <div className="mt-2"><VoiceInput projectId={projectId} onText={(t) => setInstructions((x) => (x ? x + " " : "") + t)} /></div>
              </div>
              {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
            </div>
            <div className="flex gap-2 border-t border-slate-100 p-4">
              <button className="btn-secondary" onClick={onClose}>Cancel</button>
              <button className="btn-primary flex-1" onClick={start}><Icon name="sparkles" className="h-4 w-4" />Prepare this document</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
