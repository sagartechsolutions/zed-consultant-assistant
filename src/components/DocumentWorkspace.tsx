"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { DocumentView } from "./DocumentView";
import { BlockEditor } from "./BlockEditor";
import { VoiceInput } from "./VoiceInput";
import { StyleSwatch } from "./StylePicker";
import { StatusChip } from "./ProjectWorkspace";
import { STYLES, styleById } from "@/lib/zed/styles";
import { CHART_VARIANTS, type ChartVariant } from "@/lib/render/svg";
import type { DocControl, DocumentContent } from "@/lib/zed/types";

interface Doc {
  id: string; title: string; status: "draft" | "final" | "archived"; archive_label: string | null; milestone: string;
  version: number; content: DocumentContent; style: string | null; letterhead: boolean | null;
}
interface Proj { id: string; msme_name: string; address: string | null; default_style: string; letterhead: boolean; letterheadUrl?: string | null; logoUrl?: string | null }

type Dialog = null | "format" | "finalize" | "delete1" | "delete2" | "deactivate";

export function DocumentWorkspace({ doc, project, control }: { doc: Doc; project: Proj; control: DocControl }) {
  const router = useRouter();
  const [content, setContent] = useState<DocumentContent>(doc.content);
  const [editing, setEditing] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [variant, setVariant] = useState<ChartVariant | undefined>();
  const draft = doc.status === "draft";
  const style = styleById(doc.style ?? project.default_style);
  const letterhead = doc.letterhead ?? project.letterhead;
  const hasVisual = content.blocks.some((b) => b.type === "orgchart");

  async function call(url: string, body: unknown, label: string) {
    setBusy(label); setErr(null);
    try {
      const res = await fetch(url, { method: url.endsWith(doc.id) ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      return j;
    } catch (e) { setErr((e as Error).message); return null; } finally { setBusy(null); }
  }

  const saveEdits = async () => {
    if (await call(`/api/documents/${doc.id}`, { content, title: content.title }, "Saving…")) { setEditing(false); router.refresh(); }
  };
  const askAi = async (preset?: string) => {
    const j = await call(`/api/documents/${doc.id}/revise`, { instruction: preset ?? instruction }, "Making the change…");
    if (j) { setContent(j.content); setInstruction(""); router.refresh(); }
  };
  const act = async (action: string) => {
    const j = await call(`/api/documents/${doc.id}`, { action }, "Working…");
    setDialog(null);
    if (!j) return;
    if (action === "new-version") router.push(`/projects/${project.id}/documents/${j.id}`);
    else if (action === "archive") router.push(`/projects/${project.id}`);
    else router.refresh();
  };
  const applyStyle = async (id: string, scope: "project" | "document") => {
    if (await call(`/api/projects/${project.id}/style`, { style: id, scope, documentId: doc.id }, "Applying format…")) { setDialog(null); router.refresh(); }
  };

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-2 py-4 sm:px-4">
      {/* toolbar */}
      <div className="no-print mb-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip status={doc.status} label={doc.archive_label} />
          <span className="text-sm text-gray-500">{doc.milestone} · version {doc.version}</span>
          <div className="ml-auto flex flex-wrap gap-2">
            {draft && !editing && <button className="btn-secondary" onClick={() => setEditing(true)}>✏️ Edit</button>}
            {draft && <button className="btn-secondary" onClick={() => setDialog("format")}>🎨 Format</button>}
            <a className="btn-secondary" href={`/api/documents/${doc.id}/docx${variant ? `?variant=${variant}` : ""}`}>⬇ Word</a>
            <button className="btn-secondary" onClick={() => window.print()}>🖨 Print / PDF</button>
            {draft && <button className="btn-primary" onClick={() => setDialog("finalize")}>Finalize</button>}
            {doc.status === "final" && <button className="btn-secondary" onClick={() => act("new-version")}>New version</button>}
            {draft && <button className="btn-danger" onClick={() => setDialog("delete1")}>Delete draft</button>}
            {doc.status === "final" && <button className="btn-danger" onClick={() => setDialog("deactivate")}>Deactivate</button>}
          </div>
        </div>

        {draft && !editing && (
          <div className="card flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
            <input className="input flex-1" value={instruction} onChange={(e) => setInstruction(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && instruction.trim()) askAi(); }}
              placeholder="Ask AI to change this document, e.g. “add forklift and crane hazards” or “make it shorter”" />
            <div className="flex gap-2">
              <VoiceInput compact onText={(t) => setInstruction((x) => (x ? x + " " : "") + t)} />
              <button className="btn-primary" onClick={() => askAi()} disabled={!instruction.trim() || !!busy}>Change</button>
            </div>
          </div>
        )}
        {draft && !editing && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-gray-500">Quick change:</span>
            {[
              ["Text form", "Rewrite this document in text form: headings, short paragraphs and numbered steps. Keep a table only where a form must be filled in by hand (records, checksheets). Keep all facts."],
              ["Table form", "Rewrite this document so that procedures, responsibilities and checks are in clear tables wherever that helps. Keep all facts."],
              ["Shorter", "Make this document about 30% shorter without losing any requirement or responsibility."],
              ["Simpler words", "Use very simple words that shop-floor workers understand. Keep all facts."],
            ].map(([label, text]) => (
              <button key={label} className="chip bg-white ring-1 ring-gray-300 hover:bg-gray-50" disabled={!!busy} onClick={() => askAi(text)}>{label}</button>
            ))}
          </div>
        )}
        {hasVisual && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-gray-500">Chart look:</span>
            {CHART_VARIANTS.map((v) => (
              <button key={v.id} onClick={() => setVariant(v.id)} className={`chip ${variant === v.id ? "bg-brand-600 text-white" : "bg-white ring-1 ring-gray-300"}`}>{v.name}</button>
            ))}
          </div>
        )}
        {busy && <p className="rounded-lg bg-brand-50 p-2 text-sm text-brand-700">{busy}</p>}
        {err && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
        {doc.status === "final" && <p className="rounded-lg bg-green-50 p-2 text-sm text-green-800">🔒 Finalized documents are locked and cannot be deleted. Use “New version” to make changes.</p>}
      </div>

      {editing ? (
        <BlockEditor content={content} onChange={setContent} onCancel={() => { setContent(doc.content); setEditing(false); }} onSave={saveEdits} />
      ) : (
        <DocumentView content={content} style={style} control={control} companyName={project.msme_name}
          companyAddress={project.address} letterhead={letterhead} draft={doc.status !== "final"} chartVariant={variant}
          letterheadUrl={project.letterheadUrl} logoUrl={project.logoUrl} />
      )}

      {dialog && (
        <div className="no-print fixed inset-0 z-30 grid place-items-center bg-black/40 p-3" onClick={() => setDialog(null)}>
          <div className="card max-h-[90vh] w-full max-w-xl overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
            {dialog === "format" && <FormatDialog current={style.id} onApply={applyStyle} />}
            {dialog === "finalize" && (
              <Confirm title="Finalize this document?" body="After finalizing, the document is locked. It cannot be edited or deleted. You can still download, print, or create a new version." yes="Finalize" onYes={() => act("finalize")} onNo={() => setDialog(null)} />
            )}
            {dialog === "delete1" && (
              <Confirm title="Delete this draft?" body="The draft will be moved to the Archive folder, labelled “Deleted draft”." yes="Yes, continue" danger onYes={() => setDialog("delete2")} onNo={() => setDialog(null)} />
            )}
            {dialog === "delete2" && (
              <Confirm title="Please confirm again" body={`Delete “${doc.title}” from ${doc.milestone}? It will no longer appear with the live documents.`} yes="Delete draft" danger onYes={() => act("archive")} onNo={() => setDialog(null)} />
            )}
            {dialog === "deactivate" && (
              <Confirm title="Deactivate this finalized document?" body="It stays saved and readable, but moves to the Archive folder labelled “Deactivated”, so it is not confused with current documents." yes="Deactivate" danger onYes={() => act("archive")} onNo={() => setDialog(null)} />
            )}
          </div>
        </div>
      )}
    </main>
  );
}

function Confirm({ title, body, yes, danger, onYes, onNo }: { title: string; body: string; yes: string; danger?: boolean; onYes: () => void; onNo: () => void }) {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="text-sm text-gray-600">{body}</p>
      <div className="flex justify-end gap-2">
        <button className="btn-secondary" onClick={onNo}>Cancel</button>
        <button className={danger ? "btn bg-red-600 text-white hover:bg-red-700" : "btn-primary"} onClick={onYes}>{yes}</button>
      </div>
    </div>
  );
}

function FormatDialog({ current, onApply }: { current: string; onApply: (id: string, scope: "project" | "document") => void }) {
  const [pick, setPick] = useState(current);
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Change format</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {STYLES.map((s) => <StyleSwatch key={s.id} s={s} active={pick === s.id} onClick={() => setPick(s.id)} />)}
      </div>
      <p className="text-sm font-medium">Apply this format to:</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button className="btn-secondary flex-1" onClick={() => onApply(pick, "document")}>Only this document</button>
        <button className="btn-primary flex-1" onClick={() => onApply(pick, "project")}>Whole project (all drafts)</button>
      </div>
    </div>
  );
}
