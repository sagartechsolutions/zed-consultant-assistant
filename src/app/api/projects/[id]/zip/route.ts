import { zipSync } from "fflate";
import { requireUser, HttpError } from "@/lib/supabase/server";
import { jsonError } from "@/lib/data";
import { buildDocx, CONTENT_WIDTH_PX } from "@/lib/export/docx";
import { projectImages } from "@/lib/export/images";
import { styleById } from "@/lib/zed/styles";
import { controlFor } from "@/lib/zed/control";
import { parameterById } from "@/lib/zed/catalogue";
import { MEETING_FIELDS, fieldsFor, portalRequirements } from "@/lib/zed/portal";
import { KPI_GROUPS, kpiValues } from "@/lib/zed/kpi";
import type { Block, DocumentContent, Milestone } from "@/lib/zed/types";

export const maxDuration = 300;

const safe = (s: string) => s.replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim().slice(0, 120);
const two = (n: number) => String(n).padStart(2, "0");

/**
 * GET ?milestone=M1[&final=1]
 * One ZIP for a milestone: every document as Word, in one folder per parameter,
 * plus the portal text (and KPI numbers) as one Word file for reference.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const url = new URL(req.url);
    const milestone = (url.searchParams.get("milestone") ?? "").toUpperCase() as Milestone;
    if (!["M1", "M2", "M3"].includes(milestone)) throw new HttpError(400, "Choose M1, M2 or M3.");
    const finalOnly = url.searchParams.get("final") === "1";

    const { supabase } = await requireUser();
    const { data: project } = await supabase.from("projects").select("*").eq("id", id).single();
    if (!project) throw new HttpError(404, "Project not found.");

    let q = supabase.from("documents").select("*").eq("project_id", id).eq("milestone", milestone);
    q = finalOnly ? q.eq("status", "final") : q.neq("status", "archived");
    const { data: docs, error } = await q.order("created_at");
    if (error) throw error;

    const imagesByWidth = new Map<number, Awaited<ReturnType<typeof projectImages>>>();
    const imagesFor = async (w: number) => {
      if (!imagesByWidth.has(w)) imagesByWidth.set(w, await projectImages(supabase, project, w));
      return imagesByWidth.get(w)!;
    };

    const root = safe(`${project.msme_name} - ${milestone}`);
    const files: Record<string, Uint8Array> = {};
    const used = new Set<string>();
    const put = (path: string, data: Uint8Array) => {
      let p = path, n = 2;
      while (used.has(p)) p = path.replace(/\.docx$/, ` (${n++}).docx`);
      used.add(p); files[p] = data;
    };

    for (const doc of docs ?? []) {
      const control = controlFor(doc, project);
      const param = doc.parameter ? parameterById(doc.parameter) : undefined;
      const folder = param ? safe(`${two(param.no)} ${param.name}`) : "00 General";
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
      put(`${root}/${folder}/${safe(`${control.docNo.split("/").pop()} ${doc.title}`)}${status}.docx`, new Uint8Array(buf));
    }

    // Portal text for this milestone, in portal order.
    const { data: entries } = await supabase.from("portal_entries").select("ref, fields").eq("project_id", id).eq("milestone", milestone);
    const byRef = new Map((entries ?? []).map((e) => [e.ref, e.fields as Record<string, string | number>]));
    const blocks: Block[] = [];
    const fields = fieldsFor(milestone);
    for (const g of portalRequirements(project.target_level)) {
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
      put(`${root}/${milestone} portal text (for copying into the ZED portal).docx`, new Uint8Array(buf));
    }

    if (!Object.keys(files).length) throw new HttpError(404, `Nothing to download for ${milestone} yet.`);
    const zip = zipSync(files, { level: 6 });
    const name = `${root}${finalOnly ? " - final only" : ""}.zip`;
    return new Response(new Uint8Array(zip), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
      },
    });
  } catch (e) {
    return jsonError(e);
  }
}
