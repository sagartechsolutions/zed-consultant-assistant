"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";

// ---------------------------------------------------------------------------
// Letterhead banner and logo

type Kind = "letterhead" | "logo";

export function BrandingPanel({ project }: { project: { id: string; letterhead_path: string | null; logo_path: string | null } }) {
  return (
    <section className="card mt-5 space-y-4 p-5">
      <div>
        <h2 className="text-lg font-semibold">Letterhead and logo</h2>
        <p className="text-sm text-slate-500">
          Upload the MSME&apos;s letterhead banner (wide image across the top of the page) or only its logo. They appear on screen,
          in print and in Word exports when &quot;letterhead&quot; is on. PNG or JPG, up to 1 MB.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <ImageSlot projectId={project.id} kind="letterhead" path={project.letterhead_path} label="Letterhead banner" hint="Best size: about 1800 × 250 px" />
        <ImageSlot projectId={project.id} kind="logo" path={project.logo_path} label="Logo" hint="Square or wide, shown beside the company name" />
      </div>
    </section>
  );
}

function ImageSlot({ projectId, kind, path, label, hint }: { projectId: string; kind: Kind; path: string | null; label: string; hint: string }) {
  const router = useRouter();
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!path) return;
    let live = true;
    supabaseBrowser().storage.from("project-files").createSignedUrl(path, 3600)
      .then(({ data }) => { if (live) setUrl(data?.signedUrl ?? null); });
    return () => { live = false; };
  }, [path]);

  async function upload(file: File) {
    setErr(null);
    if (!["image/png", "image/jpeg"].includes(file.type)) return setErr("Use a PNG or JPG image.");
    if (file.size > 1024 * 1024) return setErr("Image is larger than 1 MB. Please use a smaller one.");
    setBusy(true);
    const sb = supabaseBrowser();
    const newPath = `${projectId}/${kind}-${Date.now()}.${file.type === "image/png" ? "png" : "jpg"}`;
    const up = await sb.storage.from("project-files").upload(newPath, file, { contentType: file.type });
    if (up.error) { setBusy(false); return setErr(up.error.message); }
    const { error } = await sb.from("projects").update({ [`${kind}_path`]: newPath }).eq("id", projectId);
    setBusy(false);
    if (error) return setErr(error.message);
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    const { error } = await supabaseBrowser().from("projects").update({ [`${kind}_path`]: null }).eq("id", projectId);
    setBusy(false);
    if (error) return setErr(error.message);
    setUrl(null);
    router.refresh();
  }

  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <p className="font-medium">{label}</p>
      <p className="mb-2 text-xs text-slate-500">{hint}</p>
      <div className="mb-3 flex h-24 items-center justify-center rounded-lg bg-slate-50">
        {path && url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={label} className="max-h-20 max-w-full object-contain" />
        ) : <span className="text-sm text-slate-400">None</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        <label className={`btn-secondary cursor-pointer ${busy ? "opacity-50" : ""}`}>
          <input type="file" accept="image/png,image/jpeg" className="hidden" disabled={busy}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
          {busy ? "Saving…" : path ? "Replace" : "Upload"}
        </label>
        {path && <button className="btn-secondary" onClick={remove} disabled={busy}>Remove</button>}
      </div>
      {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Team: share this MSME project with other consultants


export function TeamPanel({ project, me, team }: {
  project: { id: string; owner_id: string }; me: { id: string; role: string };
  team: { id: string; name: string; role: "lead" | "consultant" | "msme" }[];
}) {
  const router = useRouter();
  const canManage = me.role === "admin" || project.owner_id === me.id || team.some((t) => t.id === me.id && t.role === "consultant");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [emails, setEmails] = useState<Record<string, string | null>>({});

  useEffect(() => {
    let live = true;
    supabaseBrowser().from("consultants").select("id, email").in("id", team.map((t) => t.id)).then(({ data }) => {
      if (live) setEmails(Object.fromEntries((data ?? []).map((d) => [d.id, d.email])));
    });
    return () => { live = false; };
  }, [team]);

  async function add() {
    setBusy(true); setMsg(null);
    const { data, error } = await supabaseBrowser().rpc("add_project_member", { pid: project.id, member_email: email });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    setMsg({ ok: true, text: `${data} can now open and work on this MSME.` });
    setEmail("");
    router.refresh();
  }
  async function removeMember(id: string, name: string) {
    if (!confirm(`Remove ${name} from this MSME? Their work stays in the project.`)) return;
    const { error } = await supabaseBrowser().from("project_members").delete().eq("project_id", project.id).eq("consultant_id", id);
    if (error) return setMsg({ ok: false, text: error.message });
    router.refresh();
  }

  const label = { lead: "Lead consultant", consultant: "Consultant", msme: "MSME login" } as const;
  const tone = { lead: "bg-brand-50 text-brand-700", consultant: "bg-slate-100 text-slate-700", msme: "bg-accent-50 text-amber-800" } as const;
  return (
    <section className="card max-w-3xl space-y-5 p-5">
      <div>
        <h2 className="text-lg font-semibold">Who works on this MSME</h2>
        <p className="text-sm text-slate-500">
          Consultants can prepare, edit and finalize. MSME logins can fill inputs, prepare and edit drafts; the consultant finalizes.
          An MSME login can be linked to several consultants. New logins are created by the admin.
        </p>
      </div>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl ring-1 ring-slate-200">
        {team.map((m) => (
          <li key={m.id} className="flex items-center gap-3 p-3">
            <div className="min-w-0 flex-1"><p className="truncate font-medium">{m.name}</p><p className="truncate text-xs text-slate-500">{emails[m.id] ?? ""}</p></div>
            <span className={`chip ${tone[m.role]}`}>{label[m.role]}</span>
            {canManage && m.role !== "lead" && m.id !== me.id && <button className="btn-ghost px-2 text-red-600" onClick={() => removeMember(m.id, m.name)}>Remove</button>}
          </li>
        ))}
      </ul>
      {canManage && (
        <div className="space-y-2">
          <label className="label">Add a consultant or an MSME login by their sign-in email</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="input flex-1" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
            <button className="btn-primary" onClick={add} disabled={busy || !email.includes("@")}>{busy ? "Adding…" : "Add"}</button>
          </div>
          <p className="text-xs text-slate-500">No login yet? {me.role === "admin" ? <a className="font-semibold text-brand-700" href="/admin/users">Create it in Admin → Logins</a> : "Ask the admin to create it."}</p>
        </div>
      )}
      {msg && <p className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
    </section>
  );
}
