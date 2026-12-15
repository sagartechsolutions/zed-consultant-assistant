"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Icon } from "./Icon";
import { VoiceInput } from "./VoiceInput";
import { parametersFor } from "@/lib/zed/catalogue";
import { answeredCount, questionsFor } from "@/lib/zed/questions";
import { pendingValues, saveOrQueue } from "@/lib/offline";
import type { ProjectRow } from "./ProjectWorkspace";

type Answers = Record<string, string>;

/** Optional questions per parameter. Real facts here replace assumptions in every document and report. */
export function QuestionnaireTab({ project, answers }: { project: ProjectRow; answers: Record<number, Answers> }) {
  const params = parametersFor(project.target_level);
  const search = useSearchParams();
  const [active, setActive] = useState(() => Number(search.get("p")) || params[0].no);
  const [all, setAll] = useState<Record<number, Answers>>(answers);
  useEffect(() => {
    (async () => {
    const merged = { ...answers };
    for (const p of params) {
      const pending = pendingValues<{ answers: Answers }>(`answers:${project.id}:${p.no}`);
      if (pending) merged[p.no] = pending.answers;
    }
    setAll(merged);
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, project.id]);
  const p = params.find((x) => x.no === active) ?? params[0];

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <aside className="card h-fit overflow-hidden lg:sticky lg:top-20">
        <p className="border-b border-slate-100 p-4 text-sm text-slate-600">All questions are optional. Answer what you know; the rest is left general.</p>
        <ul className="scrollbar-none flex gap-1 overflow-x-auto p-2 lg:block lg:max-h-[65vh] lg:space-y-0.5 lg:overflow-y-auto">
          {params.map((x) => {
            const n = answeredCount(x.no, all[x.no]); const total = questionsFor(x.no).length;
            return (
              <li key={x.no} className="shrink-0">
                <button onClick={() => setActive(x.no)} className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm ${active === x.no ? "bg-brand-50 font-semibold text-brand-700" : "text-slate-600 hover:bg-slate-50"}`}>
                  <span className="w-5 text-xs text-slate-400">{x.no}</span>
                  <span className="flex-1 whitespace-nowrap lg:whitespace-normal">{x.name}</span>
                  <span className={`chip ${n === total ? "bg-emerald-100 text-emerald-700" : n ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-500"}`}>{n}/{total}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>
      <ParamQuestions key={p.no} projectId={project.id} no={p.no} name={p.name} initial={all[p.no] ?? {}}
        onSaved={(a) => setAll((x) => ({ ...x, [p.no]: a }))} next={params[params.indexOf(p) + 1]} goNext={(n) => setActive(n)} />
    </div>
  );
}

function ParamQuestions({ projectId, no, name, initial, onSaved, next, goNext }: {
  projectId: string; no: number; name: string; initial: Answers; onSaved: (a: Answers) => void;
  next?: { no: number; name: string }; goNext: (n: number) => void;
}) {
  const [a, setA] = useState<Answers>(initial);
  const [state, setState] = useState<string>("");
  const qs = questionsFor(no);

  async function save(next: Answers) {
    setState("Saving…");
    const r = await saveOrQueue({ key: `answers:${projectId}:${no}`, table: "param_answers", kind: "upsert", onConflict: "project_id,parameter_no", values: { project_id: projectId, parameter_no: no, answers: next } });
    setState(r === "saved" ? "Saved" : r === "queued" ? "Saved on this device · will sync" : `Not saved: ${r.error}`);
    if (r !== "queued" && typeof r === "object") return;
    onSaved(next);
  }
  const set = (id: string, v: string) => setA((x) => ({ ...x, [id]: v }));

  return (
    <section className="card space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="eyebrow">Parameter {no}</p><h2 className="text-lg font-bold">{name}</h2></div>
        <span className="text-xs text-slate-500">{state}</span>
      </div>
      <div className="space-y-4">
        {qs.map((q) => (
          <div key={q.id}>
            <label className="label">{q.q}</label>
            {q.type === "yesno" ? (
              <div className="flex flex-wrap gap-2">
                {["Yes", "Partly", "No"].map((o) => (
                  <button key={o} type="button" onClick={() => { const n = { ...a, [q.id]: a[q.id] === o ? "" : o }; setA(n); void save(n); }}
                    className={`rounded-xl px-4 py-2 text-sm font-semibold ring-1 ${a[q.id] === o ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-slate-700 ring-slate-200"}`}>{o}</button>
                ))}
              </div>
            ) : q.type === "long" ? (
              <>
                <textarea className="input min-h-20 [field-sizing:content]" value={a[q.id] ?? ""} placeholder={q.hint} onChange={(e) => set(q.id, e.target.value)} onBlur={() => save(a)} />
                <div className="mt-1.5"><VoiceInput projectId={projectId} label="Speak" onText={(t) => { const n = { ...a, [q.id]: (a[q.id] ? a[q.id] + " " : "") + t }; setA(n); void save(n); }} /></div>
              </>
            ) : (
              <input className="input" type={q.type === "date" ? "date" : "text"} inputMode={q.type === "number" ? "decimal" : undefined}
                value={a[q.id] ?? ""} placeholder={q.hint} onChange={(e) => set(q.id, e.target.value)} onBlur={() => save(a)} />
            )}
            {q.hint && q.type !== "text" && q.type !== "long" && <p className="mt-1 text-xs text-slate-500">{q.hint}</p>}
          </div>
        ))}
      </div>
      {next && <button className="btn-secondary w-full sm:w-auto" onClick={() => { void save(a); goNext(next.no); }}>Next: {next.name}<Icon name="chevron" className="h-4 w-4" /></button>}
    </section>
  );
}
