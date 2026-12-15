import "server-only";
import {
  AlignmentType, BorderStyle, Document, Footer, Header, ImageRun, Packer, PageNumber,
  PageOrientation, Paragraph, ShadingType, Table, TableLayoutType, TableCell, TableRow, TextRun, WidthType,
} from "docx";
import { Resvg } from "@resvg/resvg-js";
import type { Block, DocControl, DocumentContent } from "@/lib/zed/types";
import { LIST_MARK, SPACING, type FormatStyle } from "@/lib/zed/styles";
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

/** A4 with Word's "Normal" margins (2.54 cm = 1440 twips each side). 1 px = 15 twips at 96 dpi. */
export const A4 = { width: 11906, height: 16838, margin: 1440, header: 708, footer: 708 };
export const CONTENT_WIDTH_PX = { portrait: Math.floor((A4.width - 2 * A4.margin) / 15), landscape: Math.floor((A4.height - 2 * A4.margin) / 15) };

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

function cellBorders(color = "9CA3AF", size = 4, style: (typeof BorderStyle)[keyof typeof BorderStyle] = BorderStyle.SINGLE) {
  const b = { style, size, color };
  return { top: b, bottom: b, left: b, right: b };
}
const NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NONE, bottom: NONE, left: NONE, right: NONE };

function headingPara(text: string, level: number, s: FormatStyle): Paragraph {
  const size = Math.round(s.bodySizePt * 2) + (4 - level) * 4;
  const sp = SPACING[s.spacing];
  const look = level > 2 && s.headings !== "underline" ? "plain" : s.headings;
  const line = { style: BorderStyle.SINGLE, size: 8, color: s.accentColor, space: 2 };
  return new Paragraph({
    spacing: { before: (level === 1 ? 14 : 10) * 20 * (s.spacing === "compact" ? 0.7 : 1), after: sp.after * 20 + 40 },
    shading: look === "bar" || look === "boxed" ? { type: ShadingType.CLEAR, color: "auto", fill: s.tintColor }
      : look === "filled" ? { type: ShadingType.CLEAR, color: "auto", fill: s.accentColor } : undefined,
    border: look === "bar" ? { left: { style: BorderStyle.SINGLE, size: 36, color: s.accentColor, space: 4 } }
      : look === "underline" ? { bottom: line }
      : look === "ruled" ? { top: { style: BorderStyle.SINGLE, size: 6, color: s.accentColor, space: 4 } }
      : look === "boxed" ? { top: line, bottom: line, left: line, right: line } : undefined,
    children: [new TextRun({ text: cased(text, s), bold: true, color: look === "filled" ? "FFFFFF" : s.headingColor, size, characterSpacing: look === "ruled" ? 12 : undefined })],
  });
}

function blockToDocx(b: Block, s: FormatStyle, variant: ChartVariant, widthPx: number): (Paragraph | Table)[] {
  const size = Math.round(s.bodySizePt * 2);
  const sp = SPACING[s.spacing];
  const lineSpacing = Math.round(sp.line * 240 / 1.15);
  switch (b.type) {
    case "heading":
      return [headingPara(b.text, b.level, s)];
    case "paragraph":
      return [new Paragraph({ spacing: { after: sp.after * 20, line: lineSpacing }, alignment: AlignmentType.JUSTIFIED, children: [new TextRun({ text: b.text, size })] })];
    case "bullets":
      return b.items.map((t) => new Paragraph({
        indent: { left: 400, hanging: 260 }, spacing: { after: 40, line: lineSpacing },
        children: [new TextRun({ text: `${LIST_MARK[s.list]}\t`, size, color: s.accentColor }), new TextRun({ text: t, size })],
      }));
    case "numbered":
      return b.items.map((t, i) => new Paragraph({
        indent: { left: 400, hanging: 400 }, spacing: { after: 40, line: lineSpacing },
        children: [new TextRun({ text: `${i + 1}.\t`, size, bold: true, color: s.accentColor }), new TextRun({ text: t, size })],
      }));
    case "table": {
      const cellPad = s.spacing === "compact" ? 40 : 80;
      const borderFor = (isHead: boolean) => {
        if (s.tables === "lines") {
          const strong = { style: BorderStyle.SINGLE, size: 10, color: s.accentColor };
          const thin = { style: BorderStyle.SINGLE, size: 4, color: "D1D5DB" };
          return { top: isHead ? strong : NONE, bottom: isHead ? strong : thin, left: NONE, right: NONE };
        }
        if (s.tables === "modern") {
          const thin = { style: BorderStyle.SINGLE, size: 4, color: "E5E7EB" };
          return { top: NONE, bottom: isHead ? NONE : thin, left: NONE, right: NONE };
        }
        if (s.tables === "bold") return cellBorders("374151", 10);
        if (s.tables === "striped") return cellBorders("E5E7EB", 4);
        return cellBorders();
      };
      const head = new TableRow({
        tableHeader: true,
        children: b.columns.map((c) => new TableCell({
          borders: borderFor(true), verticalAlign: "center",
          margins: { top: cellPad, bottom: cellPad, left: 100, right: 100 },
          shading: s.tableHeaderFill !== "FFFFFF" ? { type: ShadingType.CLEAR, color: "auto", fill: s.tableHeaderFill } : undefined,
          children: [new Paragraph({ children: [new TextRun({ text: c, bold: true, size: size - 2, color: s.tableHeaderText })] })],
        })),
      });
      const rows = b.rows.map((r, ri) => new TableRow({
        children: b.columns.map((_, i) => {
          const rating = ratingFill(r[i] ?? "");
          const fill = rating ?? (s.tables === "striped" && ri % 2 === 1 ? s.tintColor : undefined);
          return new TableCell({
            borders: borderFor(false),
            margins: { top: cellPad, bottom: cellPad, left: 100, right: 100 },
            shading: fill ? { type: ShadingType.CLEAR, color: "auto", fill } : undefined,
            children: [new Paragraph({ children: [new TextRun({ text: r[i] ?? "", size: size - 2 })] })],
          });
        }),
      }));
      const out: (Paragraph | Table)[] = [];
      if (b.caption) out.push(new Paragraph({ spacing: { before: 120, after: 60 }, children: [new TextRun({ text: b.caption, bold: true, italics: true, size, color: s.accentColor })] }));
      const widths = columnWidths(b.columns, b.rows, widthPx * 15);
      out.push(new Table({
        width: { size: widthPx * 15, type: WidthType.DXA }, columnWidths: widths, layout: TableLayoutType.FIXED, rows: [head, ...rows],
        borders: s.tables === "bold" ? cellBorders("111827", 16) : undefined,
      }));
      out.push(new Paragraph({ text: "", spacing: { after: sp.after * 10 } }));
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
            new TableRow({ children: b.roles.map(() => new TableCell({ borders: noBorders, children: [new Paragraph({ spacing: { before: 600 }, children: [new TextRun({ text: "______________________", size })] })] })) }),
            new TableRow({ children: b.roles.map((r) => new TableCell({ borders: noBorders, children: [new Paragraph({ children: [new TextRun({ text: r, bold: true, size })] })] })) }),
          ],
        }),
      ];
  }
}

function img(i: NonNullable<DocxOptions["logoImage"]>) {
  return new ImageRun({ type: i.type, data: i.data, transformation: { width: i.width, height: i.height } });
}

function header(o: DocxOptions): Header {
  const s = o.style, small = 15;
  const title = cased(o.content.title, s);
  const banner = o.letterhead && !!o.letterheadImage;
  const showCompany = o.letterhead && !banner;
  const ctl: [string, string][] = [["Doc No", o.control.docNo], ["Issue Date", o.control.issueDate], ["Rev No", o.control.revision], ["Rev Date", o.control.revisionDate]];
  const children: (Paragraph | Table)[] = [];
  if (banner) children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [img(o.letterheadImage!)] }));
  const logoPara = (align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.LEFT) =>
    showCompany && o.logoImage ? [new Paragraph({ alignment: align, children: [img(o.logoImage)] })] : [];
  const ctlLines = () => ctl.map(([k, v]) => new Paragraph({ children: [new TextRun({ text: `${k}: `, bold: true, size: small }), new TextRun({ text: v, size: small })] }));
  const companyName = (size: number, color: string, align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.LEFT) =>
    new Paragraph({ alignment: align, children: [new TextRun({ text: o.companyName.toUpperCase(), bold: true, size, color })] });
  const address = (color: string, align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.LEFT) =>
    o.companyAddress ? [new Paragraph({ alignment: align, children: [new TextRun({ text: o.companyAddress, size: 14, color })] })] : [];
  const line = cellBorders(s.accentColor);

  const fill = (color: string) => ({ type: ShadingType.CLEAR, color: "auto", fill: color });
  switch (s.layout) {
    case "stripe": {
      const side = showCompany
        ? [...logoPara(), companyName(19, "FFFFFF"), ...(o.companyAddress ? [new Paragraph({ children: [new TextRun({ text: o.companyAddress, size: 14, color: "FFFFFF" })] })] : [])]
        : [new Paragraph({ children: [new TextRun({ text: o.control.docNo.split("/").slice(-2).join(" / "), bold: true, size: 18, color: "FFFFFF" })] })];
      const half = (pairs: [string, string][]) => pairs.map(([k, v]) => new Paragraph({ children: [new TextRun({ text: `${k}: `, bold: true, size: small }), new TextRun({ text: v, size: small, color: "4B5563" })] }));
      const edge = { style: BorderStyle.SINGLE, size: 6, color: s.accentColor };
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: edge, bottom: edge, left: edge, right: edge, insideHorizontal: NONE, insideVertical: NONE },
        rows: [new TableRow({ children: [
          new TableCell({ width: { size: 24, type: WidthType.PERCENTAGE }, verticalAlign: "center", shading: fill(s.accentColor), margins: { top: 80, bottom: 80, left: 140, right: 140 }, borders: noBorders, children: side }),
          new TableCell({ borders: noBorders, margins: { top: 80, bottom: 80, left: 160, right: 120 }, children: [
            new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: title, bold: true, size: 28, color: s.headingColor })] }),
            new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.SINGLE, size: 4, color: s.tintColor }, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
              rows: [new TableRow({ children: [new TableCell({ borders: noBorders, children: half(ctl.slice(0, 2)) }), new TableCell({ borders: noBorders, children: half(ctl.slice(2)) })] })] }),
          ] }),
        ] })],
      }));
      break;
    }
    case "ribbon": {
      const left = showCompany ? [...logoPara(), companyName(20, s.headingColor), ...address("4B5563")] : [new Paragraph("")];
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE }, borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
        rows: [new TableRow({ children: [
          new TableCell({ borders: noBorders, verticalAlign: "bottom", children: left }),
          new TableCell({ borders: noBorders, width: { size: 36, type: WidthType.PERCENTAGE }, verticalAlign: "bottom",
            children: ctl.map(([k, v]) => new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `${k}: `, size: small, color: "4B5563" }), new TextRun({ text: v, bold: true, size: small })] })) }),
        ] })],
      }));
      children.push(new Paragraph({ spacing: { before: 160, after: 60 }, children: [new TextRun({ text: title, bold: true, size: 34, color: s.headingColor })] }));
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE }, borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
        rows: [new TableRow({ height: { value: 100, rule: "exact" }, children: [
          new TableCell({ borders: noBorders, width: { size: 18, type: WidthType.PERCENTAGE }, shading: fill(s.accentColor), children: [new Paragraph({ children: [new TextRun({ text: "", size: 2 })] })] }),
          new TableCell({ borders: noBorders, shading: fill(s.tintColor), children: [new Paragraph({ children: [new TextRun({ text: "", size: 2 })] })] }),
        ] })],
      }));
      break;
    }
    case "card": {
      if (showCompany) {
        children.push(...logoPara());
        children.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: o.companyName.toUpperCase(), bold: true, size: 20, color: s.headingColor }), ...(o.companyAddress ? [new TextRun({ text: `   ${o.companyAddress}`, size: 14, color: "6B7280" })] : [])] }));
      }
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: NONE, bottom: NONE, right: NONE, left: { style: BorderStyle.SINGLE, size: 36, color: s.accentColor }, insideHorizontal: NONE, insideVertical: NONE },
        rows: [new TableRow({ children: [new TableCell({
          shading: fill(s.tintColor), margins: { top: 120, bottom: 120, left: 200, right: 160 },
          borders: { top: NONE, bottom: NONE, right: NONE, left: { style: BorderStyle.SINGLE, size: 36, color: s.accentColor } },
          children: [
            new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: title, bold: true, size: 28, color: s.headingColor })] }),
            new Paragraph({ children: ctl.flatMap(([k, v], i) => [new TextRun({ text: `${i ? "     " : ""}${k} `, bold: true, size: small, color: s.headingColor }), new TextRun({ text: v, size: small })]) }),
          ],
        })] })],
      }));
      break;
    }
    case "frame": {
      const dbl = { style: BorderStyle.DOUBLE, size: 6, color: s.accentColor };
      const inner: Paragraph[] = [];
      if (showCompany) {
        inner.push(...logoPara(AlignmentType.CENTER));
        inner.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: o.companyName.toUpperCase(), bold: true, size: 26, color: s.headingColor, characterSpacing: 40 })] }));
        if (o.companyAddress) inner.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: o.companyAddress, italics: true, size: 15, color: "4B5563" })] }));
        inner.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 40, after: 40 }, children: [new TextRun({ text: "◆  ◆  ◆", size: 14, color: s.accentColor })] }));
      }
      inner.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: title, bold: true, size: 28, color: s.headingColor })] }));
      inner.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60 }, children: [new TextRun({ text: ctl.map(([k, v]) => `${k}: ${v}`).join("   ◆   "), size: small, color: "4B5563" })] }));
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: { top: dbl, bottom: dbl, left: dbl, right: dbl, insideHorizontal: NONE, insideVertical: NONE },
        rows: [new TableRow({ children: [new TableCell({ borders: { top: dbl, bottom: dbl, left: dbl, right: dbl }, margins: { top: 120, bottom: 120, left: 200, right: 200 }, children: inner })] })],
      }));
      break;
    }
    case "banner": {
      if (showCompany) {
        children.push(...logoPara());
        children.push(new Paragraph({ children: [new TextRun({ text: o.companyName.toUpperCase(), bold: true, size: 21, color: s.headingColor }), ...(o.companyAddress ? [new TextRun({ text: `   ${o.companyAddress}`, size: 14, color: "4B5563" })] : [])] }));
      }
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({ children: [new TableCell({ columnSpan: 4, borders: noBorders, shading: { type: ShadingType.CLEAR, color: "auto", fill: s.headingColor }, margins: { top: 80, bottom: 80, left: 140, right: 140 },
            children: [new Paragraph({ children: [new TextRun({ text: title, bold: true, size: 28, color: "FFFFFF" })] })] })] }),
          new TableRow({ children: ctl.map(([k, v]) => new TableCell({ borders: noBorders, shading: { type: ShadingType.CLEAR, color: "auto", fill: s.tintColor }, margins: { top: 40, bottom: 40, left: 100, right: 100 },
            children: [new Paragraph({ children: [new TextRun({ text: `${k}: `, bold: true, size: small }), new TextRun({ text: v, size: small })] })] })) }),
        ],
      }));
      break;
    }
    case "letter": {
      if (showCompany) {
        children.push(...logoPara(AlignmentType.CENTER));
        children.push(companyName(30, s.headingColor, AlignmentType.CENTER));
        children.push(new Paragraph({ alignment: AlignmentType.CENTER, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: s.accentColor, space: 4 } },
          children: o.companyAddress ? [new TextRun({ text: o.companyAddress, size: 15, color: "4B5563" })] : [] }));
      }
      children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120 }, children: [new TextRun({ text: title, bold: true, size: 26, color: s.headingColor })] }));
      children.push(new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: ctl.map(([k, v]) => `${k}: ${v}`).join("   |   "), size: small, color: "4B5563" })] }));
      break;
    }
    case "form": {
      const dbl = cellBorders(s.accentColor, 6, BorderStyle.DOUBLE);
      const rows: TableRow[] = [];
      if (showCompany) {
        rows.push(new TableRow({ children: [new TableCell({ columnSpan: 2, borders: dbl, shading: { type: ShadingType.CLEAR, color: "auto", fill: s.tintColor },
          children: [...logoPara(AlignmentType.CENTER), companyName(24, "111827", AlignmentType.CENTER), ...address("111827", AlignmentType.CENTER)] })] }));
      }
      rows.push(new TableRow({ children: [
        new TableCell({ borders: dbl, verticalAlign: "center", children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: title, bold: true, size: 24 })] })] }),
        new TableCell({ borders: dbl, width: { size: 30, type: WidthType.PERCENTAGE }, children: ctlLines() }),
      ] }));
      children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: cellBorders(s.accentColor, 6, BorderStyle.DOUBLE), rows }));
      break;
    }
    case "minimal": {
      if (showCompany) {
        children.push(...logoPara());
        children.push(new Paragraph({ children: [new TextRun({ text: o.companyName.toUpperCase(), bold: true, size: 17, color: "374151", characterSpacing: 30 })] }));
      }
      children.push(new Paragraph({ children: [new TextRun({ text: title, bold: true, size: 30, color: s.headingColor })] }));
      children.push(new Paragraph({ border: { top: { style: BorderStyle.SINGLE, size: 4, color: "9CA3AF", space: 2 } },
        children: [new TextRun({ text: ctl.map(([k, v]) => `${k}: ${v}`).join("  ·  "), size: small, color: "4B5563" })] }));
      break;
    }
    case "grid":
    default: {
      const companyCell = new TableCell({
        borders: line, width: { size: 34, type: WidthType.PERCENTAGE },
        children: [...logoPara(), companyName(22, s.headingColor), ...address("4B5563")],
      });
      const titleCell = new TableCell({
        borders: line, verticalAlign: "center",
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: title, bold: true, size: 24, color: s.headingColor })] })],
      });
      const controlCell = new TableCell({ borders: line, width: { size: 28, type: WidthType.PERCENTAGE }, children: ctlLines() });
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [new TableRow({ children: showCompany ? [companyCell, titleCell, controlCell] : [titleCell, controlCell] })],
      }));
    }
  }
  children.push(new Paragraph({ text: "", spacing: { after: 60 } }));
  return new Header({ children });
}

export async function buildDocx(o: DocxOptions): Promise<Buffer> {
  const variant = o.chartVariant ?? o.style.chart;
  const landscape = o.control.orientation === "landscape";
  const body = o.content.blocks.flatMap((b) => blockToDocx(b, o.style, variant, CONTENT_WIDTH_PX[o.control.orientation]));
  const doc = new Document({
    creator: o.companyName,
    title: o.content.title,
    styles: { default: { document: { run: { font: { ascii: o.style.docxFont, hAnsi: o.style.docxFont, cs: "Nirmala UI", eastAsia: o.style.docxFont }, size: Math.round(o.style.bodySizePt * 2) } } } },
    sections: [{
      properties: {
        page: {
          // Always A4. Normal margins; Word moves the body down by itself when the header is taller.
          // (the library swaps width and height itself for landscape)
          size: { width: A4.width, height: A4.height, orientation: landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT },
          margin: { top: A4.margin, bottom: A4.margin, left: A4.margin, right: A4.margin, header: A4.header, footer: A4.footer },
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
