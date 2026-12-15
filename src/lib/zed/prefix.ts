/** Short company prefix for document numbers, e.g. "Sarvadnya Engineering" -> "SE". */
export function companyPrefix(name: string): string {
  const words = name.replace(/[^A-Za-z ]/g, " ").split(/\s+/).filter(Boolean)
    .filter((w) => w.length > 1 && !/^(pvt|private|ltd|limited|llp|and|the|of|ms)$/i.test(w));
  return words.map((w) => w[0]).join("").slice(0, 4).toUpperCase() || "MSME";
}
