// Admin-only account management for STS ZED Assistance.
// Sign-up is closed in the database; logins exist only when an admin creates them here.
// Deployed with verify_jwt off: the caller is checked below with the auth server.
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND = Deno.env.get("RESEND_API_KEY");
const MAIL_FROM = Deno.env.get("MAIL_FROM");
const APP_URL = Deno.env.get("APP_URL") ?? "https://zedassist.sagartechsolutions.in";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

/** Readable temporary password, e.g. Zed-kmtq-4829 */
function tempPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyz";
  const r = crypto.getRandomValues(new Uint32Array(8));
  const word = Array.from(r.slice(0, 4), (x) => letters[x % letters.length]).join("");
  const num = Array.from(r.slice(4), (x) => String(x % 10)).join("");
  return `Zed-${word}-${num}`;
}

const ROLES = ["consultant", "sme", "admin"];
const ROLE_NAME: Record<string, string> = { consultant: "consultant", sme: "SME", admin: "admin" };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

/** Optional login ID: 3 to 30 letters, numbers, dots, dashes or underscores. Empty means none. */
function cleanLoginId(v: unknown): string | null | Error {
  const s = String(v ?? "").trim().toLowerCase();
  if (!s) return null;
  if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(s)) return new Error("Login ID: use 3 to 30 letters or numbers (dot, dash and underscore allowed), no spaces.");
  return s;
}

async function sendMail(to: string, name: string, password: string, role: string, loginId?: string | null) {
  if (!RESEND || !MAIL_FROM) return false;
  const html = `<p>Dear ${esc(name || "Sir/Madam")},</p>
<p>Your ${ROLE_NAME[role] ?? "consultant"} login for <b>STS ZED Assistance</b> is ready.</p>
<p>Website: <a href="${APP_URL}">${APP_URL}</a><br>Login email: <b>${esc(to)}</b>${loginId ? `<br>Login ID (can be used instead of the email): <b>${esc(loginId)}</b>` : ""}<br>Temporary password: <b>${esc(password)}</b></p>
<p>Please sign in and set your own password when asked.</p><p>Regards,<br>STS ZED Assistance</p>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: MAIL_FROM, to: [to], subject: "Your STS ZED Assistance login", html }),
  });
  return res.ok;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const caller = createClient(URL_, ANON, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await caller.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
    if (!user) return json({ error: "Please sign in again." }, 401);

    const admin = createClient(URL_, SERVICE, { auth: { persistSession: false } });
    const { data: me } = await admin.from("consultants").select("id, role, is_active, is_owner").eq("id", user.id).single();
    if (!me || me.role !== "admin" || !me.is_active) return json({ error: "Only an admin can manage logins." }, 403);

    const body = await req.json();
    const action = String(body.action ?? "");

    const target = async (id: string) => {
      const { data } = await admin.from("consultants").select("id, email, full_name, role, is_owner, login_id").eq("id", id).single();
      if (!data) throw new Error("Login not found.");
      return data;
    };

    if (action === "list") {
      const seen: Record<string, string | null> = {};
      for (let page = 1; page <= 20; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
        if (error) throw error;
        for (const u of data.users) seen[u.id] = u.last_sign_in_at ?? null;
        if (data.users.length < 200) break;
      }
      return json({ lastSignIn: seen, mail: Boolean(RESEND && MAIL_FROM) });
    }

    if (action === "create") {
      const email = String(body.email ?? "").trim().toLowerCase();
      const fullName = String(body.full_name ?? "").trim();
      const role = ROLES.includes(body.role) ? body.role : "consultant";
      const loginId = cleanLoginId(body.login_id);
      if (loginId instanceof Error) return json({ error: loginId.message }, 400);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Enter a valid email." }, 400);
      if (loginId) {
        const { data: taken } = await admin.from("consultants").select("id").eq("login_id", loginId).maybeSingle();
        if (taken) return json({ error: "This login ID is already used by someone else." }, 400);
      }
      if (!fullName) return json({ error: "Enter the person's name." }, 400);
      if (role === "admin" && !me.is_owner) return json({ error: "Only the main admin can create admins." }, 403);
      const password = String(body.password ?? "").length >= 8 ? String(body.password) : tempPassword();
      // The database accepts a new login only when its email is waiting in pending_logins.
      const { error: pendErr } = await admin.from("pending_logins")
        .upsert({ email, role, full_name: fullName, login_id: loginId, created_by: me.id, created_at: new Date().toISOString() });
      if (pendErr) throw pendErr;
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { full_name: fullName },
        app_metadata: { created_by_admin: "true", app_role: role },
      });
      if (error) {
        await admin.from("pending_logins").delete().eq("email", email);
        return json({ error: /already/i.test(error.message) ? "A login with this email already exists." : error.message }, 400);
      }
      const id = data.user!.id;
      await admin.from("consultants").update({
        phone: String(body.phone ?? ""), organisation: String(body.organisation ?? ""),
      }).eq("id", id);
      const projectIds: string[] = Array.isArray(body.project_ids) ? body.project_ids.map(String) : [];
      if (projectIds.length && role !== "admin") {
        await admin.from("project_members").upsert(projectIds.map((pid) => ({
          project_id: pid, consultant_id: id, added_by: me.id, member_role: role === "sme" ? "sme" : "consultant",
        })), { onConflict: "project_id,consultant_id", ignoreDuplicates: true });
      }
      const emailed = body.send_email === false ? false : await sendMail(email, fullName, password, role, loginId).catch(() => false);
      return json({ id, email, login_id: loginId, password, emailed });
    }

    if (action === "reset_password") {
      const t = await target(String(body.user_id));
      if (t.is_owner && !me.is_owner) return json({ error: "Only the main admin can change this password." }, 403);
      const password = String(body.password ?? "").length >= 8 ? String(body.password) : tempPassword();
      const { error } = await admin.auth.admin.updateUserById(t.id, { password });
      if (error) throw error;
      if (t.id !== me.id) await admin.from("consultants").update({ must_change_password: true }).eq("id", t.id);
      const emailed = body.send_email === false ? false : await sendMail(t.email, t.full_name, password, t.role, t.login_id).catch(() => false);
      return json({ email: t.email, login_id: t.login_id, password, emailed });
    }

    if (action === "set_active") {
      const t = await target(String(body.user_id));
      if (t.is_owner) return json({ error: "The main admin cannot be switched off." }, 400);
      if (t.role === "admin" && !me.is_owner) return json({ error: "Only the main admin can switch off an admin." }, 403);
      const active = Boolean(body.active);
      const { error } = await admin.from("consultants").update({ is_active: active }).eq("id", t.id);
      if (error) throw error;
      await admin.auth.admin.updateUserById(t.id, { ban_duration: active ? "none" : "876000h" });
      return json({ ok: true });
    }

    if (action === "set_role") {
      const t = await target(String(body.user_id));
      const role = String(body.role);
      if (!ROLES.includes(role)) return json({ error: "This role change is not allowed." }, 400);
      if (t.is_owner) return json({ error: "The main admin cannot be changed." }, 400);
      if ((role === "admin" || t.role === "admin") && !me.is_owner) return json({ error: "Only the main admin can make or remove admins." }, 403);
      const { error } = await admin.from("consultants").update({ role }).eq("id", t.id);
      if (error) throw error;
      // Keep the label on the MSME teams in step (consultant or SME).
      if (role !== "admin") await admin.from("project_members").update({ member_role: role }).eq("consultant_id", t.id);
      return json({ ok: true });
    }

    if (action === "update_profile") {
      const t = await target(String(body.user_id));
      if (t.is_owner && !me.is_owner) return json({ error: "Only the main admin can edit this account." }, 403);
      const patch: Record<string, string | null> = {};
      for (const k of ["full_name", "phone", "organisation"]) if (typeof body[k] === "string") patch[k] = body[k].trim();
      if ("login_id" in body) {
        const loginId = cleanLoginId(body.login_id);
        if (loginId instanceof Error) return json({ error: loginId.message }, 400);
        if (loginId && loginId !== (t.login_id ?? "").toLowerCase()) {
          const { data: taken } = await admin.from("consultants").select("id").eq("login_id", loginId).neq("id", t.id).maybeSingle();
          if (taken) return json({ error: "This login ID is already used by someone else." }, 400);
        }
        patch.login_id = loginId;
      }
      if (typeof body.email === "string" && body.email.trim().toLowerCase() !== t.email) {
        const email = body.email.trim().toLowerCase();
        const { error } = await admin.auth.admin.updateUserById(t.id, { email, email_confirm: true });
        if (error) return json({ error: error.message }, 400);
        patch.email = email;
      }
      const { error } = await admin.from("consultants").update(patch).eq("id", t.id);
      if (error) throw error;
      return json({ ok: true });
    }

    if (action === "delete") {
      const t = await target(String(body.user_id));
      if (t.is_owner || t.id === me.id) return json({ error: "This account cannot be deleted." }, 400);
      if (t.role === "admin" && !me.is_owner) return json({ error: "Only the main admin can delete an admin." }, 403);
      const { count } = await admin.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", t.id);
      if (count) return json({ error: `This login leads ${count} MSME project(s). Allot them to another consultant first, or switch the login off instead.` }, 400);
      const { error } = await admin.auth.admin.deleteUser(t.id);
      if (error) return json({ error: "This login has history (AI usage or documents), so it cannot be deleted. Switch it off instead." }, 400);
      return json({ ok: true });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Something went wrong." }, 500);
  }
});
