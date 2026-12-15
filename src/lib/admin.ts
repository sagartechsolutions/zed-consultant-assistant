import { redirect } from "next/navigation";
import { HttpError, getMe, requireMe } from "@/lib/supabase/server";

/** For admin pages: the signed-in admin, or back to the home page. */
export async function requireAdmin() {
  const { supabase, me } = await requireMe();
  if (me.role !== "admin" || !me.is_active) redirect("/");
  return { supabase, me };
}

/** For admin API routes: the signed-in admin, or a 403 error. */
export async function requireAdminApi() {
  const { supabase, me } = await getMe();
  if (!me) throw new HttpError(401, "Please sign in again.");
  if (me.role !== "admin" || !me.is_active) throw new HttpError(403, "Only an admin can download this.");
  return { supabase, me };
}

/** US$ per million tokens: input, output, cache read. */
const PRICE: Record<string, [number, number, number]> = {
  "claude-sonnet-5-5": [2, 10, 0.1],
  "claude-haiku-5-5": [0.1, 0.5, 0.01],
  "claude-opus-5-5": [4, 20, 0.2],
  "claude-sonnet-5": [2, 10, 0.2],
};

/** Approximate cost in US$ of one AI call. Unknown models are priced like Sonnet. */
export function costUsd(model: string | null, input: number, output: number, cacheRead = 0) {
  const p = PRICE[model ?? ""] ?? PRICE["claude-sonnet-5-5"];
  return (input * p[0] + output * p[1] + cacheRead * p[2]) / 1_000_000;
}

export function usd(n: number) {
  return n < 0.01 && n > 0 ? "< $0.01" : `$${n.toFixed(2)}`;
}
