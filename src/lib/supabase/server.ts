import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const supabaseServer = cache(async () => {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // called from a Server Component; the proxy refreshes the session instead
          }
        },
      },
    },
  );
});

export type Role = "consultant" | "sme" | "admin";
export interface Me {
  id: string; full_name: string; email: string | null; organisation: string; phone: string;
  login_id: string | null; role: Role; is_active: boolean; is_owner: boolean; must_change_password: boolean;
}

/**
 * The signed-in person, read once per request (the layout, header and page share it).
 * getClaims verifies the session token locally, so no extra round trip to the auth server.
 */
export const getMe = cache(async (): Promise<{ supabase: Awaited<ReturnType<typeof supabaseServer>>; me: Me | null }> => {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return { supabase, me: null };
  const { data: me } = await supabase.from("consultants")
    .select("id, full_name, email, organisation, phone, login_id, role, is_active, is_owner, must_change_password")
    .eq("id", uid).maybeSingle();
  return { supabase, me: (me as Me | null) };
});

/** For pages: the signed-in, active person, or a redirect. */
export async function requireMe() {
  const { supabase, me } = await getMe();
  if (!me) redirect("/login");
  return { supabase, me };
}

/** Returns the signed-in user or throws a 401-style error for route handlers. */
export async function requireUser() {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) throw new HttpError(401, "Please sign in again.");
  return { supabase, user: { id } };
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
