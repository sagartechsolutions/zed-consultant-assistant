"use client";

export type PrepareEvent =
  | { type: "stage"; stage: "preparing" | "writing" | "checking" | "saving"; label: string }
  | { type: "progress"; chars: number; heading?: string }
  | { type: "done"; id: string; title: string; rewritten: number; tokens: number; how: "no-ai" | "format" | "fresh" }
  | { type: "error"; error: string };

export interface PrepareRequest {
  docTypeId: string; milestone: "M2" | "M3"; mode?: "auto" | "fresh" | "format"; formatTemplateId?: string;
  length?: string; presentation?: string; instructions?: string; referenceDocumentId?: string; subject?: string; secondLanguage?: "mr" | "hi";
}

/** Prepares one document, calling onEvent for every progress line. Abort the signal to stop it. */
export async function prepareDocument(projectId: string, body: PrepareRequest, onEvent: (e: PrepareEvent) => void, signal?: AbortSignal) {
  if (!navigator.onLine) throw new Error("You are offline. Documents are written online; your inputs are saved and will sync.");
  const res = await fetch(`/api/projects/${projectId}/generate`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal,
  });
  if (!res.ok || !res.body) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.error ?? `The server answered ${res.status}.`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let done: Extract<PrepareEvent, { type: "done" }> | null = null;
  for (;;) {
    const { value, done: end } = await reader.read();
    if (end) break;
    buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const e = JSON.parse(line) as PrepareEvent;
      if (e.type === "error") throw new Error(e.error);
      if (e.type === "done") done = e;
      onEvent(e);
    }
  }
  if (!done) throw new Error("The connection closed before the document was saved. Please try again.");
  return done;
}
