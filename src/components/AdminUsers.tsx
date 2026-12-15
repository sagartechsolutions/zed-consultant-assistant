"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { adminCall } from "@/lib/supabase/browser";
import { Icon } from "./Icon";
import { Avatar } from "./Shell";
import { Sheet } from "./Sheet";

export type Role = "admin" | "consultant" | "sme";
export interface UserRow {
  id: string; full_name: string; email: string; login_id: string | null; phone: string | null; organisation: string | null;
  role: Role; is_active: boolean; is_owner: boolean; created_at: string; lead: number; linked: number;
}
export interface ProjectPick { id: string; msme_name: string }

const ROLE_LABEL: Record<Role, string> = { admin: "Admin", consultant: "Consultant", sme: "SME" };
const ROLE_TONE: Record<Role, string> = { admin: "bg-violet-50 text-violet-700", consultant: "bg-brand-50 text-brand-700", sme: "bg-accent-50 text-accent-600" };
type Filter = "all" | Role | "off";
const LOGIN_ID = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const LOGIN_ID_HELP = "Login ID: use 3 to 30 letters or numbers (dot, dash and underscore allowed), no spaces.";

type Dialog =
  | { kind: "new" }
  | { kind: "edit"; row: UserRow }
  | { kind: "confirm"; row: UserRow; action: "reset" | "off" | "on" | "admin" | "unadmin" | "delete" }
  | { kind: "creds"; name: string; email: string; loginId: string | null; phone: string; role: Role; password: string; emailed: boolean; title: string };

export function AdminUsers({ rows: initial, projects, myId, iAmOwner, openNew }: {
  rows: UserRow[]; projects: ProjectPick[]; myId: string; iAmOwner: boolean; openNew: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [seen, setSeen] = useState<Record<string, string | null>>({});
  const [mail, setMail] = useState<boolean | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(openNew ? { kind: "new" } : null);
  const [notice, setNotice] = useState("");

  // Take fresh rows from the server after a refresh.
  const [prev, setPrev] = useState(initial);
  if (prev !== initial) { setPrev(initial); setRows(initial); }
  useEffect(() => {
    (async () => {
      try {
        const r = await adminCall<{ lastSignIn: Record<string, string | null>; mail: boolean }>({ action: "list" });
        setSeen(r.lastSignIn); setMail(r.mail);
      } catch { setMail(false); }
    })();
  }, []);

  const counts = useMemo(() => ({
    all: rows.length,
    consultant: rows.filter((r) => r.is_active && r.role === "consultant").length,
    sme: rows.filter((r) => r.is_active && r.role === "sme").length,
    admin: rows.filter((r) => r.is_active && r.role === "admin").length,
    off: rows.filter((r) => !r.is_active).length,
  }), [rows]);

  const shown = rows.filter((r) => {
    if (filter === "off" ? r.is_active : filter !== "all" && (r.role !== filter || !r.is_active)) return false;
    const s = q.trim().toLowerCase();
    return !s || [r.full_name, r.email, r.login_id, r.organisation, r.phone].some((v) => (v ?? "").toLowerCase().includes(s));
  });

  const patch = (id: string, p: Partial<UserRow>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const done = (msg: string) => { setNotice(msg); setDialog(null); router.refresh(); setTimeout(() => setNotice(""), 5000); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search name, email, login ID…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn-primary" onClick={() => setDialog({ kind: "new" })}><Icon name="plus" className="h-4 w-4" />New login</button>
      </div>
      <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1">
        {([["all", "All"], ["consultant", "Consultants"], ["sme", "SMEs"], ["admin", "Admins"], ["off", "Switched off"]] as [Filter, string][]).map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)}
            className={`chip shrink-0 px-3 py-1.5 ${filter === k ? "bg-ink text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>
            {label} <span className="opacity-60">{counts[k]}</span>
          </button>
        ))}
      </div>
      {mail === false && (
        <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          Automatic emails are not set up yet, so after creating a login you send the details yourself with the Email or WhatsApp button.
        </p>
      )}
      {notice && <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</p>}

      <ul className="card divide-y divide-slate-100">
        {!shown.length && <li className="p-6 text-center text-sm text-slate-500">No logins match.</li>}
        {shown.map((r) => {
          const last = seen[r.id];
          const isOpen = open === r.id;
          const canTouch = !r.is_owner && r.id !== myId && (r.role !== "admin" || iAmOwner);
          return (
            <li key={r.id} className={r.is_active ? "" : "bg-slate-50/70"}>
              <button className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50" onClick={() => setOpen(isOpen ? null : r.id)} aria-expanded={isOpen}>
                <Avatar name={r.full_name || r.email} className={`h-10 w-10 text-sm ${r.is_active ? "" : "opacity-50"}`} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className={`truncate font-medium ${r.is_active ? "" : "text-slate-500 line-through"}`}>{r.full_name || "No name"}</span>
                    <span className={`chip ${ROLE_TONE[r.role]}`}>{r.is_owner ? "Main admin" : ROLE_LABEL[r.role]}</span>
                    {!r.is_active && <span className="chip bg-slate-200 text-slate-600">Off</span>}
                  </span>
                  <span className="block truncate text-xs text-slate-500">{r.email}{r.login_id ? ` · ID ${r.login_id}` : ""}{r.organisation ? ` · ${r.organisation}` : ""}</span>
                </span>
                <span className="hidden shrink-0 text-right text-xs text-slate-500 sm:block">
                  <span className="block">{r.role === "admin" ? "Full access" : `${r.lead} lead · ${r.linked} shared`}</span>
                  <span className="block">{last === undefined ? "" : last ? `Seen ${ago(last)}` : "Never signed in"}</span>
                </span>
                <Icon name="chevron" className={`h-4 w-4 shrink-0 text-slate-400 transition ${isOpen ? "rotate-90" : ""}`} />
              </button>
              {isOpen && (
                <div className="flex flex-wrap gap-2 px-4 pb-4 pl-[4.25rem]">
                  <p className="w-full text-xs text-slate-500 sm:hidden">
                    {r.role === "admin" ? "Full access to everything" : `${r.lead} MSMEs as lead, ${r.linked} shared`}
                    {last === undefined ? "" : last ? ` · seen ${ago(last)}` : " · never signed in"}
                  </p>
                  {r.phone && <a className="btn-secondary px-3 py-2" href={`tel:${r.phone}`}>Call {r.phone}</a>}
                  {r.role !== "admin" && <Link className="btn-secondary px-3 py-2" href={`/admin/msmes?person=${r.id}`}><Icon name="building" className="h-4 w-4" />MSMEs</Link>}
                  {(iAmOwner || !r.is_owner) && <button className="btn-secondary px-3 py-2" onClick={() => setDialog({ kind: "edit", row: r })}><Icon name="edit" className="h-4 w-4" />Edit</button>}
                  {(iAmOwner || !r.is_owner) && r.id !== myId && <button className="btn-secondary px-3 py-2" onClick={() => setDialog({ kind: "confirm", row: r, action: "reset" })}><Icon name="key" className="h-4 w-4" />New password</button>}
                  {iAmOwner && !r.is_owner && (
                    <button className="btn-secondary px-3 py-2" onClick={() => setDialog({ kind: "confirm", row: r, action: r.role === "admin" ? "unadmin" : "admin" })}>
                      <Icon name="shield" className="h-4 w-4" />{r.role === "admin" ? "Remove admin" : "Make admin"}
                    </button>
                  )}
                  {canTouch && (r.is_active
                    ? <button className="btn-danger px-3 py-2" onClick={() => setDialog({ kind: "confirm", row: r, action: "off" })}><Icon name="lock" className="h-4 w-4" />Switch off</button>
                    : <button className="btn-secondary px-3 py-2" onClick={() => setDialog({ kind: "confirm", row: r, action: "on" })}><Icon name="check" className="h-4 w-4" />Switch on</button>)}
                  {canTouch && <button className="btn-ghost px-3 py-2 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setDialog({ kind: "confirm", row: r, action: "delete" })}><Icon name="trash" className="h-4 w-4" />Delete</button>}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {dialog?.kind === "new" && (
        <NewLogin projects={projects} iAmOwner={iAmOwner} mail={mail} onClose={() => setDialog(null)}
          onCreated={(c) => { setDialog({ kind: "creds", ...c, title: "Login created" }); router.refresh(); }} />
      )}
      {dialog?.kind === "edit" && (
        <EditLogin row={dialog.row} onClose={() => setDialog(null)} onSaved={(p) => { patch(dialog.row.id, p); done("Details saved."); }} />
      )}
      {dialog?.kind === "confirm" && (
        <Confirm dialog={dialog} mail={mail} onClose={() => setDialog(null)}
          onDone={(result) => {
            const { row, action } = dialog;
            if (action === "reset" && result) { setDialog({ kind: "creds", name: row.full_name, email: row.email, loginId: row.login_id, phone: row.phone ?? "", role: row.role, password: result.password, emailed: result.emailed, title: "New password set" }); return; }
            if (action === "off" || action === "on") patch(row.id, { is_active: action === "on" });
            if (action === "admin" || action === "unadmin") patch(row.id, { role: action === "admin" ? "admin" : "consultant" });
            if (action === "delete") setRows((rs) => rs.filter((r) => r.id !== row.id));
            done({ off: "Login switched off. Their MSMEs and documents stay as they are.", on: "Login switched on.", admin: "Now an admin.", unadmin: "Admin access removed.", delete: "Login deleted.", reset: "" }[action]);
          }} />
      )}
      {dialog?.kind === "creds" && <Credentials {...dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}

function NewLogin({ projects, iAmOwner, mail, onClose, onCreated }: {
  projects: ProjectPick[]; iAmOwner: boolean; mail: boolean | null; onClose: () => void;
  onCreated: (c: { name: string; email: string; loginId: string | null; phone: string; role: Role; password: string; emailed: boolean }) => void;
}) {
  const [f, setF] = useState({ full_name: "", email: "", login_id: "", phone: "", organisation: "", role: "consultant" as Role, password: "", custom: false, send: true });
  const [picked, setPicked] = useState<string[]>([]);
  const [find, setFind] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.custom && f.password.length < 8) { setErr("The password needs at least 8 characters."); return; }
    if (f.login_id.trim() && !LOGIN_ID.test(f.login_id.trim().toLowerCase())) { setErr(LOGIN_ID_HELP); return; }
    setBusy(true); setErr("");
    try {
      const r = await adminCall<{ id: string; email: string; login_id: string | null; password: string; emailed: boolean }>({
        action: "create", full_name: f.full_name, email: f.email, login_id: f.login_id, phone: f.phone, organisation: f.organisation,
        role: f.role, password: f.custom ? f.password : undefined, project_ids: f.role === "admin" ? [] : picked, send_email: f.send && !!mail,
      });
      onCreated({ name: f.full_name, email: r.email, loginId: r.login_id, phone: f.phone, role: f.role, password: r.password, emailed: r.emailed });
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); setBusy(false); }
  }

  const list = projects.filter((p) => p.msme_name.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <Sheet title="New login" subtitle="Only you can create logins. Nobody can sign up on their own." onClose={onClose} busy={busy} wide
      footer={<><button className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn-primary" form="new-login" disabled={busy}>{busy ? "Creating…" : "Create login"}</button></>}>
      <form id="new-login" onSubmit={submit} className="space-y-4">
        <div>
          <span className="label">Type of login</span>
          <div className="grid grid-cols-3 gap-2">
            {(["consultant", "sme", ...(iAmOwner ? ["admin"] : [])] as Role[]).map((r) => (
              <button type="button" key={r} onClick={() => set("role", r)}
                className={`rounded-xl px-3 py-2.5 text-left text-sm ring-1 transition ${f.role === r ? "bg-brand-50 font-semibold text-brand-800 ring-brand-400" : "bg-white ring-slate-200 hover:ring-slate-300"}`}>
                {ROLE_LABEL[r]}
                <span className="block text-[11px] font-normal text-slate-500">{r === "consultant" ? "Works on MSMEs" : r === "sme" ? "Same work, SME label" : "Full access"}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="label">Full name</span><input className="input" required value={f.full_name} onChange={(e) => set("full_name", e.target.value)} /></label>
          <label className="block"><span className="label">Email</span><input className="input" type="email" required autoComplete="off" value={f.email} onChange={(e) => set("email", e.target.value)} /></label>
          <label className="block"><span className="label">Login ID (optional)</span><input className="input" autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="e.g. rahul.p or STS-C01" value={f.login_id} onChange={(e) => set("login_id", e.target.value.replace(/\s/g, ""))} />
            <span className="mt-1 block text-[11px] text-slate-500">They can sign in with this or with the email.</span></label>
          <label className="block"><span className="label">Mobile (optional)</span><input className="input" type="tel" inputMode="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} /></label>
          <label className="block sm:col-span-2"><span className="label">Organisation (optional)</span><input className="input" value={f.organisation} onChange={(e) => set("organisation", e.target.value)} /></label>
        </div>

        {f.role !== "admin" && <div>
          <span className="label">Add to MSMEs now (optional)</span>
          {projects.length > 6 && <input className="input mb-2" placeholder="Find MSME…" value={find} onChange={(e) => setFind(e.target.value)} />}
          <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl ring-1 ring-slate-200 p-2">
            {!projects.length && <p className="p-2 text-sm text-slate-500">No MSMEs yet. You can link them later.</p>}
            {list.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={picked.includes(p.id)}
                  onChange={(e) => setPicked((x) => (e.target.checked ? [...x, p.id] : x.filter((i) => i !== p.id)))} />
                <span className="truncate">{p.msme_name}</span>
              </label>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">To make them the lead of an MSME, use MSMEs and allotment.</p>
        </div>}

        <div className="space-y-2 rounded-xl bg-slate-50 p-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={f.custom} onChange={(e) => set("custom", e.target.checked)} />Set the password myself</label>
          {f.custom
            ? <input className="input" type="text" autoComplete="new-password" placeholder="At least 8 characters" value={f.password} onChange={(e) => set("password", e.target.value)} />
            : <p className="text-xs text-slate-500">A temporary password like Zed-kmtq-4829 is made for you. They set their own when they first sign in.</p>}
          {mail && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={f.send} onChange={(e) => set("send", e.target.checked)} />Email the login details to them</label>}
        </div>
        {err && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      </form>
    </Sheet>
  );
}

function EditLogin({ row, onClose, onSaved }: { row: UserRow; onClose: () => void; onSaved: (p: Partial<UserRow>) => void }) {
  const [f, setF] = useState({ full_name: row.full_name, email: row.email, login_id: row.login_id ?? "", phone: row.phone ?? "", organisation: row.organisation ?? "" });
  const [role, setRole] = useState<Role>(row.role);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const loginId = f.login_id.trim().toLowerCase();
    if (loginId && !LOGIN_ID.test(loginId)) { setErr(LOGIN_ID_HELP); return; }
    setBusy(true); setErr("");
    try {
      await adminCall({ action: "update_profile", user_id: row.id, ...f, login_id: loginId });
      if (role !== row.role) await adminCall({ action: "set_role", user_id: row.id, role });
      onSaved({ ...f, login_id: loginId || null, email: f.email.trim().toLowerCase(), role });
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); setBusy(false); }
  }
  return (
    <Sheet title="Edit login" subtitle={row.email} onClose={onClose} busy={busy}
      footer={<><button className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="btn-primary" form="edit-login" disabled={busy}>{busy ? "Saving…" : "Save"}</button></>}>
      <form id="edit-login" onSubmit={save} className="space-y-3">
        <label className="block"><span className="label">Full name</span><input className="input" required value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
        {row.role !== "admin" && (
          <div>
            <span className="label">Type of login</span>
            <div className="grid grid-cols-2 gap-2">
              {(["consultant", "sme"] as Role[]).map((r) => (
                <button type="button" key={r} onClick={() => setRole(r)}
                  className={`rounded-xl px-3 py-2 text-sm ring-1 transition ${role === r ? "bg-brand-50 font-semibold text-brand-800 ring-brand-400" : "bg-white ring-slate-200 hover:ring-slate-300"}`}>{ROLE_LABEL[r]}</button>
              ))}
            </div>
          </div>
        )}
        <label className="block"><span className="label">Email</span><input className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label className="block"><span className="label">Login ID (optional)</span><input className="input" autoCapitalize="none" autoComplete="off" spellCheck={false} value={f.login_id} onChange={(e) => setF({ ...f, login_id: e.target.value.replace(/\s/g, "") })} /></label>
        <label className="block"><span className="label">Mobile</span><input className="input" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        <label className="block"><span className="label">Organisation</span><input className="input" value={f.organisation} onChange={(e) => setF({ ...f, organisation: e.target.value })} /></label>
        {err && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      </form>
    </Sheet>
  );
}

const CONFIRM = {
  reset: { title: "Make a new password?", body: "Their current password stops working at once. You get the new one to send them.", button: "Make new password", danger: false },
  off: { title: "Switch off this login?", body: "They can no longer sign in. Their MSMEs, documents and history stay. You can switch it on again any time.", button: "Switch off", danger: true },
  on: { title: "Switch this login on again?", body: "They can sign in again with their last password.", button: "Switch on", danger: false },
  admin: { title: "Make this person an admin?", body: "Admins see every MSME, all documents and formats, and can create logins and allot MSMEs. Only you can make or remove admins.", button: "Make admin", danger: false },
  unadmin: { title: "Remove admin access?", body: "They become a consultant and see only the MSMEs they work on.", button: "Remove admin", danger: true },
  delete: { title: "Delete this login for good?", body: "This cannot be undone. A login that leads MSMEs or has documents cannot be deleted; switch it off instead.", button: "Delete login", danger: true },
};

function Confirm({ dialog, mail, onClose, onDone }: {
  dialog: { row: UserRow; action: keyof typeof CONFIRM }; mail: boolean | null; onClose: () => void;
  onDone: (r?: { password: string; emailed: boolean }) => void;
}) {
  const c = CONFIRM[dialog.action];
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function go() {
    setBusy(true); setErr("");
    const id = dialog.row.id;
    try {
      if (dialog.action === "reset") {
        const r = await adminCall<{ password: string; emailed: boolean }>({ action: "reset_password", user_id: id, send_email: !!mail });
        onDone(r); return;
      }
      if (dialog.action === "off" || dialog.action === "on") await adminCall({ action: "set_active", user_id: id, active: dialog.action === "on" });
      if (dialog.action === "admin" || dialog.action === "unadmin") await adminCall({ action: "set_role", user_id: id, role: dialog.action === "admin" ? "admin" : "consultant" });
      if (dialog.action === "delete") await adminCall({ action: "delete", user_id: id });
      onDone();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); setBusy(false); }
  }
  return (
    <Sheet title={c.title} subtitle={`${dialog.row.full_name || dialog.row.email}`} onClose={onClose} busy={busy}
      footer={<><button className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button><button className={c.danger ? "btn-danger" : "btn-primary"} onClick={go} disabled={busy}>{busy ? "Please wait…" : c.button}</button></>}>
      <p className="text-sm text-slate-600">{c.body}</p>
      {err && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
    </Sheet>
  );
}

function Credentials({ title, name, email, loginId, phone, role, password, emailed, onClose }: {
  title: string; name: string; email: string; loginId: string | null; phone: string; role: Role; password: string; emailed: boolean; onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const site = typeof window === "undefined" ? "" : window.location.origin;
  const text = `Dear ${name || "Sir/Madam"},\n\nYour ${ROLE_LABEL[role]} login for STS ZED Assistance is ready.\n\nWebsite: ${site}\nLogin email: ${email}${loginId ? `\nLogin ID (can be used instead of the email): ${loginId}` : ""}\nPassword: ${password}\n\nPlease sign in and set your own password when asked.\n\nRegards`;
  const digits = phone.replace(/\D/g, "");
  const wa = `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(text)}`;
  const mailto = `mailto:${email}?subject=${encodeURIComponent("Your STS ZED Assistance login")}&body=${encodeURIComponent(text)}`;
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  }
  return (
    <Sheet title={title} subtitle={emailed ? `Emailed to ${email}.` : "Send these details to the person. This password is shown only now."} onClose={onClose}
      footer={<button className="btn-primary" onClick={onClose}>Done</button>}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-slate-50 p-4 text-sm">
        <dt className="text-slate-500">Website</dt><dd className="break-all font-medium">{site}</dd>
        <dt className="text-slate-500">Login email</dt><dd className="break-all font-medium">{email}</dd>
        {loginId && <><dt className="text-slate-500">Login ID</dt><dd className="break-all font-medium">{loginId}</dd></>}
        <dt className="text-slate-500">Password</dt><dd className="font-mono text-base font-semibold tracking-wide">{password}</dd>
      </dl>
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button className="btn-secondary" onClick={copy}><Icon name={copied ? "check" : "clipboard"} className="h-4 w-4" />{copied ? "Copied" : "Copy message"}</button>
        <a className="btn-secondary" href={mailto}><Icon name="send" className="h-4 w-4" />Email app</a>
        <a className="btn-secondary" href={wa} target="_blank" rel="noreferrer"><Icon name="external" className="h-4 w-4" />WhatsApp</a>
      </div>
    </Sheet>
  );
}

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)} days ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
