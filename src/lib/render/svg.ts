import type { FormatStyle } from "@/lib/zed/styles";

/**
 * SVG drawings for visual documents. The same SVG is shown on screen,
 * printed to PDF, and rasterised into the DOCX, so all three match.
 */

export type ChartVariant = "boxes" | "rounded" | "cards";
export const CHART_VARIANTS: { id: ChartVariant; name: string }[] = [
  { id: "boxes", name: "Classic boxes" },
  { id: "rounded", name: "Rounded with colour bar" },
  { id: "cards", name: "Cards with initials" },
];

interface OrgNode { id: string; name: string; role: string; parentId: string }

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function wrap(text: string, max: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > max && line) { lines.push(line); line = w; }
    else line = (line + " " + w).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

export function orgChartSvg(nodes: OrgNode[], style: FormatStyle, variant: ChartVariant = "rounded"): string {
  const W = 168, H = variant === "cards" ? 74 : 62, GX = 18, GY = 46;
  const byParent = new Map<string, OrgNode[]>();
  const ids = new Set(nodes.map((n) => n.id));
  for (const n of nodes) {
    const parent = ids.has(n.parentId) ? n.parentId : "";
    byParent.set(parent, [...(byParent.get(parent) ?? []), n]);
  }
  const roots = byParent.get("") ?? [];
  const width = new Map<string, number>();
  const measure = (n: OrgNode, seen = new Set<string>()): number => {
    if (seen.has(n.id)) return W; seen.add(n.id);
    const kids = byParent.get(n.id) ?? [];
    const w = kids.length ? kids.reduce((a, k) => a + measure(k, seen) + GX, -GX) : W;
    width.set(n.id, Math.max(W, w));
    return width.get(n.id)!;
  };
  roots.forEach((r) => measure(r));

  const pos = new Map<string, { x: number; y: number }>();
  let maxDepth = 0;
  const place = (n: OrgNode, left: number, depth: number, seen = new Set<string>()) => {
    if (seen.has(n.id)) return; seen.add(n.id);
    maxDepth = Math.max(maxDepth, depth);
    const w = width.get(n.id) ?? W;
    pos.set(n.id, { x: left + w / 2 - W / 2, y: depth * (H + GY) });
    let x = left;
    for (const k of byParent.get(n.id) ?? []) { place(k, x, depth + 1, seen); x += (width.get(k.id) ?? W) + GX; }
  };
  let x0 = 0;
  for (const r of roots) { place(r, x0, 0); x0 += (width.get(r.id) ?? W) + GX; }
  const totalW = Math.max(W, x0 - GX) + 20, totalH = (maxDepth + 1) * (H + GY) - GY + 20;

  const accent = `#${style.accentColor}`, head = `#${style.headingColor}`;
  const lines: string[] = [];
  const boxes: string[] = [];
  for (const n of nodes) {
    const p = pos.get(n.id); if (!p) continue;
    const parent = pos.get(n.parentId);
    if (parent) {
      const px = parent.x + W / 2 + 10, py = parent.y + H + 10, cx = p.x + W / 2 + 10, cy = p.y + 10, my = py + GY / 2;
      lines.push(`<path d="M${px},${py} V${my} H${cx} V${cy}" fill="none" stroke="#9CA3AF" stroke-width="1.4"/>`);
    }
    const bx = p.x + 10, by = p.y + 10;
    const nameLines = wrap(n.name || n.role, 22), roleLines = n.name ? wrap(n.role, 26) : [];
    const textX = variant === "cards" ? bx + 50 : bx + W / 2;
    const anchor = variant === "cards" ? "start" : "middle";
    let t = "";
    let ty = by + (variant === "cards" ? 24 : 22);
    for (const l of nameLines) { t += `<text x="${textX}" y="${ty}" text-anchor="${anchor}" font-size="12" font-weight="700" fill="${head}">${esc(l)}</text>`; ty += 14; }
    for (const l of roleLines) { t += `<text x="${textX}" y="${ty}" text-anchor="${anchor}" font-size="10.5" fill="#4B5563">${esc(l)}</text>`; ty += 13; }
    if (variant === "boxes") {
      boxes.push(`<rect x="${bx}" y="${by}" width="${W}" height="${H}" fill="#fff" stroke="${head}" stroke-width="1.4"/>${t}`);
    } else if (variant === "rounded") {
      boxes.push(`<rect x="${bx}" y="${by}" width="${W}" height="${H}" rx="10" fill="#fff" stroke="#D1D5DB"/><rect x="${bx}" y="${by}" width="${W}" height="5" rx="2" fill="${accent}"/>${t}`);
    } else {
      const initials = (n.name || n.role).replace(/[^A-Za-z\s]/g, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
      boxes.push(`<rect x="${bx}" y="${by}" width="${W}" height="${H}" rx="8" fill="#F9FAFB" stroke="#E5E7EB"/><circle cx="${bx + 26}" cy="${by + H / 2}" r="17" fill="${accent}"/><text x="${bx + 26}" y="${by + H / 2 + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${esc(initials)}</text>${t}`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" font-family="${esc(style.cssFont)}">${lines.join("")}${boxes.join("")}</svg>`;
}

export function flowSvg(steps: { label: string; detail: string }[], style: FormatStyle): string {
  const W = 360, H = 52, G = 26, X = 20;
  const total = steps.length * (H + G) - G + 20;
  const accent = `#${style.accentColor}`, head = `#${style.headingColor}`;
  const parts = steps.map((s, i) => {
    const y = 10 + i * (H + G);
    const arrow = i < steps.length - 1
      ? `<path d="M${X + W / 2},${y + H} v${G - 6}" stroke="#9CA3AF" stroke-width="1.6"/><path d="M${X + W / 2 - 5},${y + H + G - 8} l5,7 l5,-7z" fill="#9CA3AF"/>`
      : "";
    const detail = wrap(s.detail, 58).slice(0, 2)
      .map((l, j) => `<text x="${X + 44}" y="${y + 33 + j * 12}" font-size="10" fill="#4B5563">${esc(l)}</text>`).join("");
    return `<rect x="${X}" y="${y}" width="${W}" height="${H}" rx="8" fill="#fff" stroke="#D1D5DB"/>` +
      `<circle cx="${X + 20}" cy="${y + H / 2}" r="12" fill="${accent}"/>` +
      `<text x="${X + 20}" y="${y + H / 2 + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${i + 1}</text>` +
      `<text x="${X + 44}" y="${y + 19}" font-size="12" font-weight="700" fill="${head}">${esc(s.label)}</text>${detail}${arrow}`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W + 40} ${total}" width="${W + 40}" height="${total}" font-family="${esc(style.cssFont)}">${parts.join("")}</svg>`;
}
