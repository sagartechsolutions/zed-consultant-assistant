"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { SECTORS } from "@/lib/zed/sectors";
import { companyPrefix } from "@/lib/zed/prefix";
import { AeZedImport, aezedAddress, type AeZedImportResult } from "@/components/AeZedImport";

const PATTERNS = ["{PREFIX}/{PP}/{CODE}/{REF}", "{PREFIX}/{REF}/{CODE}", "{PREFIX}-ZED-{REF}-{CODE}"];
const sample = (p: string, prefix: string) => p.replace("{PREFIX}", prefix).replace("{PP}", "03").replace("{CODE}", "HIRA").replace("{REF}", "3.2.1");

export function NewProjectForm({ leads }: { leads: { id: string; name: string; role: "consultant" | "sme" }[] | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [imported, setImported] = useState<AeZedImportResult | null>(null);
  const m = imported?.msme;
  const size = m?.msme_category?.toLowerCase().match(/micro|small|medium/)?.[0] ?? "";
  const fullAddress = m ? aezedAddress(m) : "";

  function onImport(r: AeZedImportResult) {
    setImported(r);
    setName(r.msme.msme_name);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setErr(null);
    const f = new FormData(e.currentTarget);
    const sb = supabaseBrowser();
    const { data: u } = await sb.auth.getUser();
    const owner = leads ? String(f.get("owner_id") || "") : u.user?.id;
    if (!owner) { setBusy(false); return setErr("Choose the consultant or SME who will lead this MSME."); }
    const { data, error } = await sb.from("projects").insert({
      owner_id: owner,
      msme_name: String(f.get("msme_name")).trim(),
      udyam_number: f.get("udyam_number") || null,
      zed_id: f.get("zed_id") || null,
      enterprise_size: f.get("enterprise_size") || null,
      target_level: f.get("target_level"),
      nic_division: f.get("nic_division") ? Number(f.get("nic_division")) : null,
      doc_prefix: String(f.get("doc_prefix") ?? "").trim().toUpperCase() || null,
      doc_no_pattern: String(f.get("doc_no_pattern") || PATTERNS[0]),
      address: f.get("address") || null,
      contact_person: f.get("contact_person") || null,
      contact_phone: f.get("contact_phone") || null,
      contact_email: f.get("contact_email") || null,
      ...(imported ? {
        ae_zed_record: imported.msme,
        profile_sources: [
          ...(imported.msme.notes ? [imported.msme.notes] : []),
          ...imported.visitNotes,
        ].map((text) => ({ text, source: "AE ZED", at: new Date().toISOString() })),
      } : {}),
    }).select("id").single();
    setBusy(false);
    if (error) return setErr(error.message);
    router.push(`/projects/${data.id}`);
  }

  return (
    <>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6">
        <h1 className="mb-1 text-2xl font-bold">New MSME project</h1>
        <p className="mb-5 text-sm text-slate-500">Only the MSME name is required. Everything else can be added later.</p>
        <AeZedImport onPick={onImport} />
        {imported && (
          <p className="mb-3 rounded-lg bg-green-50 p-3 text-sm text-green-800">
            Filled from AE ZED: {imported.msme.msme_name}{imported.visitNotes.length ? ` (with ${imported.visitNotes.length} visit notes for the company profile)` : ""}. Check and edit below, then create.
          </p>
        )}
        <form key={m?.id ?? "blank"} onSubmit={submit} className="card grid gap-4 p-5 sm:grid-cols-2">
          {leads && (
            <div className="sm:col-span-2">
              <label className="label">Lead consultant or SME *</label>
              <select name="owner_id" className="input" required defaultValue="">
                <option value="" disabled>{leads.length ? "Choose who will work on this MSME" : "Create a consultant or SME login first"}</option>
                {leads.map((l) => <option key={l.id} value={l.id}>{l.name}{l.role === "sme" ? " (SME)" : ""}</option>)}
              </select>
            </div>
          )}
          <div className="sm:col-span-2"><label className="label">MSME name *</label><input name="msme_name" className="input" required value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><label className="label">Udyam registration number</label><input name="udyam_number" className="input" defaultValue={m?.udyam_no ?? ""} placeholder="UDYAM-MH-00-0000000" /></div>
          <div><label className="label">ZED ID</label><input name="zed_id" className="input" defaultValue={m?.zed_id ?? ""} /></div>
          <div>
            <label className="label">Enterprise size</label>
            <select name="enterprise_size" className="input" defaultValue={size}>
              <option value="">Select</option><option value="micro">Micro</option><option value="small">Small</option><option value="medium">Medium</option>
            </select>
          </div>
          <div>
            <label className="label">Target certification</label>
            <select name="target_level" className="input" defaultValue={m?.zed_level === "gold" ? "gold" : "silver"}>
              <option value="silver">Silver (14 parameters)</option><option value="gold">Gold (20 parameters)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Industry sector (NIC division)</label>
            <select name="nic_division" className="input" defaultValue="">
              <option value="">Select the sector</option>
              {SECTORS.map((s) => <option key={s.division} value={s.division}>{s.division} – {s.name}</option>)}
            </select>
            <p className="mt-1 text-xs text-slate-500">Used to add what assessors in this sector look for, from the official ZED sector guidance.</p>
          </div>
          <div>
            <label className="label">Document number prefix</label>
            <input name="doc_prefix" className="input uppercase" maxLength={8} placeholder={name ? companyPrefix(name) : "e.g. SE"} />
          </div>
          <div>
            <label className="label">Document number style</label>
            <select name="doc_no_pattern" className="input" defaultValue={PATTERNS[0]}>
              {PATTERNS.map((p) => <option key={p} value={p}>{sample(p, name ? companyPrefix(name) : "SE")}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2"><label className="label">Factory address</label><textarea name="address" className="input" rows={2} defaultValue={fullAddress} /></div>
          <div><label className="label">Contact person</label><input name="contact_person" className="input" defaultValue={m?.contact_person ?? ""} /></div>
          <div><label className="label">Phone</label><input name="contact_phone" className="input" inputMode="tel" defaultValue={m?.mobile ?? ""} /></div>
          <div className="sm:col-span-2"><label className="label">Email</label><input name="contact_email" type="email" className="input" defaultValue={m?.email ?? ""} /></div>
          {err && <p className="sm:col-span-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => router.back()}>Cancel</button>
            <button className="btn-primary" disabled={busy}>{busy ? "Creating…" : "Create project"}</button>
          </div>
        </form>
      </main>
    </>
  );
}
