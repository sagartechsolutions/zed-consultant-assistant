import { requireAdminApi } from "@/lib/admin";
import { jsonError } from "@/lib/data";
import { zipResponse, zipStream } from "@/lib/export/zip";

export const maxDuration = 300;

const PAGE = 500;

/**
 * GET: full backup of the platform's data as one ZIP. Admin only.
 * tables/<name>.json holds every row of every table; files/ holds uploaded letterheads, logos and files.
 * Login passwords are kept by the sign-in service and are never part of a backup.
 */
export async function GET() {
  try {
    const { supabase } = await requireAdminApi();
    const { data: tables, error } = await supabase.rpc("admin_backup_tables");
    if (error) throw error;
    if (!tables?.length) throw new Error("No tables to back up.");

    const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" }).replace(" ", "_").replace(/:/g, "-").slice(0, 16);
    const top = `STS ZED backup ${stamp}`;
    const enc = new TextEncoder();
    const stream = zipStream(async (add) => {
      const counts: Record<string, number> = {};
      for (const t of tables as string[]) {
        const rows: unknown[] = [];
        for (let page = 0; page < 2000; page++) {
          const { data, error: e } = await supabase.rpc("admin_backup_rows", { tbl: t, page, page_size: PAGE });
          if (e) throw e;
          const list = (data ?? []) as unknown[];
          rows.push(...list);
          if (list.length < PAGE) break;
        }
        counts[t] = rows.length;
        add(`${top}/tables/${t}.json`, enc.encode(JSON.stringify(rows, null, 1)));
      }

      // Uploaded files (letterheads, logos, MSME files), folder per MSME project.
      let files = 0;
      const walk = async (prefix: string, depth: number): Promise<void> => {
        for (let offset = 0; ; offset += 100) {
          const { data: items } = await supabase.storage.from("project-files").list(prefix, { limit: 100, offset });
          for (const it of items ?? []) {
            const path = prefix ? `${prefix}/${it.name}` : it.name;
            if (!it.id) { if (depth < 4) await walk(path, depth + 1); continue; }
            const { data: blob } = await supabase.storage.from("project-files").download(path);
            if (blob) { add(`${top}/files/${path}`, new Uint8Array(await blob.arrayBuffer())); files++; }
          }
          if ((items ?? []).length < 100) break;
        }
      };
      await walk("", 0);

      add(`${top}/README.txt`, enc.encode([
        `STS ZED Assistance full backup, made ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST.`,
        "",
        "tables/  one JSON file per table with every row (MSMEs, documents and their versions, portal text,",
        "         formats, questionnaire answers, employees, logins' profiles, AI usage).",
        "files/   uploaded letterheads, logos and files, in one folder per MSME project.",
        "",
        "Rows per table:",
        ...Object.entries(counts).map(([t, n]) => `  ${t}: ${n}`),
        `Files: ${files}`,
        "",
        "Passwords are not in this backup. Keep this file private: it holds all company data.",
      ].join("\r\n")));
    });
    return zipResponse(stream, `${top}.zip`);
  } catch (e) {
    return jsonError(e);
  }
}
