import "server-only";
import {
  AlignmentType, BorderStyle, Document, Footer, Header, ImageRun, Packer, PageNumber,
  PageOrientation, Paragraph, ShadingType, Table, TableLayoutType, TableCell, TableRow, TextRun, WidthType,
} from "docx";
import { Resvg } from "@resvg/resvg-js";
import type { Block, DocControl, DocumentContent } from "@/lib/zed/types";
import type { FormatStyle } from "@/lib/zed/styles";
import { flowSvg, orgChartSvg, type ChartVariant } from "@/lib/render/svg";
import { ratingFill } from "@/lib/render/shade";

export interface DocxOptions {
  content: DocumentContent;
  style: FormatStyle;
  control: DocControl;
  companyName: string;
  companyAddress?: string;
  letterhead: boolean;
  /** PNG/JPG bytes of the MSME's letterhead banner, if uploaded */
  letterheadImage?: { data: Buffer; type: "png" | "jpg"; width: number; height: number };
  /** Company logo, shown beside the company name when there is no letterhead banner */
  logoImage?: { data: Buffer; type: "png" | "jpg"; width: number; height: number };
  chartVariant?: ChartVariant;
  draft: boolean;
}

export const CONTENT_WIDTH_PX = { portrait: 620, landscape: 900 }; // usable width at 2 cm margins

const cased = (s: string, style: FormatStyle) => (style.headingCase === "upper" ? s.toUpperCase() : s);

function svgToPng(svg: string, maxWidth: number) {
  const r = new Resvg(svg, { fitTo: { mode: "width", value: maxWidth * 2 }, font: { loadSystemFonts: true } });
  const img = r.render();
  const scale = Math.min(1, maxWidth / (img.width / 2));
  return { data: img.asPng(), width: Math.round((img.width / 2) * scale), height: Math.round((img.height / 2) * scale) };
}

/** Column widths (twips) by content length, so "S" and "L" columns stay narrow and description columns get room. */
function columnWidths(columns: string[], rows: string[][], total: number): number[] {
  const weight = columns.map((c, i) => {
    const lens = rows.map((r) => (r[i] ?? "").length).sort((a, b) => a - b);
    const typical = lens.length ? lens[Math.floor(lens.length * 0.8)] : 0;
    const longestWord = Math.max(...c.split(/\s+/).map((w) => w.length));
    return Math.min(40, Math.max(3, longestWord + 2, Math.min(typical, 40), c.length / 2));
  });
  const sum = weight.reduce((a, b) => a + b, 0);
  return weight.map((w) => Math.floor((w / sum) * total));
}

function cellBorders(color = "9CA3AF") {
  const b = { style: BorderStyle.SINGLE, size: 4, color };
  return { top: b, bottom: b, left: b, right: b };
}

function blockToDocx(b: Block, s: FormatStyle, variant: ChartVariant, widthPx: number): (Paragraph | Table)[] {
  const size = Math.round(s.bodySizePt * 2);
  switch (b.type) {
    case "heading":
      return [new Paragraph({
        spacing: { before: b.level === 1 ? 280 : 200, after: 100 },
        children: [new TextRun({ text: cased(b.text, s), bold: true, color: s.headingColor, size: size + (4 - b.level) * 4 })],
      })];
    case "paragraph":
      return [new Paragraph({ spacing: { after: 120 }, alignment: AlignmentType.JUSTIFIED, children: [new TextRun({ text: b.text, size })] })];
    case "bullets":
      return b.items.map((t) => new Paragraph({ bullet: { level: 0 }, spacing: { after: 60 }, children: [new TextRun({ text: t, size })] }));
    case "numbered":
      return b.items.map((t, i) => new Paragraph({
        indent: { left: 360, hanging: 360 }, spacing: { after: 60 },
        children: [new TextRun({ text: `${i + 1}.\t`, size, bold: true }), new TextRun({ text: t, size })],
      }));
    case "table": {
      const head = new TableRow({
        tableHeader: true,
        children: b.columns.map((c) => new TableCell({
          borders: cellBorders(),
          verticalAlign: "center",
          shading: { type: ShadingType.CLEAR, color: "auto", fill: s.tableHeaderFill },
          children: [new Paragraph({ children: [new TextRun({ text: c, bold: true, size: size - 2, color: s.tableHeaderText })] })],
        })),
      });
      const rows = b.rows.map((r) => new TableRow({
        children: b.columns.map((_, i) => new TableCell({
          borders: cellBorders(),
          shading: ratingFill(r[i] ?? "") ? { type: ShadingType.CLEAR, color: "auto", fill: ratingFill(r[i] ?? "")! } : undefined,
          children: [new Paragraph({ children: [new TextRun({ text: r[i] ?? "", size: size - 2 })] })],
        })),
      }));
      const out: (Paragraph | Table)[] = [];
      if (b.caption) out.push(new Paragraph({ spacing: { before: 120, after: 60 }, children: [new TextRun({ text: b.caption, bold: true, italics: true, size, color: s.accentColor })] }));
      const widths = columnWidths(b.columns, b.rows, widthPx * 15);
      out.push(new Table({ width: { size: widthPx * 15, type: WidthType.DXA }, columnWidths: widths, layout: TableLayoutType.FIXED, rows: [head, ...rows] }));
      out.push(new Paragraph({ text: "" }));
      return out;
    }
    case "orgchart":
    case "flow": {
      const svg = b.type === "orgchart" ? orgChartSvg(b.nodes, s, variant) : flowSvg(b.steps, s);
      const png = svgToPng(svg, widthPx);
      const out: (Paragraph | Table)[] = [];
      if (b.type === "flow" && b.caption) out.push(new Paragraph({ children: [new TextRun({ text: b.caption, bold: true, size, color: s.accentColor })] }));
      out.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new ImageRun({ type: "png", data: png.data, transformation: { width: png.width, height: png.height } })],
      }));
      return out;
    }
    case "signoff":
      return [
        new Paragraph({ text: "", spacing: { before: 400 } }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({ children: b.roles.map(() => new TableCell({ borders: cellBorders("FFFFFF"), children: [new Paragraph({ spacing: { before: 600 }, children: [new TextRun({ text: "______________________", size })] })] })) }),
            new TableRow({ children: b.roles.map((r) => new TableCell({ borders: cellBorders("FFFFFF"), children: [new Paragraph({ children: [new TextRun({ text: r, bold: true, size })] })] })) }),
          ],
        }),
      ];
  }
}

function header(o: DocxOptions): Header {
  const s = o.style, size = 16;
  const line = s.header === "plain" ? "000000" : s.accentColor;
  const children: (Paragraph | Table)[] = [];
  if (o.letterhead && o.letterheadImage) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new ImageRun({ type: o.letterheadImage.type, data: o.letterheadImage.data, transformation: { width: o.letterheadImage.width, height: o.letterheadImage.height } })],
    }));
  }
  const band = s.header === "band";
  const companyCell = new TableCell({
    borders: cellBorders(line), width: { size: 34, type: WidthType.PERCENTAGE },
    shading: band ? { type: ShadingType.CLEAR, color: "auto", fill: s.headingColor } : undefined,
    children: [
      ...(o.logoImage ? [new Paragraph({ children: [new ImageRun({ type: o.logoImage.type, data: o.logoImage.data, transformation: { width: o.logoImage.width, height: o.logoImage.height } })] })] : []),
      new Paragraph({ children: [new TextRun({ text: o.companyName.toUpperCase(), bold: true, size: 22, color: band ? "FFFFFF" : s.headingColor })] }),
      ...(o.companyAddress ? [new Paragraph({ children: [new TextRun({ text: o.companyAddress, size: 14, color: band ? "FFFFFF" : "4B5563" })] })] : []),
    ],
  });
  const titleCell = new TableCell({
    borders: cellBorders(line), verticalAlign: "center",
    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: cased(o.content.title, s), bold: true, size: 24, color: s.headingColor })] })],
  });
  const rows: [string, string][] = [["Doc No", o.control.docNo], ["Issue Date", o.control.issueDate], ["Rev No", o.control.revision], ["Rev Date", o.control.revisionDate]];
  const controlCell = new TableCell({
    borders: cellBorders(line), width: { size: 28, type: WidthType.PERCENTAGE },
    children: rows.map(([k, v]) => new Paragraph({ children: [new TextRun({ text: `${k}: `, bold: true, size }), new TextRun({ text: v, size })] })),
  });
  const showCompany = o.letterhead && !o.letterheadImage;
  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ children: showCompany ? [companyCell, titleCell, controlCell] : [titleCell, controlCell] })],
  }));
  if (s.header === "rule") {
    children.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: s.accentColor, space: 2 } }, children: [] }));
  }
  return new Header({ children });
}

export async function buildDocx(o: DocxOptions): Promise<Buffer> {
  const variant = o.chartVariant ?? (o.style.header === "box" ? "boxes" : o.style.header === "band" ? "cards" : "rounded");
  const landscape = o.control.orientation === "landscape";
  const body = o.content.blocks.flatMap((b) => blockToDocx(b, o.style, variant, CONTENT_WIDTH_PX[o.control.orientation]));
  const doc = new Document({
    creator: o.companyName,
    title: o.content.title,
    styles: { default: { document: { run: { font: { ascii: o.style.docxFont, hAnsi: o.style.docxFont, cs: "Nirmala UI", eastAsia: o.style.docxFont }, size: Math.round(o.style.bodySizePt * 2) } } } },
    sections: [{
      properties: {
        page: {
          size: landscape ? { orientation: PageOrientation.LANDSCAPE } : undefined,
          margin: { top: 2100, bottom: 1100, left: 1000, right: 1000, header: 450 },
        },
      },
      headers: { default: header(o) },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: `${o.draft ? "DRAFT  |  " : ""}${o.control.docNo}  |  Rev ${o.control.revision}  |  Page `, size: 16, color: "6B7280" }),
              new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "6B7280" }),
              new TextRun({ text: " of ", size: 16, color: "6B7280" }),
              new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: "6B7280" }),
            ],
          })],
        }),
      },
      children: body,
    }],
  });
  return Packer.toBuffer(doc);
}
