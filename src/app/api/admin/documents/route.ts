import { requireAdminApi } from "@/lib/admin";
import { jsonError } from "@/lib/data";
import { addMilestone, safeName, zipResponse, zipStream } from "@/lib/export/zip";
import type { Milestone } from "@/lib/zed/types";

export const maxDuration = 300;

/**
 * GET [?final=1][&project=<id>…]
 * Every MSME's documents in one ZIP, folder-wise: MSME / Milestone / Parameter / document.docx,
 * plus each milestone's portal text. Admin only.
 */
export async function GET(req: Request) {
  try {
    const { supabase } = await requireAdminApi();
    const url = new URL(req.url);
    const finalOnly = url.searchParams.get("final") === "1";
    const only = url.searchParams.getAll("project");
    let q = supabase.from("projects").select("*").order("msme_name");
    if (only.length) q = q.in("id", only);
    const { data: projects, error } = await q;
    if (error) throw error;

    const stamp = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const top = `STS ZED documents ${stamp}${finalOnly ? " (final only)" : ""}`;
    const stream = zipStream(async (add) => {
      const names = new Map<string, number>();
      let total = 0;
      for (const p of projects ?? []) {
        // Two MSMEs with the same name get separate folders.
        const base = safeName(p.msme_name) || "MSME";
        const n = (names.get(base) ?? 0) + 1;
        names.set(base, n);
        const folder = n > 1 ? `${base} (${n})` : base;
        for (const m of ["M1", "M2", "M3"] as Milestone[]) {
          total += await addMilestone(supabase, p, m, finalOnly, `${top}/${folder}/${m}`, add);
        }
      }
      const enc = new TextEncoder();
      add(`${top}/About this download.txt`, enc.encode([
        `STS ZED Assistance: all documents, downloaded ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST.`,
        `${(projects ?? []).length} MSMEs, ${total} files.`,
        finalOnly ? "Only final documents are included." : "Final documents and drafts are included. Drafts have (DRAFT) in the file name.",
        "Folders: MSME / Milestone / Parameter. Each milestone also has its portal text as one Word file.",
      ].join("\r\n")));
    });
    return zipResponse(stream, `${top}.zip`);
  } catch (e) {
    return jsonError(e);
  }
}
