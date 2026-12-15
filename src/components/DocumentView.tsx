import type { Block, DocControl, DocumentContent } from "@/lib/zed/types";
import type { FormatStyle } from "@/lib/zed/styles";
import { flowSvg, orgChartSvg, type ChartVariant } from "@/lib/render/svg";

const hex = (h: string) => `#${h}`;

export function DocumentView({
  content, style, control, companyName, companyAddress, letterhead, draft, chartVariant,
}: {
  content: DocumentContent; style: FormatStyle; control: DocControl; companyName: string;
  companyAddress?: string | null; letterhead: boolean; draft: boolean; chartVariant?: ChartVariant;
}) {
  const variant: ChartVariant = chartVariant ?? (style.header === "box" ? "boxes" : style.header === "band" ? "cards" : "rounded");
  const cased = (s: string) => (style.headingCase === "upper" ? s.toUpperCase() : s);
  const border = style.header === "plain" ? "#000" : hex(style.accentColor);

  return (
    <article className="doc-page relative" style={{ fontFamily: style.cssFont, fontSize: `${style.bodySizePt}pt`, lineHeight: 1.45 }}>
      {draft && <div className="pointer-events-none absolute right-6 top-4 rotate-6 rounded border-2 border-red-400 px-2 text-xs font-bold tracking-widest text-red-400">DRAFT</div>}
      {letterhead && (
        <div
          className="mb-2 text-center"
          style={{
            background: style.header === "band" ? hex(style.headingColor) : undefined,
            color: style.header === "band" ? "#fff" : hex(style.headingColor),
            borderBottom: style.header === "rule" ? `3px solid ${hex(style.accentColor)}` : undefined,
            padding: style.header === "band" ? "6px" : "2px 0 4px",
          }}
        >
          <div className="text-[15pt] font-bold tracking-wide">{companyName.toUpperCase()}</div>
          {companyAddress && <div className="text-[8.5pt] opacity-80">{companyAddress}</div>}
        </div>
      )}
      <h1 className="my-2 text-center text-[13pt] font-bold" style={{ color: hex(style.headingColor) }}>{cased(content.title)}</h1>
      <table className="mb-4 w-full border-collapse text-[8pt]">
        <tbody>
          <tr>
            {[["Doc No", control.docNo], ["Rev", control.revision], ["Effective", control.effectiveDate]].map(([k, v]) => (
              <td key={k} className="px-1.5 py-0.5" style={{ border: `1px solid ${border}` }}><b>{k}:</b> {v}</td>
            ))}
          </tr>
          <tr>
            {[["Prepared by", control.preparedBy], ["Approved by", control.approvedBy], ["Status", draft ? "DRAFT" : "Controlled copy"]].map(([k, v]) => (
              <td key={k} className="px-1.5 py-0.5" style={{ border: `1px solid ${border}` }}><b>{k}:</b> {v}</td>
            ))}
          </tr>
        </tbody>
      </table>
      {content.blocks.map((b, i) => <BlockView key={i} b={b} style={style} variant={variant} cased={cased} />)}
    </article>
  );
}

function BlockView({ b, style, variant, cased }: { b: Block; style: FormatStyle; variant: ChartVariant; cased: (s: string) => string }) {
  switch (b.type) {
    case "heading": {
      const size = b.level === 1 ? "13pt" : b.level === 2 ? "11.5pt" : "10.5pt";
      return <h2 className="mb-1 mt-4 font-bold" style={{ color: hex(style.headingColor), fontSize: size }}>{cased(b.text)}</h2>;
    }
    case "paragraph": return <p className="mb-2 text-justify">{b.text}</p>;
    case "bullets": return <ul className="mb-2 list-disc pl-6">{b.items.map((t, i) => <li key={i}>{t}</li>)}</ul>;
    case "numbered": return <ol className="mb-2 list-decimal pl-6">{b.items.map((t, i) => <li key={i}>{t}</li>)}</ol>;
    case "table":
      return (
        <div className="mb-3 overflow-x-auto">
          {b.caption && <p className="mb-1 font-semibold italic" style={{ color: hex(style.accentColor) }}>{b.caption}</p>}
          <table className="w-full border-collapse text-[0.92em]">
            <thead>
              <tr>{b.columns.map((c, i) => (
                <th key={i} className="px-2 py-1 text-left" style={{ background: hex(style.tableHeaderFill), color: hex(style.tableHeaderText), border: "1px solid #9CA3AF" }}>{c}</th>
              ))}</tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i}>{b.columns.map((_, j) => <td key={j} className="px-2 py-1 align-top" style={{ border: "1px solid #9CA3AF" }}>{r[j] ?? ""}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "orgchart":
      return <div className="my-3 overflow-x-auto text-center [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-w-full" dangerouslySetInnerHTML={{ __html: orgChartSvg(b.nodes, style, variant) }} />;
    case "flow":
      return (
        <div className="my-3">
          {b.caption && <p className="mb-1 font-semibold" style={{ color: hex(style.accentColor) }}>{b.caption}</p>}
          <div className="text-center [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-w-full" dangerouslySetInnerHTML={{ __html: flowSvg(b.steps, style) }} />
        </div>
      );
    case "signoff":
      return (
        <div className="mt-12 flex justify-between gap-6">
          {b.roles.map((r) => <div key={r} className="flex-1 text-center"><div className="mb-1 border-b border-gray-700 pt-10" /><b>{r}</b></div>)}
        </div>
      );
  }
}
