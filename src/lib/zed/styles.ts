/**
 * Format styles. A style is a whole design, not only colours:
 * header layout, heading look, table look, list marks, spacing, font and size.
 * Each MSME project picks one as its default; any document can override it.
 * Every style is print-safe on A4 and renders the same on screen, in print and in Word.
 */
export type HeaderLayout =
  | "grid"    // ISO 3-cell box: company | title | document control
  | "banner"  // full-width coloured title band, control details in a strip below
  | "letter"  // centred company name with rule, centred title, control line on the right
  | "form"    // government-form look: double borders, company row on top, title and control below
  | "minimal"; // title on the left, one small grey control line, no boxes

export type HeadingLook = "plain" | "bar" | "underline" | "boxed";
export type TableLook = "grid" | "striped" | "lines" | "bold";
export type ListMark = "dot" | "dash" | "arrow" | "square";
export type Spacing = "compact" | "normal" | "airy";

export interface FormatStyle {
  id: string;
  name: string;
  description: string;
  /** Font used in DOCX (must exist on typical Windows/Office installs) */
  docxFont: string;
  /** CSS font stack for screen and PDF */
  cssFont: string;
  bodySizePt: number;
  headingColor: string; // hex without '#'
  accentColor: string;
  /** Light tint of the accent, for bars, stripes and boxes */
  tintColor: string;
  tableHeaderFill: string;
  tableHeaderText: string;
  layout: HeaderLayout;
  headings: HeadingLook;
  tables: TableLook;
  list: ListMark;
  spacing: Spacing;
  headingCase: "title" | "upper";
  /** Back-compat: org chart look follows the style unless the user picks one */
  chart: "boxes" | "rounded" | "cards";
}

export const STYLES: FormatStyle[] = [
  {
    id: "classic", name: "Classic ISO", description: "Boxed 3-part header, serif text, full grid tables. The familiar ISO manual look.",
    docxFont: "Cambria", cssFont: "Cambria, Georgia, 'Times New Roman', serif", bodySizePt: 11,
    headingColor: "1F2937", accentColor: "374151", tintColor: "F3F4F6", tableHeaderFill: "E5E7EB", tableHeaderText: "111827",
    layout: "grid", headings: "plain", tables: "grid", list: "dot", spacing: "normal", headingCase: "title", chart: "boxes",
  },
  {
    id: "corporate", name: "Corporate Banner", description: "Blue title band across the page, shaded heading bars, striped tables.",
    docxFont: "Calibri", cssFont: "Calibri, 'Segoe UI', Arial, sans-serif", bodySizePt: 11,
    headingColor: "1E3A8A", accentColor: "2563EB", tintColor: "DBEAFE", tableHeaderFill: "1E3A8A", tableHeaderText: "FFFFFF",
    layout: "banner", headings: "bar", tables: "striped", list: "square", spacing: "normal", headingCase: "title", chart: "cards",
  },
  {
    id: "modern", name: "Modern Letter", description: "Centred company name like a letterhead, underlined headings, open tables with lines only.",
    docxFont: "Segoe UI", cssFont: "'Segoe UI', Inter, Arial, sans-serif", bodySizePt: 10.5,
    headingColor: "0F766E", accentColor: "14B8A6", tintColor: "CCFBF1", tableHeaderFill: "F0FDFA", tableHeaderText: "134E4A",
    layout: "letter", headings: "underline", tables: "lines", list: "dash", spacing: "airy", headingCase: "title", chart: "rounded",
  },
  {
    id: "form", name: "Government Form", description: "Double-bordered form layout, boxed section headings, bold grid tables. Looks like an official register.",
    docxFont: "Arial", cssFont: "Arial, Helvetica, sans-serif", bodySizePt: 10,
    headingColor: "111827", accentColor: "111827", tintColor: "F3F4F6", tableHeaderFill: "D1D5DB", tableHeaderText: "111827",
    layout: "form", headings: "boxed", tables: "bold", list: "dot", spacing: "compact", headingCase: "upper", chart: "boxes",
  },
  {
    id: "minimal", name: "Minimal Print", description: "No boxes and no colour. Title, one control line, clean text. Best for photocopies.",
    docxFont: "Arial", cssFont: "Arial, Helvetica, sans-serif", bodySizePt: 10.5,
    headingColor: "000000", accentColor: "000000", tintColor: "FFFFFF", tableHeaderFill: "FFFFFF", tableHeaderText: "000000",
    layout: "minimal", headings: "plain", tables: "lines", list: "dash", spacing: "normal", headingCase: "upper", chart: "boxes",
  },
  {
    id: "executive", name: "Executive", description: "Maroon serif letter style with underlined headings. Formal look for policies and manuals.",
    docxFont: "Georgia", cssFont: "Georgia, 'Times New Roman', serif", bodySizePt: 11,
    headingColor: "7F1D1D", accentColor: "B91C1C", tintColor: "FEE2E2", tableHeaderFill: "FEE2E2", tableHeaderText: "7F1D1D",
    layout: "letter", headings: "underline", tables: "grid", list: "arrow", spacing: "airy", headingCase: "title", chart: "rounded",
  },
  {
    id: "shopfloor", name: "Shop-floor Display", description: "Large bold text, green banner, boxed headings. For SOPs and posters displayed at machines.",
    docxFont: "Verdana", cssFont: "Verdana, Geneva, sans-serif", bodySizePt: 12,
    headingColor: "166534", accentColor: "16A34A", tintColor: "DCFCE7", tableHeaderFill: "166534", tableHeaderText: "FFFFFF",
    layout: "banner", headings: "boxed", tables: "bold", list: "square", spacing: "airy", headingCase: "upper", chart: "cards",
  },
  {
    id: "slate", name: "Slate Compact", description: "Grey box header with orange heading bars and compact striped tables. Fits more on a page.",
    docxFont: "Tahoma", cssFont: "Tahoma, Verdana, sans-serif", bodySizePt: 9.5,
    headingColor: "334155", accentColor: "EA580C", tintColor: "FFEDD5", tableHeaderFill: "334155", tableHeaderText: "FFFFFF",
    layout: "grid", headings: "bar", tables: "striped", list: "arrow", spacing: "compact", headingCase: "upper", chart: "boxes",
  },
];

/** Old style ids from earlier versions map to the closest new design. */
const ALIASES: Record<string, string> = { green: "shopfloor", maroon: "executive" };

export const styleById = (id: string | null | undefined): FormatStyle =>
  STYLES.find((s) => s.id === (ALIASES[id ?? ""] ?? id)) ?? STYLES[0];

export const LIST_MARK: Record<ListMark, string> = { dot: "•", dash: "–", arrow: "➤", square: "▪" };

/** Paragraph spacing in points (after paragraph) and line height. */
export const SPACING: Record<Spacing, { after: number; line: number }> = {
  compact: { after: 3, line: 1.3 },
  normal: { after: 6, line: 1.45 },
  airy: { after: 9, line: 1.6 },
};

// How content is presented, chosen when writing a document.
export type Presentation = "auto" | "text" | "tables";
export const PRESENTATIONS: { id: Presentation; name: string; hint: string }[] = [
  { id: "auto", name: "Best fit", hint: "Text for policies and SOPs, tables only for registers and checksheets" },
  { id: "text", name: "Text form", hint: "Headings, paragraphs and numbered steps. Tables only where a form must be filled" },
  { id: "tables", name: "Table form", hint: "Structured tables wherever possible" },
];
