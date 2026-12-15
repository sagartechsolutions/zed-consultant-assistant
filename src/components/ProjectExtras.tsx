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
        <p className="text-sm text-gray-500">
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
    <div className="rounded-xl border border-gray-200 p-3">
      <p className="font-medium">{label}</p>
      <p className="mb-2 text-xs text-gray-500">{hint}</p>
      <div className="mb-3 flex h-24 items-center justify-center rounded-lg bg-gray-50">
        {path && url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={label} className="max-h-20 max-w-full object-contain" />
        ) : <span className="text-sm text-gray-400">None</span>}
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

interface Member { consultant_id: string; added_at: string; name: string; email: string | null }

export function TeamPanel({ project, userId }: { project: { id: string; owner_id: string }; userId: string }) {
  const isOwner = project.owner_id === userId;
  const [members, setMembers] = useState<Member[] | null>(null);
  const [owner, setOwner] = useState<{ name: string; email: string | null } | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [version, setVersion] = useState(0);
  const load = () => setVersion((v) => v + 1);

  useEffect(() => {
    let live = true;
    (async () => {
      const sb = supabaseBrowser();
      const { data: rows } = await sb.from("project_members").select("consultant_id, added_at").eq("project_id", project.id).order("added_at");
      const ids = [project.owner_id, ...(rows ?? []).map((r) => r.consultant_id)];
      const { data: people } = await sb.from("consultants").select("id, full_name, email").in("id", ids);
      if (!live) return;
      const byId = new Map((people ?? []).map((p) => [p.id, p]));
      const o = byId.get(project.owner_id);
      setOwner({ name: o?.full_name || o?.email || "Owner", email: o?.email ?? null });
      setMembers((rows ?? []).map((r) => {
        const p = byId.get(r.consultant_id);
        return { ...r, name: p?.full_name || p?.email || "Consultant", email: p?.email ?? null };
      }));
    })();
    return () => { live = false; };
  }, [project.id, project.owner_id, version]);

  async function add() {
    setBusy(true); setMsg(null);
    const { data, error } = await supabaseBrowser().rpc("add_project_member", { pid: project.id, member_email: email });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    setMsg({ ok: true, text: `${data} can now open and work on this MSME.` });
    setEmail("");
    load();
  }

  async function removeMember(id: string, name: string) {
    if (!confirm(`Remove ${name} from this MSME project? Their documents stay in the project.`)) return;
    const { error } = await supabaseBrowser().from("project_members").delete().eq("project_id", project.id).eq("consultant_id", id);
    if (error) return setMsg({ ok: false, text: error.message });
    load();
  }

  return (
    <section className="card max-w-2xl space-y-4 p-5">
      <div>
        <h2 className="text-lg font-semibold">Team</h2>
        <p className="text-sm text-gray-500">
          Consultants added here can open this MSME, write and edit drafts, finalize documents and prepare portal text.
          Only the owner can add or remove people. Nobody can delete finalized documents.
        </p>
      </div>
      <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
        {owner && (
          <li className="flex items-center justify-between gap-3 p-3">
            <div><p className="font-medium">{owner.name}</p><p className="text-xs text-gray-500">{owner.email}</p></div>
            <span className="chip bg-brand-50 text-brand-700">Owner</span>
          </li>
        )}
        {members?.map((m) => (
          <li key={m.consultant_id} className="flex items-center justify-between gap-3 p-3">
            <div><p className="font-medium">{m.name}</p><p className="text-xs text-gray-500">{m.email}</p></div>
            {isOwner ? <button className="text-sm font-medium text-red-600 hover:underline" onClick={() => removeMember(m.consultant_id, m.name)}>Remove</button>
              : <span className="chip bg-gray-100 text-gray-600">Member</span>}
          </li>
        ))}
        {members && !members.length && <li className="p-3 text-sm text-gray-500">No team members yet.</li>}
      </ul>
      {isOwner && (
        <div className="space-y-2">
          <label className="text-sm font-medium">Add a consultant by the email they sign in with</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="input flex-1" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
            <button className="btn-primary" onClick={add} disabled={busy || !email.includes("@")}>{busy ? "Adding…" : "Add to team"}</button>
          </div>
          <p className="text-xs text-gray-500">They must create their own account on this app first.</p>
        </div>
      )}
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
    </section>
  );
}
