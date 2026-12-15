/**
 * Colour for register cells that hold a rating, so HIRA and risk registers
 * read like the hand-made ones (red / amber / green). Returns a hex fill
 * without '#', or null for ordinary cells.
 */
export function ratingFill(text: string): string | null {
  const t = text.trim().toLowerCase();
  if (!t || t.length > 24) return null;
  if (/^(very high|high|critical|significant|not ok|nc)\b/.test(t)) return "FCA5A5";
  if (/^(medium|moderate|partially|partial)\b/.test(t)) return "FDE68A";
  if (/^(low|ok|acceptable|negligible)\b/.test(t)) return "BBF7D0";
  return null;
}
