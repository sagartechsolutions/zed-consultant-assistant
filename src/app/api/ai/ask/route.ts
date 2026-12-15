import { HttpError, requireUser } from "@/lib/supabase/server";
import { jsonError, logUsage, projectContext } from "@/lib/data";
import { askAssistant } from "@/lib/ai/tasks";

export const maxDuration = 60;

/** POST { question, history, projectId? } → the answer as streamed plain text. */
export async function POST(req: Request) {
  let ctx: Awaited<ReturnType<typeof requireUser>>;
  let body: { question?: string; history?: unknown; projectId?: string };
  try {
    ctx = await requireUser();
    body = await req.json();
    if (!String(body.question ?? "").trim()) throw new HttpError(400, "Type a question first.");
  } catch (e) {
    return jsonError(e);
  }
  const { supabase, user } = ctx;
  const projectId = typeof body.projectId === "string" ? body.projectId : undefined;
  const enc = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const project = projectId ? await projectContext(supabase, projectId, user.id).catch(() => undefined) : undefined;
        const r = await askAssistant({
          question: String(body.question), history: Array.isArray(body.history) ? body.history : [], project,
          onText: (d) => controller.enqueue(enc.encode(d)), signal: req.signal,
        });
        await logUsage(supabase, user.id, projectId ?? null, r.usage);
      } catch (e) {
        if (!req.signal.aborted) controller.enqueue(enc.encode(`\n\n⚠️ ${e instanceof Error ? e.message : "Something went wrong."}`));
      } finally {
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}
