import "server-only";
import {
  AlignmentType, BorderStyle, Document, Footer, Header, ImageRun, Packer, PageNumber,
  Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
} from "docx";
import { Resvg } from "@resvg/resvg-js";
import type { Block, DocControl, DocumentContent } from "@/lib/zed/types";
import type { FormatStyle } from "@/lib/zed/styles";
import { flowSvg, orgChartSvg, type ChartVariant } from "@/lib/render/svg";

export interface DocxOptions {
  content: DocumentContent;
  style: FormatStyle;
  control: DocControl;
  companyName: string;
  companyAddress?: string;
  letterhead: boolean;
  /** PNG/JPG bytes of the MSME's letterhead banner, if uploaded */
  letterheadImage?: { data: Buffer; type: "png" | "jpg"; width: number; height: number };
  chartVariant?: ChartVariant;
  draft: boolean;
}

const A4_CONTENT_WIDTH_PX = 620; // usable width at 2 cm margins

const cased = (s: string, style: FormatStyle) => (style.headingCase === "upper" ? s.toUpperCase() : s);

function svgToPng(svg: string, maxWidth: number) {
  const r = new Resvg(svg, { fitTo: { mode: "width", value: maxWidth * 2 }, font: { loadSystemFonts: true } });
  const img = r.render();
  const scale = Math.min(1, maxWidth / (img.width / 2));
  return { data: img.asPng(), width: Math.round((img.width / 2) * scale), height: Math.round((img.height / 2) * scale) };
}

function cellBorders(color = "9CA3AF") {
  const b = { style: BorderStyle.SINGLE, size: 4, color };
  return { top: b, bottom: b, left: b, right: b };
}

function blockToDocx(b: Block, s: FormatStyle, variant: ChartVariant): (Paragraph | Table)[] {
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
          shading: { type: ShadingType.CLEAR, color: "auto", fill: s.tableHeaderFill },
          children: [new Paragraph({ children: [new TextRun({ text: c, bold: true, size: size - 2, color: s.tableHeaderText })] })],
        })),
      });
      const rows = b.rows.map((r) => new TableRow({
        children: b.columns.map((_, i) => new TableCell({
          borders: cellBorders(),
          children: [new Paragraph({ children: [new TextRun({ text: r[i] ?? "", size: size - 2 })] })],
        })),
      }));
      const out: (Paragraph | Table)[] = [];
      if (b.caption) out.push(new Paragraph({ spacing: { before: 120, after: 60 }, children: [new TextRun({ text: b.caption, bold: true, italics: true, size, color: s.accentColor })] }));
      out.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [head, ...rows] }));
      out.push(new Paragraph({ text: "" }));
      return out;
    }
    case "orgchart":
    case "flow": {
      const svg = b.type === "orgchart" ? orgChartSvg(b.nodes, s, variant) : flowSvg(b.steps, s);
      const png = svgToPng(svg, A4_CONTENT_WIDTH_PX);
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

function controlTable(o: DocxOptions): Table {
  const s = o.style, size = 16;
  const cell = (label: string, value: string) => new TableCell({
    borders: cellBorders(s.header === "plain" ? "000000" : s.accentColor),
    children: [new Paragraph({ children: [new TextRun({ text: `${label}: `, bold: true, size }), new TextRun({ text: value, size })] })],
  });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ children: [cell("Doc No", o.control.docNo), cell("Rev", o.control.revision), cell("Effective", o.control.effectiveDate)] }),
      new TableRow({ children: [cell("Prepared by", o.control.preparedBy), cell("Approved by", o.control.approvedBy), cell("Status", o.draft ? "DRAFT" : "Controlled copy")] }),
    ],
  });
}

function header(o: DocxOptions): Header {
  const s = o.style;
  const children: (Paragraph | Table)[] = [];
  if (o.letterhead && o.letterheadImage) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new ImageRun({ type: o.letterheadImage.type, data: o.letterheadImage.data, transformation: { width: o.letterheadImage.width, height: o.letterheadImage.height } })],
    }));
  } else if (o.letterhead) {
    const band = s.header === "band";
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      shading: band ? { type: ShadingType.CLEAR, color: "auto", fill: s.headingColor } : undefined,
      border: s.header === "rule" ? { bottom: { style: BorderStyle.SINGLE, size: 12, color: s.accentColor, space: 4 } } : undefined,
      children: [new TextRun({ text: o.companyName.toUpperCase(), bold: true, size: 28, color: band ? "FFFFFF" : s.headingColor })],
    }));
    if (o.companyAddress) {
      children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: o.companyAddress, size: 16, color: "4B5563" })] }));
    }
  }
  children.push(new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 80, after: 80 },
    children: [new TextRun({ text: cased(o.content.title, s), bold: true, size: 26, color: s.headingColor })],
  }));
  children.push(controlTable(o));
  return new Header({ children });
}

export async function buildDocx(o: DocxOptions): Promise<Buffer> {
  const variant = o.chartVariant ?? (o.style.header === "box" ? "boxes" : o.style.header === "band" ? "cards" : "rounded");
  const body = o.content.blocks.flatMap((b) => blockToDocx(b, o.style, variant));
  const doc = new Document({
    creator: o.companyName,
    title: o.content.title,
    styles: { default: { document: { run: { font: o.style.docxFont, size: Math.round(o.style.bodySizePt * 2) } } } },
    sections: [{
      properties: { page: { margin: { top: 2600, bottom: 1100, left: 1130, right: 1130, header: 500 } } },
      headers: { default: header(o) },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: `${o.control.docNo}  |  Rev ${o.control.revision}  |  Page `, size: 16, color: "6B7280" }),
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
