import { Zip, ZipDeflate } from "fflate";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildDocx, CONTENT_WIDTH_PX } from "@/lib/export/docx";
import { projectImages } from "@/lib/export/images";
import { styleById } from "@/lib/zed/styles";
import { controlFor } from "@/lib/zed/control";
import { parameterById } from "@/lib/zed/catalogue";
import { MEETING_FIELDS, fieldsFor, portalRequirements } from "@/lib/zed/portal";
import { KPI_GROUPS, kpiValues } from "@/lib/zed/kpi";
import type { Block, DocumentContent, Milestone } from "@/lib/zed/types";

export const safeName = (s: string) => s.replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim().slice(0, 120);
const two = (n: number) => String(n).padStart(2, "0");

export type AddFile = (path: string, data: Uint8Array) => void;

/**
 * A ZIP written while it is being built, so large downloads (all MSMEs, full backup)
 * never sit whole in memory and are not cut off by the hosting size limit.
 */
export function zipStream(fill: (add: AddFile) => Promise<void>): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      const zip = new Zip((err, chunk, final) => {
        if (err) { controller.error(err); return; }
        controller.enqueue(chunk);
        if (final) controller.close();
      });
      const used = new Set<string>();
      const add: AddFile = (path, data) => {
        let p = path, n = 2;
        while (used.has(p)) p = path.replace(/(\.[a-z]+)$/i, ` (${n++})$1`);
        used.add(p);
        const f = new ZipDeflate(p, { level: 6 });
        zip.add(f);
        f.push(data, true);
      };
      fill(add).then(
        () => zip.end(),
        (e) => {
          console.error(e);
          add("DOWNLOAD NOT COMPLETE.txt", new TextEncoder().encode(`The download stopped early: ${e instanceof Error ? e.message : String(e)}\r\nPlease try again.`));
          zip.end();
        },
      );
    },
  });
}

export function zipResponse(stream: ReadableStream<Uint8Array>, name: string) {
  return new Response(stream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "no-store",
    },
  });
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Project = Record<string, any> & { id: string; msme_name: string; target_level: string };

/** How many files a milestone would give, to answer "nothing yet" before a download starts. */
export async function milestoneHasFiles(supabase: SupabaseClient, projectId: string, milestone: Milestone, finalOnly: boolean) {
  let q = supabase.from("documents").select("id", { count: "exact", head: true }).eq("project_id", projectId).eq("milestone", milestone);
  q = finalOnly ? q.eq("status", "final") : q.neq("status", "archived");
  const [{ count: docs }, { count: entries }] = await Promise.all([
    q,
    supabase.from("portal_entries").select("ref", { count: "exact", head: true }).eq("project_id", projectId).eq("milestone", milestone),
  ]);
  return (docs ?? 0) + (entries ?? 0) > 0;
}

/**
 * Adds one milestone of one MSME under `root`: every document as Word in one folder per parameter,
 * plus the portal text (and KPI numbers) as one Word file. Returns the number of files added.
 */
export async function addMilestone(supabase: SupabaseClient, project: Project, milestone: Milestone, finalOnly: boolean, root: string, add: AddFile) {
  let added = 0;
  let q = supabase.from("documents").select("*").eq("project_id", project.id).eq("milestone", milestone);
  q = finalOnly ? q.eq("status", "final") : q.neq("status", "archived");
  const { data: docs, error } = await q.order("created_at");
  if (error) throw error;

  const imagesByWidth = new Map<number, Awaited<ReturnType<typeof projectImages>>>();
  const imagesFor = async (w: number) => {
    if (!imagesByWidth.has(w)) imagesByWidth.set(w, await projectImages(supabase, { letterhead_path: project.letterhead_path, logo_path: project.logo_path }, w));
    return imagesByWidth.get(w)!;
  };

  for (const doc of docs ?? []) {
    const control = controlFor(doc, project as any);
    const param = doc.parameter ? parameterById(doc.parameter) : undefined;
    const folder = param ? safeName(`${two(param.no)} ${param.name}`) : "00 General";
    const buf = await buildDocx({
      ...(await imagesFor(CONTENT_WIDTH_PX[control.orientation])),
      content: doc.content,
      style: styleById(doc.style ?? project.default_style),
      control,
      companyName: project.msme_name,
      companyAddress: project.address ?? undefined,
      letterhead: doc.letterhead ?? project.letterhead,
      draft: doc.status !== "final",
    });
    const status = doc.status === "final" ? "" : " (DRAFT)";
    add(`${root}/${folder}/${safeName(`${control.docNo.split("/").pop()} ${doc.title}`)}${status}.docx`, new Uint8Array(buf));
    added++;
  }

  // Portal text for this milestone, in portal order.
  const { data: entries } = await supabase.from("portal_entries").select("ref, fields").eq("project_id", project.id).eq("milestone", milestone);
  const byRef = new Map((entries ?? []).map((e) => [e.ref, e.fields as Record<string, string | number>]));
  const blocks: Block[] = [];
  const fields = fieldsFor(milestone);
  for (const g of portalRequirements(project.target_level as any)) {
    const written = g.requirements.filter((r) => byRef.has(r.no));
    if (!written.length) continue;
    blocks.push({ type: "heading", level: 2, text: `${g.parameter.no}. ${g.parameter.name}` });
    for (const r of written) {
      const f = byRef.get(r.no)!;
      blocks.push({ type: "heading", level: 3, text: `${r.no} ${r.text}` });
      blocks.push({ type: "table", caption: "", columns: ["Field", "Text"], rows: fields.map((x) => [x.label, String(f[x.key] ?? "")]) });
    }
  }
  const meet = byRef.get("meetings");
  if (meet) {
    blocks.push({ type: "heading", level: 2, text: "Meetings, trainings and closing" });
    blocks.push({ type: "table", caption: "", columns: ["Field", "Text"], rows: MEETING_FIELDS[milestone].map((x) => [x.label, String(meet[x.key] ?? "")]) });
  }
  const kpi = kpiValues(byRef.get("basic-info"));
  if (Object.keys(kpi).length) {
    blocks.push({ type: "heading", level: 2, text: "Basic Information: KPI numbers" });
    blocks.push({
      type: "table", caption: "", columns: ["Area", "Indicator", "Unit", "Value"],
      rows: KPI_GROUPS.flatMap((g) => g.fields.filter((f) => kpi[f.key] !== undefined).map((f) => [g.title, f.label, f.unit ?? "", String(kpi[f.key])])),
    });
  }
  if (blocks.length) {
    const content: DocumentContent = { title: `${milestone} Portal Text`, blocks };
    const buf = await buildDocx({
      content, style: styleById(project.default_style), companyName: project.msme_name,
      companyAddress: project.address ?? undefined, letterhead: false, draft: false,
      control: { docNo: `${milestone} portal text`, issueDate: new Date().toLocaleDateString("en-IN"), revision: "-", revisionDate: "-", preparedBy: "", approvedBy: "", orientation: "portrait" },
    });
    add(`${root}/${milestone} portal text (for copying into the ZED portal).docx`, new Uint8Array(buf));
    added++;
  }
  return added;
}
