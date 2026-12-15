"use client";
import { useRef, useState, useSyncExternalStore } from "react";

/* Minimal typing for the browser Speech Recognition API */
interface SR {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
  start(): void; stop(): void;
}
type SRCtor = new () => SR;

const noop = () => () => {};
function hasSpeech() {
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition);
}

/**
 * Dictation in English (en-IN) or Marathi (mr-IN), using the browser's own speech engine
 * (free, no tokens). Marathi text is converted to English on the server before saving.
 */
export function VoiceInput({ onText, projectId, label, translate = true }: { onText: (english: string) => void; projectId?: string; compact?: boolean; label?: string; translate?: boolean }) {
  const [lang, setLang] = useState<"en-IN" | "mr-IN">("en-IN");
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [busy, setBusy] = useState(false);
  const supported = useSyncExternalStore(noop, hasSpeech, () => true);
  const rec = useRef<SR | null>(null);
  const finalText = useRef("");

  function start() {
    const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = lang; r.continuous = true; r.interimResults = true;
    finalText.current = "";
    r.onresult = (e) => {
      // Rebuild from all results each time. Android Chrome repeats growing phrases, so a phrase that
      // starts with the previous one replaces it instead of being added twice.
      const finals: string[] = [];
      let live = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        const text = res[0].transcript.trim();
        if (!res.isFinal) { live = text; continue; }
        const prev = finals.at(-1);
        if (prev && text.toLowerCase().startsWith(prev.toLowerCase())) finals[finals.length - 1] = text;
        else if (text && text !== prev) finals.push(text);
      }
      finalText.current = finals.join(" ");
      setInterim([finalText.current, live].filter(Boolean).join(" "));
    };
    r.onerror = () => setListening(false);
    r.onend = () => setListening(false);
    rec.current = r;
    r.start();
    setListening(true);
  }

  async function stop() {
    rec.current?.stop();
    setListening(false);
    const text = (finalText.current || interim).trim();
    setInterim("");
    if (!text) return;
    if (!translate || lang === "en-IN") { onText(text); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/ai/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, projectId }) });
      const j = await res.json();
      onText(j.text ?? text);
    } finally { setBusy(false); }
  }

  if (!supported) return <p className="text-xs text-slate-500">Voice input works in Chrome and on Android phones.</p>;

  return (
    <div className="w-full space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
          {(["en-IN", "mr-IN"] as const).map((l) => (
            <button key={l} type="button" disabled={listening} onClick={() => setLang(l)}
              className={`rounded-lg px-2.5 py-1.5 ${lang === l ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>{l === "en-IN" ? "English" : "मराठी"}</button>
          ))}
        </div>
        {!listening ? (
          <button type="button" className="btn-secondary px-3 py-1.5" onClick={start} disabled={busy}>
            <span className="h-2.5 w-2.5 rounded-full bg-red-500" />{busy ? "Converting…" : label ?? "Speak"}
          </button>
        ) : (
          <button type="button" className="btn bg-red-600 px-3 py-1.5 text-white hover:bg-red-700" onClick={stop}>
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-white" />Stop and add
          </button>
        )}
      </div>
      {listening && (
        <p className="max-h-28 w-full overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-red-50/60 px-3 py-2 text-sm italic text-slate-600 [overflow-wrap:anywhere]">
          {interim || "Listening… speak now"}
        </p>
      )}
    </div>
  );
}
