"use client";
import { useParams, usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, LogoMark } from "./Icon";
import { VoiceInput } from "./VoiceInput";

type Msg = { role: "user" | "assistant"; content: string };
const KEY = "sts-chat-v1";

const GENERAL = [
  "What does a Silver MSME need for parameter 9 (Process control)?",
  "What evidence should I upload for M2 and M3?",
  "Write a 5-minute toolbox talk on using PPE",
  "5S म्हणजे काय? सोप्या भाषेत सांगा",
];
const FOR_MSME = [
  "What are this MSME's biggest gaps for ZED?",
  "Suggest a technology intervention for this company",
  "Which KPIs should this company track every month?",
  "Explain the HIRA for their main process in simple words",
];

/** STS ZED Assistance: the helper on every screen. Inside an MSME it also knows that company. */
export function AssistantChat() {
  const params = useParams<{ id?: string }>();
  const path = usePathname();
  const projectId = path.startsWith("/projects/") && params?.id && params.id !== "new" ? params.id : undefined;
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  // Keep the chat across pages and reloads on this device.
  useEffect(() => {
    (async () => {
      try { const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]"); if (Array.isArray(saved)) setMsgs(saved.slice(-40)); } catch { /* ignore */ }
    })();
  }, []);
  useEffect(() => { if (!busy) localStorage.setItem(KEY, JSON.stringify(msgs.slice(-40))); }, [msgs, busy]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function send(text?: string) {
    const question = (text ?? q).trim();
    if (!question || busy) return;
    if (!navigator.onLine) { setMsgs((m) => [...m, { role: "user", content: question }, { role: "assistant", content: "You are offline. The assistant needs internet; please try again when you are connected." }]); setQ(""); return; }
    setQ(""); setVoice(false); setBusy(true);
    const history = msgs.filter((m) => !m.content.startsWith("⚠️"));
    setMsgs([...msgs, { role: "user", content: question }, { role: "assistant", content: "" }]);
    const ctrl = new AbortController(); abort.current = ctrl;
    try {
      const res = await fetch("/api/ai/ask", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl.signal,
        body: JSON.stringify({ question, history, projectId }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "The assistant could not answer.");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = dec.decode(value, { stream: true });
        setMsgs((m) => { const c = [...m]; c[c.length - 1] = { role: "assistant", content: c[c.length - 1].content + chunk }; return c; });
      }
    } catch (e) {
      const stopped = ctrl.signal.aborted;
      setMsgs((m) => {
        const c = [...m]; const last = c[c.length - 1];
        c[c.length - 1] = { role: "assistant", content: stopped ? `${last.content}${last.content ? "\n\n" : ""}(Stopped)` : `⚠️ ${e instanceof Error ? e.message : "Something went wrong."}` };
        return c;
      });
    } finally { setBusy(false); abort.current = null; }
  }

  async function copy(i: number) {
    try { await navigator.clipboard.writeText(msgs[i].content); setCopied(i); setTimeout(() => setCopied(null), 1500); } catch { /* ignore */ }
  }

  const suggestions = projectId ? [...FOR_MSME.slice(0, 3), GENERAL[0]] : GENERAL;

  return (
    <div className="no-print">
      {!open && (
        <button onClick={() => setOpen(true)} aria-label="Open STS ZED Assistance"
          className="fixed right-4 z-30 flex items-center gap-2 rounded-full bg-ink py-2.5 pl-2.5 pr-4 text-sm font-semibold text-white shadow-lg shadow-slate-900/20 transition hover:-translate-y-0.5 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6 lg:right-6">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700"><Icon name="sparkles" className="h-4 w-4" /></span>
          <span className="hidden sm:inline">Ask STS ZED Assistance</span><span className="sm:hidden">Ask</span>
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-50 flex flex-col bg-white sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[420px] sm:rounded-3xl sm:shadow-2xl sm:ring-1 sm:ring-slate-200"
          role="dialog" aria-label="STS ZED Assistance">
          <header className="flex items-center gap-3 border-b border-slate-100 px-4 pb-3 pt-[max(.75rem,env(safe-area-inset-top))]">
            <LogoMark className="h-9 w-9" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-tight">STS ZED Assistance</p>
              <p className="truncate text-xs text-slate-500">{projectId ? "Knows this MSME's profile" : "ZED, parameters, documents"} · English, मराठी, हिंदी</p>
            </div>
            {!!msgs.length && <button className="btn-ghost px-2 text-xs" onClick={() => { abort.current?.abort(); setMsgs([]); }} disabled={busy} title="Start a new chat"><Icon name="refresh" className="h-4 w-4" /><span className="hidden sm:inline">New</span></button>}
            <button className="btn-ghost p-2" onClick={() => setOpen(false)} aria-label="Close"><Icon name="x" className="h-5 w-5" /></button>
          </header>

          <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
            {!msgs.length && (
              <div className="space-y-4 pt-4">
                <div className="text-center">
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Icon name="sparkles" className="h-6 w-6" /></span>
                  <p className="mt-3 font-semibold">How can I help?</p>
                  <p className="text-sm text-slate-500">Ask about ZED rules, any parameter, documents, or {projectId ? "this company" : "an MSME"}. Type or speak.</p>
                </div>
                <div className="grid gap-2">
                  {suggestions.map((s) => (
                    <button key={s} onClick={() => send(s)} className="rounded-2xl bg-slate-50 px-4 py-3 text-left text-sm text-slate-700 ring-1 ring-slate-200/70 transition hover:bg-brand-50 hover:text-brand-800 hover:ring-brand-200">{s}</button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m, i) => m.role === "user" ? (
              <div key={i} className="ml-10 rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-sm text-white [overflow-wrap:anywhere] whitespace-pre-wrap">{m.content}</div>
            ) : (
              <div key={i} className="group mr-4">
                <div className="rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3 text-sm leading-relaxed text-slate-800 [overflow-wrap:anywhere]">
                  {m.content ? <Rich text={m.content} /> : <span className="inline-flex gap-1 py-1"><Dot d={0} /><Dot d={150} /><Dot d={300} /></span>}
                </div>
                {m.content && !(busy && i === msgs.length - 1) && (
                  <button onClick={() => copy(i)} className="mt-1 inline-flex items-center gap-1 px-1 text-xs text-slate-400 hover:text-slate-700">
                    <Icon name={copied === i ? "check" : "clipboard"} className="h-3.5 w-3.5" />{copied === i ? "Copied" : "Copy"}
                  </button>
                )}
              </div>
            ))}
            <div ref={end} />
          </div>

          <div className="safe-bottom border-t border-slate-100 bg-white px-3 pb-3 pt-2">
            {voice && <div className="mb-2 rounded-2xl bg-slate-50 p-2"><VoiceInput projectId={projectId} translate={false} label="Speak" onText={(t) => { setQ((x) => (x ? `${x} ` : "") + t); box.current?.focus(); }} /></div>}
            <div className="flex items-end gap-2 rounded-2xl bg-slate-50 p-1.5 ring-1 ring-slate-200 focus-within:ring-brand-300">
              <button type="button" onClick={() => setVoice((v) => !v)} className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${voice ? "bg-red-50 text-red-600" : "text-slate-500 hover:bg-white"}`} aria-label="Voice input">
                <Icon name="mic" className="h-5 w-5" />
              </button>
              <textarea ref={box} rows={1} value={q} placeholder="Ask anything…" aria-label="Your question"
                onChange={(e) => { setQ(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`; }}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
                className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-1 py-2 text-[16px] outline-none placeholder:text-slate-400 sm:text-sm" />
              {busy
                ? <button type="button" onClick={() => abort.current?.abort()} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-800 text-white" aria-label="Stop"><Icon name="stop" className="h-4 w-4" /></button>
                : <button type="button" onClick={() => send()} disabled={!q.trim()} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white disabled:opacity-40" aria-label="Send"><Icon name="send" className="h-4 w-4" /></button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Dot({ d }: { d: number }) {
  return <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${d}ms` }} />;
}

/** Tiny, safe renderer for the assistant's light markdown: paragraphs, - lists, 1. lists, **bold**. */
function Rich({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const L = list.ordered ? "ol" : "ul";
    out.push(<L key={out.length} className={`my-1.5 space-y-1 pl-5 ${list.ordered ? "list-decimal" : "list-disc"}`}>{list.items.map((t, i) => <li key={i}>{inline(t)}</li>)}</L>);
    list = null;
  };
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const num = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || num) {
      const ordered = !!num;
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; }
      list.items.push((bullet ?? num)![1]);
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const h = /^#{1,6}\s+(.*)$/.exec(line);
    out.push(h ? <p key={out.length} className="mt-2 font-semibold first:mt-0">{inline(h[1])}</p> : <p key={out.length} className="mt-2 first:mt-0">{inline(line)}</p>);
  }
  flush();
  return <>{out}</>;
}

function inline(t: string) {
  return t.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>);
}
