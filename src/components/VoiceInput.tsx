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
export function VoiceInput({ onText, projectId, label }: { onText: (english: string) => void; projectId?: string; compact?: boolean; label?: string }) {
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
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText.current += res[0].transcript + " ";
        else live += res[0].transcript;
      }
      setInterim(finalText.current + live);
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
    setBusy(true);
    try {
      const res = await fetch("/api/ai/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, projectId }) });
      const j = await res.json();
      onText(j.text ?? text);
    } finally { setBusy(false); }
  }

  if (!supported) return <p className="text-xs text-gray-500">Voice input works in Chrome and on Android.</p>;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select className="rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm" value={lang} onChange={(e) => setLang(e.target.value as "en-IN" | "mr-IN")} disabled={listening}>
        <option value="en-IN">English</option>
        <option value="mr-IN">मराठी</option>
      </select>
      {!listening ? (
        <button type="button" className="btn-secondary" onClick={start} disabled={busy}>
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> {busy ? "Converting…" : label ?? "Speak"}
        </button>
      ) : (
        <button type="button" className="btn bg-red-600 text-white hover:bg-red-700" onClick={stop}>
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-white" /> Stop
        </button>
      )}
      {listening && interim && <span className="max-w-full truncate text-sm italic text-gray-500">{interim}</span>}
    </div>
  );
}
