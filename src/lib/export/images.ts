import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface SizedImage { data: Buffer; type: "png" | "jpg"; width: number; height: number }

/** Pixel size of a PNG or JPEG, read from its header. */
export function imageSize(buf: Buffer): { type: "png" | "jpg"; width: number; height: number } | null {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { type: "png", width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      // SOF0..SOF15 except DHT (C4), JPG (C8), DAC (CC)
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { type: "jpg", height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      i += 2 + len;
    }
  }
  return null;
}

function fit(buf: Buffer, maxW: number, maxH: number): SizedImage | undefined {
  const s = imageSize(buf);
  if (!s || !s.width || !s.height) return undefined;
  const k = Math.min(maxW / s.width, maxH / s.height, 1);
  return { data: buf, type: s.type, width: Math.round(s.width * k), height: Math.round(s.height * k) };
}

async function download(supabase: SupabaseClient, path: string | null | undefined) {
  if (!path) return null;
  const { data } = await supabase.storage.from("project-files").download(path);
  return data ? Buffer.from(await data.arrayBuffer()) : null;
}

/** Letterhead banner and logo of a project, sized for a Word page. */
export async function projectImages(
  supabase: SupabaseClient,
  project: { letterhead_path?: string | null; logo_path?: string | null },
  contentWidthPx: number,
) {
  const [lh, logo] = await Promise.all([download(supabase, project.letterhead_path), download(supabase, project.logo_path)]);
  return {
    letterheadImage: lh ? fit(lh, contentWidthPx, 120) : undefined,
    logoImage: logo ? fit(logo, 70, 48) : undefined,
  };
}

/** Short-lived links for showing the images on screen. */
export async function projectImageUrls(
  supabase: SupabaseClient,
  project: { letterhead_path?: string | null; logo_path?: string | null },
) {
  const sign = async (p?: string | null) =>
    p ? (await supabase.storage.from("project-files").createSignedUrl(p, 3600)).data?.signedUrl ?? null : null;
  const [letterheadUrl, logoUrl] = await Promise.all([sign(project.letterhead_path), sign(project.logo_path)]);
  return { letterheadUrl, logoUrl };
}
