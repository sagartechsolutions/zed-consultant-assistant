// Sign in with a login ID instead of the email, for STS ZED Assistance.
// The ID is looked up here so emails are never exposed to the browser; the password is checked
// by the auth server exactly as for an email sign-in. Deployed with verify_jwt off (callers are not signed in yet).
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const WRONG = "Login ID or password is not correct.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Not allowed." }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const loginId = String(body.login_id ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(loginId) || !password) return json({ error: WRONG }, 400);

    const admin = createClient(URL_, SERVICE, { auth: { persistSession: false } });
    const { data: person } = await admin.from("consultants").select("email").eq("login_id", loginId).maybeSingle();
    if (!person?.email) {
      await new Promise((r) => setTimeout(r, 400 + Math.random() * 400));
      return json({ error: WRONG }, 400);
    }

    const anon = createClient(URL_, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await anon.auth.signInWithPassword({ email: person.email, password });
    if (error || !data.session) {
      if (error && /rate|too many/i.test(error.message)) return json({ error: "Too many tries. Please wait a few minutes and try again." }, 429);
      if (error && /banned/i.test(error.message)) return json({ error: "This login is switched off. Please contact your admin." }, 403);
      return json({ error: WRONG }, 400);
    }
    return json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
  } catch {
    return json({ error: "Could not sign in. Please try again." }, 500);
  }
});
