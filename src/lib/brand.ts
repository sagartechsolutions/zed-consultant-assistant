/**
 * STS ZED logo (approved by Sagar, Dec 16 2026: option A). The STS squircle mark in the
 * same family as STS ERP, STS Connect and STS Vidya, with a gold ZED badge carrying a Z.
 * Drawn on a -100..104 grid.
 */
export const BRAND = {
  violet: "#5446FF", navy: "#16135A", gold: "#C27C0E",
  violetOnDark: "#8A80FF", goldOnDark: "#F2B544",
  viewBox: "-100 -100 204 204",
  pieceTop: "M94.49 -75.67H0C-23.38 -75.67 -42.33 -56.71 -42.33 -33.33C-42.33 -9.95 -23.38 9 0 9C0.28 9 0.56 9 0.84 9.01C-8.42 20.12 -14 34.41 -14 50C-14 52.6 -13.85 55.16 -13.55 57.67H-98.67C-100.07 45.52 -100.05 30.04 -100.01 10.09C-100.01 6.85 -100 3.48 -100 0C-100 -3.48 -100.01 -6.85 -100.01 -10.09C-100.09 -51.83 -100.12 -73.99 -87.06 -87.06C-73.99 -100.12 -51.83 -100.09 -10.09 -100.01C-6.85 -100.01 -3.48 -100 0 -100C3.48 -100 6.85 -100.01 10.09 -100.01C51.83 -100.09 73.99 -100.12 87.06 -87.06C90.26 -83.85 92.67 -80.11 94.49 -75.67Z",
  pieceBottom: "M100 0C100 3.47 100.01 6.83 100.01 10.06C88.28 -4.61 70.24 -14 50 -14C38.17 -14 27.08 -10.79 17.58 -5.19C12.22 -7.64 6.27 -9 0 -9C-13.44 -9 -24.33 -19.89 -24.33 -33.33C-24.33 -46.77 -13.44 -57.67 0 -57.67H98.67C100.07 -45.52 100.05 -30.04 100.01 -10.09C100.01 -6.85 100 -3.48 100 0ZM10.06 100.01C6.83 100.01 3.47 100 0 100C-3.48 100 -6.85 100.01 -10.09 100.01C-51.83 100.09 -73.99 100.12 -87.06 87.06C-90.26 83.85 -92.67 80.11 -94.49 75.67H-8.64C-4.45 85.23 2.01 93.57 10.06 100.01Z",
  z: "M27 27H73V36.5L42 63.5H73V73H27V63.5L58 36.5H27Z",
} as const;

/** The mark as a standalone SVG string (favicons, app icons). */
export function logoSvg({ dark = false, size }: { dark?: boolean; size?: number } = {}) {
  const top = dark ? BRAND.violetOnDark : BRAND.violet, bottom = dark ? "#FFFFFF" : BRAND.navy;
  const dims = size ? ` width="${size}" height="${size}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BRAND.viewBox}"${dims}><path d="${BRAND.pieceTop}" fill="${top}"/><path d="${BRAND.pieceBottom}" fill="${bottom}"/><circle cx="50" cy="50" r="54" fill="${BRAND.gold}"/><path d="${BRAND.z}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round"/></svg>`;
}
