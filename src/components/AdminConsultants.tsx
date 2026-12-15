"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";

export type AdminConsultant = {
  id: string; full_name: string; email: string | null; organisation: string;
  role: string; is_active: boolean; created_at: string; projects: number; tokens: number;
};

export function AdminConsultants({ rows, myId }: { rows: AdminConsultant[]; myId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function update(id: string, patch: Partial<Pick<AdminConsultant, "role" | "is_active">>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(id); setError("");
    const { error } = await supabaseBrowser().from("consultants").update(patch).eq("id", id);
    setBusy(null);
    if (error) setError(error.message); else router.refresh();
  }

  return (
    <div className="card overflow-x-auto">
      {error && <p className="border-b border-red-100 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
          <tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Projects</th><th className="p-3">Tokens (30 d)</th><th className="p-3">Role</th><th className="p-3">Access</th></tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id} className={`border-t border-gray-100 ${c.is_active ? "" : "opacity-60"}`}>
              <td className="p-3 font-medium">{c.full_name || "—"}{c.id === myId && <span className="ml-1 text-xs text-gray-500">(you)</span>}</td>
              <td className="p-3">{c.email ?? "—"}</td>
              <td className="p-3">{c.projects}</td>
              <td className="p-3">{c.tokens.toLocaleString("en-IN")}</td>
              <td className="p-3">
                <select className="input py-1" value={c.role} disabled={busy === c.id}
                  onChange={(e) => update(c.id, { role: e.target.value },
                    e.target.value === "admin" ? `Make ${c.full_name || c.email} an admin? Admins see every MSME project and manage all accounts.` : undefined)}>
                  <option value="consultant">Consultant</option>
                  <option value="admin">Admin</option>
                </select>
              </td>
              <td className="p-3">
                <button className={c.is_active ? "btn-secondary py-1" : "btn-primary py-1"} disabled={busy === c.id}
                  onClick={() => update(c.id, { is_active: !c.is_active },
                    c.is_active ? `Switch off access for ${c.full_name || c.email}? They will not be able to open any project until you switch it on again. Nothing is deleted.` : undefined)}>
                  {c.is_active ? "Switch off" : "Switch on"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
