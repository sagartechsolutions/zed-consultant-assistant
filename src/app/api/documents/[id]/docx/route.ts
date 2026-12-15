import { requireUser, HttpError } from "@/lib/supabase/server";
import { jsonError } from "@/lib/data";
import { buildDocx, CONTENT_WIDTH_PX } from "@/lib/export/docx";
import { projectImages } from "@/lib/export/images";
import { styleById } from "@/lib/zed/styles";
import { controlFor } from "@/lib/zed/control";
import { CHART_VARIANTS, type ChartVariant } from "@/lib/render/svg";

export const maxDuration = 60;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireUser();
    const { data: doc } = await supabase.from("documents").select("*, projects(*)").eq("id", id).single();
    if (!doc) throw new HttpError(404, "Document not found.");
    const project = doc.projects;
    const control = controlFor(doc, project);
    const images = await projectImages(supabase, project, CONTENT_WIDTH_PX[control.orientation]);
    const buf = await buildDocx({
      ...images,
      content: doc.content,
      style: styleById(doc.style ?? project.default_style),
      control,
      companyName: project.msme_name,
      companyAddress: project.address ?? undefined,
      letterhead: doc.letterhead ?? project.letterhead,
      draft: doc.status !== "final",
      chartVariant: CHART_VARIANTS.find((v) => v.id === new URL(req.url).searchParams.get("variant"))?.id as ChartVariant | undefined,
    });
    const file = `${project.msme_name} - ${doc.milestone} - ${doc.title}.docx`.replace(/[\\/:*?"<>|]/g, "-");
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file)}`,
      },
    });
  } catch (e) {
    return jsonError(e);
  }
}
