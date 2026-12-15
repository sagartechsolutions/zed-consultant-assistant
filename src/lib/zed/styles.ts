/**
 * Format styles. Each MSME project picks one as its default; any document
 * can override it. Every style is print-safe on A4.
 */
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
  tableHeaderFill: string;
  tableHeaderText: string;
  /** How the document control block is drawn */
  header: "band" | "rule" | "box" | "plain";
  headingCase: "title" | "upper";
}

export const STYLES: FormatStyle[] = [
  {
    id: "classic", name: "Classic", description: "Traditional ISO manual look, boxed header, serif body",
    docxFont: "Cambria", cssFont: "Cambria, Georgia, 'Times New Roman', serif", bodySizePt: 11,
    headingColor: "1F2937", accentColor: "374151", tableHeaderFill: "E5E7EB", tableHeaderText: "111827",
    header: "box", headingCase: "title",
  },
  {
    id: "corporate", name: "Corporate Blue", description: "Blue band header, clean sans-serif, blue table heads",
    docxFont: "Calibri", cssFont: "Calibri, 'Segoe UI', Arial, sans-serif", bodySizePt: 11,
    headingColor: "1E3A8A", accentColor: "2563EB", tableHeaderFill: "1E3A8A", tableHeaderText: "FFFFFF",
    header: "band", headingCase: "title",
  },
  {
    id: "modern", name: "Modern Teal", description: "Teal accents, thin rule under header, airy spacing",
    docxFont: "Segoe UI", cssFont: "'Segoe UI', Inter, Arial, sans-serif", bodySizePt: 10.5,
    headingColor: "0F766E", accentColor: "14B8A6", tableHeaderFill: "CCFBF1", tableHeaderText: "134E4A",
    header: "rule", headingCase: "title",
  },
  {
    id: "minimal", name: "Minimal", description: "Black and white, no colour, ideal for photocopies",
    docxFont: "Arial", cssFont: "Arial, Helvetica, sans-serif", bodySizePt: 10.5,
    headingColor: "000000", accentColor: "000000", tableHeaderFill: "FFFFFF", tableHeaderText: "000000",
    header: "plain", headingCase: "upper",
  },
  {
    id: "green", name: "Green Industry", description: "Green band, suited to environment and energy documents",
    docxFont: "Verdana", cssFont: "Verdana, Geneva, sans-serif", bodySizePt: 10,
    headingColor: "166534", accentColor: "16A34A", tableHeaderFill: "166534", tableHeaderText: "FFFFFF",
    header: "band", headingCase: "upper",
  },
  {
    id: "maroon", name: "Executive Maroon", description: "Maroon headings, serif, formal look for policies",
    docxFont: "Georgia", cssFont: "Georgia, 'Times New Roman', serif", bodySizePt: 11,
    headingColor: "7F1D1D", accentColor: "B91C1C", tableHeaderFill: "FEE2E2", tableHeaderText: "7F1D1D",
    header: "rule", headingCase: "title",
  },
  {
    id: "slate", name: "Slate Grid", description: "Grey grid header with orange accent, compact tables",
    docxFont: "Tahoma", cssFont: "Tahoma, Verdana, sans-serif", bodySizePt: 10,
    headingColor: "334155", accentColor: "EA580C", tableHeaderFill: "334155", tableHeaderText: "FFFFFF",
    header: "box", headingCase: "upper",
  },
];

export const styleById = (id: string | null | undefined): FormatStyle =>
  STYLES.find((s) => s.id === id) ?? STYLES[0];
