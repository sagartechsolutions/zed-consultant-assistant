"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import { VoiceInput } from "./VoiceInput";

type Msg = { role: "user" | "assistant"; content: string };

/** ZED helper on every screen. Knows the current MSME when opened inside a project. */
export function AssistantChat() {
  const params = useParams<{ id?: string }>();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  async function send() {
    const question = q.trim(); if (!question) return;
    setQ(""); setBusy(true);
    const history = msgs;
    setMsgs([...history, { role: "user", content: question }]);
    try {
      const res = await fetch("/api/ai/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, history, projectId: params?.id }) });
      const j = await res.json();
      setMsgs((m) => [...m, { role: "assistant", content: res.ok ? j.answer : `Sorry: ${j.error}` }]);
    } finally { setBusy(false); }
  }

  return (
    <div className="no-print">
      {!open && (
        <button onClick={() => setOpen(true)} className="fixed bottom-4 right-4 z-40 rounded-full bg-brand-600 px-5 py-3 font-semibold text-white shadow-lg hover:bg-brand-700">
          💬 Ask ZED assistant
        </button>
      )}
      {open && (
        <div className="fixed inset-x-2 bottom-2 z-40 flex max-h-[80vh] flex-col rounded-2xl bg-white shadow-2xl ring-1 ring-gray-200 sm:inset-x-auto sm:right-4 sm:w-[400px]">
          <div className="flex items-center justify-between border-b border-gray-100 p-3">
            <p className="font-semibold">ZED assistant</p>
            <button onClick={() => setOpen(false)} className="px-2 text-gray-500">✕</button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3 text-sm">
            {!msgs.length && <p className="text-gray-500">Ask anything about ZED, parameters, documents or this MSME. English or Marathi.</p>}
            {msgs.map((m, i) => (
              <div key={i} className={`whitespace-pre-wrap rounded-xl p-2.5 ${m.role === "user" ? "ml-8 bg-brand-50" : "mr-8 bg-gray-50"}`}>{m.content}</div>
            ))}
            {busy && <p className="text-gray-400">Thinking…</p>}
          </div>
          <div className="space-y-2 border-t border-gray-100 p-3">
            <div className="flex gap-2">
              <input className="input" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Type your question" />
              <button className="btn-primary" onClick={send} disabled={busy}>Send</button>
            </div>
            <VoiceInput compact projectId={params?.id} onText={(t) => setQ((x) => (x ? x + " " : "") + t)} />
          </div>
        </div>
      )}
    </div>
  );
}
