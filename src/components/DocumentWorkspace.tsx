"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { DocumentView } from "./DocumentView";
import { BlockEditor } from "./BlockEditor";
import { VoiceInput } from "./VoiceInput";
import { StyleSwatch } from "./StylePicker";
import { StatusChip } from "./ProjectWorkspace";
import { STYLES, styleById } from "@/lib/zed/styles";
import { skeletonOf, isFillInForm } from "@/lib/zed/skeleton";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { Icon } from "./Icon";
import { DocDatesSheet } from "./DocDates";
import Link from "next/link";
import { CHART_VARIANTS, type ChartVariant } from "@/lib/render/svg";
import type { DocControl, DocumentContent } from "@/lib/zed/types";

interface Doc {
  id: string; title: string; doc_type: string; length: string | null; status: "draft" | "final" | "archived"; archive_label: string | null; milestone: string;
  version: number; content: DocumentContent; style: string | null; letterhead: boolean | null; control?: unknown;
}
interface Proj { id: string; msme_name: string; address: string | null; default_style: string; default_presentation: string | null; letterhead: boolean; letterheadUrl?: string | null; logoUrl?: string | null }

type Dialog = null | "format" | "finalize" | "delete1" | "delete2" | "deactivate" | "save-format" | "dates";

export function DocumentWorkspace({ doc, project, control, canFinalize, userId, savedFormat }: { doc: Doc; project: Proj; control: DocControl; canFinalize: boolean; userId: string; savedFormat: string | null }) {
  const router = useRouter();
  const [content, setContent] = useState<DocumentContent>(doc.content);
  const [editing, setEditing] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [variant, setVariant] = useState<ChartVariant | undefined>();
  const [formatSaved, setFormatSaved] = useState<string | null>(savedFormat);
  const [justFinalized, setJustFinalized] = useState(false);
  const nextHref = `/projects/${project.id}?tab=documents&prepare=next&m=${doc.milestone}`;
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
    else if (action === "archive") router.push(`/projects/${project.id}?tab=documents`);
    else { if (action === "finalize") setJustFinalized(true); router.refresh(); }
  };
  const applyStyle = async (id: string, scope: "project" | "document") => {
    if (await call(`/api/projects/${project.id}/style`, { style: id, scope, documentId: doc.id }, "Applying format…")) { setDialog(null); router.refresh(); }
  };

  return (
    <main className="print-reset mx-auto w-full max-w-7xl flex-1 px-2 py-4 sm:px-4 lg:px-8">
      {/* toolbar */}
      <div className="no-print mb-4 space-y-3">
        <div className="card flex flex-wrap items-center gap-2 p-3">
          <StatusChip status={doc.status} label={doc.archive_label} />
          <span className="text-sm text-slate-500">{doc.milestone} · v{doc.version}</span>
          {formatSaved && <span className="chip bg-violet-50 text-violet-700"><Icon name="layers" className="h-3 w-3" />{formatSaved}</span>}
          <div className="ml-auto flex flex-wrap gap-2">
            {draft && !editing && <button className="btn-secondary px-3 py-2" onClick={() => setEditing(true)}><Icon name="edit" className="h-4 w-4" />Edit</button>}
            {draft && <button className="btn-secondary px-3 py-2" onClick={() => setDialog("format")}><Icon name="palette" className="h-4 w-4" />Look</button>}
            {doc.status !== "archived" && <button className="btn-secondary px-3 py-2" onClick={() => setDialog("dates")}><Icon name="calendar" className="h-4 w-4" />Dates</button>}
            <a className="btn-secondary px-3 py-2" href={`/api/documents/${doc.id}/docx${variant ? `?variant=${variant}` : ""}`}><Icon name="download" className="h-4 w-4" />Word</a>
            <button className="btn-secondary px-3 py-2" onClick={() => window.print()}><Icon name="printer" className="h-4 w-4" />Print / PDF</button>
            {doc.status !== "archived" && <button className="btn-secondary px-3 py-2" onClick={() => setDialog("save-format")}><Icon name="layers" className="h-4 w-4" />{formatSaved ? "Update format" : "Save as my format"}</button>}
            {draft && canFinalize && <button className="btn-primary px-3 py-2" onClick={() => setDialog("finalize")}><Icon name="lock" className="h-4 w-4" />Finalize</button>}
            {doc.status === "final" && canFinalize && <button className="btn-secondary px-3 py-2" onClick={() => act("new-version")}>New version</button>}
            {draft && <button className="btn-danger px-3 py-2" onClick={() => setDialog("delete1")}><Icon name="trash" className="h-4 w-4" /><span className="hidden sm:inline">Delete draft</span></button>}
            {doc.status === "final" && canFinalize && <button className="btn-danger px-3 py-2" onClick={() => setDialog("deactivate")}>Deactivate</button>}
          </div>
        </div>
        {(justFinalized || (doc.status === "final" && !formatSaved)) && doc.status === "final" && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-100">
            <Icon name="lock" className="h-5 w-5" />
            <span className="min-w-0 flex-1">Finalized and locked. {!formatSaved && "Like this format? Save it, and the next MSME gets the same format with its own data, with little or no AI."}</span>
            {!formatSaved && <button className="btn-secondary px-3 py-2" onClick={() => setDialog("save-format")}>Save as my format</button>}
            <Link className="btn-primary px-3 py-2" href={nextHref}>Next document<Icon name="chevron" className="h-4 w-4" /></Link>
          </div>
        )}
        {draft && !canFinalize && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-800">You can edit this draft. Your consultant reviews and finalizes it.</p>}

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
            <span className="text-slate-500">Quick change:</span>
            {[
              ["Text form", "Rewrite this document in text form: headings, short paragraphs and numbered steps. Keep a table only where a form must be filled in by hand (records, checksheets). Keep all facts."],
              ["Table form", "Rewrite this document so that procedures, responsibilities and checks are in clear tables wherever that helps. Keep all facts."],
              ["Shorter", "Make this document about 30% shorter without losing any requirement or responsibility."],
              ["Simpler words", "Use very simple words that shop-floor workers understand. Keep all facts."],
            ].map(([label, text]) => (
              <button key={label} className="chip bg-white ring-1 ring-slate-300 hover:bg-slate-50" disabled={!!busy} onClick={() => askAi(text)}>{label}</button>
            ))}
          </div>
        )}
        {hasVisual && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-500">Chart look:</span>
            {CHART_VARIANTS.map((v) => (
              <button key={v.id} onClick={() => setVariant(v.id)} className={`chip ${variant === v.id ? "bg-brand-600 text-white" : "bg-white ring-1 ring-slate-300"}`}>{v.name}</button>
            ))}
          </div>
        )}
        {busy && <p className="rounded-lg bg-brand-50 p-2 text-sm text-brand-700">{busy}</p>}
        {err && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
      </div>

      {editing ? (
        <BlockEditor content={content} onChange={setContent} onCancel={() => { setContent(doc.content); setEditing(false); }} onSave={saveEdits} />
      ) : (
        <div className="doc-scroll print-reset"><DocumentView content={content} style={style} control={control} companyName={project.msme_name}
          companyAddress={project.address} letterhead={letterhead} draft={doc.status !== "final"} chartVariant={variant}
          letterheadUrl={project.letterheadUrl} logoUrl={project.logoUrl} /></div>
      )}

      {dialog === "dates" && <DocDatesSheet docId={doc.id} raw={doc.control} control={control} onClose={() => setDialog(null)} />}
      {dialog && dialog !== "dates" && (
        <div className="no-print fixed inset-0 z-30 grid place-items-center bg-black/40 p-3" onClick={() => setDialog(null)}>
          <div className="card max-h-[90vh] w-full max-w-xl overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
            {dialog === "format" && <FormatDialog current={style.id} onApply={applyStyle} />}
            {dialog === "save-format" && (
              <SaveFormatDialog doc={doc} content={content} project={project} styleId={style.id} letterhead={letterhead} userId={userId}
                onDone={(name) => { setFormatSaved(name); setDialog(null); }} onCancel={() => setDialog(null)} />
            )}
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
      <p className="text-sm text-slate-600">{body}</p>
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

function SaveFormatDialog({ doc, content, project, styleId, letterhead, userId, onDone, onCancel }: {
  doc: Doc; content: DocumentContent; project: Proj; styleId: string; letterhead: boolean; userId: string;
  onDone: (name: string) => void; onCancel: () => void;
}) {
  const baseTitle = content.title.replace(new RegExp(project.msme_name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "").replace(/\s+–\s*[^–]*$/, "").trim() || doc.title;
  const [name, setName] = useState(baseTitle);
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const form = isFillInForm(content);

  async function save() {
    setBusy(true); setErr(null);
    const sb = supabaseBrowser();
    const row = {
      consultant_id: userId, doc_type: doc.doc_type, name: name.trim() || baseTitle, style_id: styleId,
      presentation: project.default_presentation ?? "auto", length: doc.length ?? "standard", letterhead,
      skeleton: skeletonOf(content, project.msme_name), shared, source_document_id: doc.id,
    };
    const { data: existing } = await sb.from("format_templates").select("id").eq("consultant_id", userId).eq("doc_type", doc.doc_type).eq("name", row.name).maybeSingle();
    const { error } = existing
      ? await sb.from("format_templates").update(row).eq("id", existing.id)
      : await sb.from("format_templates").insert(row);
    setBusy(false);
    if (error) return setErr(error.message);
    onDone(row.name);
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Save as my format</h3>
      <p className="text-sm text-slate-600">
        Saves the <b>look</b> ({STYLES.find((s) => s.id === styleId)?.name}) and the <b>structure</b> (headings, order, table columns) of this document.
        No data of {project.msme_name} is kept. For the next MSME, this document is made in the same format with that company’s own data
        {form ? ": this is a fill-in form, so no AI is needed at all." : ", using the low-cost AI."}
      </p>
      <div><label className="label">Format name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={shared} onChange={(e) => setShared(e.target.checked)} />Share with all consultants of the team</label>
      {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
      <div className="flex justify-end gap-2"><button className="btn-secondary" onClick={onCancel}>Cancel</button><button className="btn-primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save format"}</button></div>
    </div>
  );
}
