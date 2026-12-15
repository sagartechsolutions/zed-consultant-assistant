import { KPI_FIELDS, kpiValues } from "@/lib/zed/kpi";
import { requireUser, HttpError } from "@/lib/supabase/server";
import { jsonError, logUsage, projectContext } from "@/lib/data";
import { rewriteSentences, writePortalM1, writePortalMeetings, writePortalProgress } from "@/lib/ai/tasks";
import { MEETING_FIELDS, portalRequirements } from "@/lib/zed/portal";
import { fingerprintsOfTexts, replaceInText } from "@/lib/uniqueness";
import type { Milestone } from "@/lib/zed/types";

export const maxDuration = 300;

type Fields = Record<string, string | number>;

/**
 * POST { milestone, parameterNo } writes portal text for every requirement of one parameter.
 * POST { milestone, meetings: true } writes the meeting, training and closing text.
 * Optional { notes } are the consultant's site observations for this milestone; they are saved and reused.
 * The browser calls this once per parameter and shows progress.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase, user } = await requireUser();
    const body = await req.json() as { milestone: Milestone; parameterNo?: number; meetings?: boolean; notes?: string };
    if (!["M1", "M2", "M3"].includes(body.milestone)) throw new HttpError(400, "Unknown milestone.");
    const project = await projectContext(supabase, id, user.id);
    if (!project.understanding) throw new HttpError(409, "Confirm the company understanding first.");

    // Site notes for this milestone: save new ones, else reuse saved ones.
    if (typeof body.notes === "string") {
      await supabase.from("portal_entries").upsert(
        { project_id: id, milestone: body.milestone, ref: "notes", fields: { notes: body.notes } },
        { onConflict: "project_id,milestone,ref" },
      );
    }
    const { data: existing } = await supabase.from("portal_entries").select("ref, milestone, fields").eq("project_id", id);
    const entry = (m: string, ref: string) => existing?.find((e) => e.milestone === m && e.ref === ref)?.fields as Fields | undefined;
    // KPI numbers from "Basic Information", with the M1 baseline for M2/M3, as extra facts.
    const kNow = kpiValues(entry(body.milestone, "basic-info"));
    const kBase = body.milestone === "M1" ? {} : kpiValues(entry("M1", "basic-info"));
    const kpiLines = KPI_FIELDS.filter((f) => kNow[f.key] !== undefined || kBase[f.key] !== undefined).map((f) =>
      `${f.label}: ${kBase[f.key] !== undefined ? `M1 ${kBase[f.key]} → ` : ""}${kNow[f.key] ?? "not given"} ${f.unit ?? ""}`.trim());
    const notesText = String(body.notes ?? entry(body.milestone, "notes")?.notes ?? "").trim();
    const siteNotes = [notesText, kpiLines.length ? `KPI numbers (${body.milestone}):\n${kpiLines.join("\n")}` : ""].filter(Boolean).join("\n\n") || undefined;

    let rows: { ref: string; parameter_no: number | null; fields: Fields }[] = [];

    if (body.meetings) {
      const out = await writePortalMeetings({ project, milestone: body.milestone, fields: MEETING_FIELDS[body.milestone], siteNotes });
      await logUsage(supabase, user.id, id, out.usage);
      rows = [{ ref: "meetings", parameter_no: null, fields: out.fields }];
    } else {
      const group = portalRequirements(project.targetLevel).find((g) => g.parameter.no === body.parameterNo);
      if (!group) throw new HttpError(400, "This parameter is not part of the target level.");
      const param = { no: group.parameter.no, name: group.parameter.name };
      // The consultant's own observations and opinion for this parameter come first; the AI polishes them.
      const obs = (entry(body.milestone, `obs-${param.no}`) ?? {}) as { observations?: string; opinion?: string };
      const paramNotes = [
        obs.observations?.trim() && `Consultant's observations for parameter ${param.no} (main facts, use them exactly):\n${obs.observations.trim()}`,
        obs.opinion?.trim() && `Consultant's opinion and wishes for parameter ${param.no} (follow them, e.g. conformance, actions, tone):\n${obs.opinion.trim()}`,
      ].filter(Boolean).join("\n\n");
      const notesForParam = [paramNotes, siteNotes].filter(Boolean).join("\n\n") || undefined;

      if (body.milestone === "M1") {
        const out = await writePortalM1({ project, parameter: param, requirements: group.requirements, siteNotes: notesForParam });
        await logUsage(supabase, user.id, id, out.usage);
        rows = out.items.map(({ no, ...fields }) => ({ ref: no, parameter_no: param.no, fields }));
      } else {
        const { data: docs } = await supabase.from("documents").select("title, status")
          .eq("project_id", id).eq("parameter", group.parameter.id).neq("status", "archived");
        const out = await writePortalProgress({
          project, milestone: body.milestone, parameter: param, siteNotes: notesForParam,
          documents: docs ?? [],
          requirements: group.requirements.map((r) => ({
            ...r,
            planned: entry("M1", r.no)?.plannedActivities as string | undefined,
            earlier: body.milestone === "M3" ? (entry("M2", r.no)?.remarks as string | undefined) : undefined,
          })),
        });
        await logUsage(supabase, user.id, id, out.usage);
        rows = out.items.map(({ no, ...fields }) => ({ ref: no, parameter_no: param.no, fields }));
      }
    }

    // Uniqueness across the consultant's other companies: rewrite only repeated sentences.
    const textOf = (f: Fields) => Object.values(f).filter((v): v is string => typeof v === "string");
    const names = [project.msmeName];
    const prints = fingerprintsOfTexts(rows.flatMap((r) => textOf(r.fields)), names);
    let repeated = 0;
    if (prints.size) {
      const { data: hits } = await supabase.from("sentence_fingerprints").select("hash")
        .in("hash", [...prints.keys()]).neq("project_id", id);
      const flagged = [...new Set((hits ?? []).map((h) => String(h.hash)))].map((h) => prints.get(h)!).filter(Boolean);
      repeated = flagged.length;
      if (flagged.length) {
        const rw = await rewriteSentences({ msmeName: project.msmeName, sentences: flagged });
        await logUsage(supabase, user.id, id, rw.usage);
        const map = new Map(flagged.map((s, i) => [s, rw.rewrites[i]]));
        rows = rows.map((r) => ({
          ...r,
          fields: Object.fromEntries(Object.entries(r.fields).map(([k, v]) => [k, typeof v === "string" ? replaceInText(v, map) : v])),
        }));
      }
    }

    const { data: saved, error } = await supabase.from("portal_entries")
      .upsert(rows.map((r) => ({ ...r, project_id: id, milestone: body.milestone, copied: {} })), { onConflict: "project_id,milestone,ref" })
      .select("id, ref, fields");
    if (error) throw error;

    // Refresh fingerprints for the saved entries.
    const ids = (saved ?? []).map((s) => s.id);
    if (ids.length) {
      await supabase.from("sentence_fingerprints").delete().in("portal_entry_id", ids);
      const fpRows = (saved ?? []).flatMap((s) =>
        [...fingerprintsOfTexts(textOf(s.fields as Fields), names).keys()].map((hash) => ({ hash, project_id: id, portal_entry_id: s.id })));
      if (fpRows.length) await supabase.from("sentence_fingerprints").insert(fpRows);
    }

    return Response.json({ entries: saved, rewrittenForUniqueness: repeated });
  } catch (e) {
    return jsonError(e);
  }
}
