"use client";

/**
 * Turns a chosen photo or PDF into a small base64 payload for the AI.
 * Phone photos are made smaller first (long side 2000 px, JPEG), so they stay well under the
 * 4.5 MB request limit of the hosting and upload fast on a weak network. PDFs are sent as they are.
 */
export interface UploadPayload { name: string; mediaType: string; data: string }

const MAX_PDF = 3 * 1024 * 1024;

function toBase64(buf: Uint8Array) {
  let bin = "";
  for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
  return btoa(bin);
}

async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale), h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), "image/jpeg", 0.85));
}

export async function filePayload(file: File): Promise<UploadPayload> {
  if (file.type === "application/pdf") {
    if (file.size > MAX_PDF) throw new Error("This PDF is larger than 3 MB. Upload only the pages needed, or a photo of them.");
    return { name: file.name, mediaType: file.type, data: toBase64(new Uint8Array(await file.arrayBuffer())) };
  }
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo or a PDF.");
  let blob: Blob = file;
  try { blob = await shrinkImage(file); } catch { /* unusual format: send as it is */ }
  if (blob.size > MAX_PDF) throw new Error("This photo is too large. Take it again at a lower resolution.");
  const mediaType = blob.type && blob.type !== "" ? blob.type : file.type;
  return { name: file.name, mediaType, data: toBase64(new Uint8Array(await blob.arrayBuffer())) };
}
