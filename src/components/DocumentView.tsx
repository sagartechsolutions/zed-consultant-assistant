import type { CSSProperties, ReactNode } from "react";
import type { Block, DocControl, DocumentContent } from "@/lib/zed/types";
import { LIST_MARK, SPACING, type FormatStyle } from "@/lib/zed/styles";
import { flowSvg, orgChartSvg, type ChartVariant } from "@/lib/render/svg";
import { ratingFill } from "@/lib/render/shade";

const hex = (h: string) => `#${h}`;

export function DocumentView({
  content, style, control, companyName, companyAddress, letterhead, draft, chartVariant, letterheadUrl, logoUrl,
}: {
  content: DocumentContent; style: FormatStyle; control: DocControl; companyName: string;
  companyAddress?: string | null; letterhead: boolean; draft: boolean; chartVariant?: ChartVariant;
  letterheadUrl?: string | null; logoUrl?: string | null;
}) {
  const variant: ChartVariant = chartVariant ?? style.chart;
  const cased = (s: string) => (style.headingCase === "upper" ? s.toUpperCase() : s);
  const sp = SPACING[style.spacing];
  const footer = `${draft ? "DRAFT  |  " : ""}${control.docNo}  |  Rev ${control.revision}  |  `.replace(/["\\]/g, "");

  return (
    <article
      className={`doc-page relative ${control.orientation === "landscape" ? "doc-landscape" : ""}`}
      style={{ fontFamily: style.cssFont, fontSize: `${style.bodySizePt}pt`, lineHeight: sp.line }}
    >
      {draft && <div className="pointer-events-none absolute right-6 top-2 rotate-6 rounded border-2 border-red-400 px-2 text-xs font-bold tracking-widest text-red-400">DRAFT</div>}
      {/* Printed: A4 with 2.54 cm margins; the header repeats on every page and the footer numbers the pages. */}
      <style>{`@page { @bottom-center { content: "${footer}Page " counter(page) " of " counter(pages); font: 8pt ${style.cssFont.replace(/"/g, "'")}; color: #6b7280; } }`}</style>
      <table className="doc-frame-table" style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead className="doc-repeat-head"><tr className="doc-frame"><td style={{ padding: 0 }}>
          <DocHeader style={style} control={control} title={cased(content.title)} companyName={companyName} companyAddress={companyAddress}
            letterhead={letterhead} letterheadUrl={letterheadUrl} logoUrl={logoUrl} />
        </td></tr></thead>
        <tbody><tr className="doc-frame"><td style={{ padding: 0 }}>
          {content.blocks.map((b, i) => <BlockView key={i} b={b} style={style} variant={variant} cased={cased} />)}
        </td></tr></tbody>
      </table>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Header layouts

function DocHeader({ style: s, control, title, companyName, companyAddress, letterhead, letterheadUrl, logoUrl }: {
  style: FormatStyle; control: DocControl; title: string; companyName: string; companyAddress?: string | null;
  letterhead: boolean; letterheadUrl?: string | null; logoUrl?: string | null;
}) {
  const banner = letterhead && !!letterheadUrl;
  const showCompany = letterhead && !banner;
  const ctl: [string, string][] = [["Doc No", control.docNo], ["Issue Date", control.issueDate], ["Rev No", control.revision], ["Rev Date", control.revisionDate]];
  const accent = hex(s.accentColor), head = hex(s.headingColor);
  const logo = logoUrl && showCompany
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={logoUrl} alt="Logo" className="max-h-12 max-w-[70px] object-contain" /> : null;
  const bannerImg = banner
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={letterheadUrl!} alt="Letterhead" className="mb-2 block max-h-[32mm] w-full object-contain" /> : null;
  const cell = (extra: CSSProperties = {}): CSSProperties => ({ border: `1px solid ${accent}`, padding: "4px 8px", verticalAlign: "middle", ...extra });

  const tint = hex(s.tintColor);
  switch (s.layout) {
    case "stripe":
      return (
        <div className="mb-4">
          {bannerImg}
          <div className="flex" style={{ border: `1px solid ${accent}` }}>
            <div className="flex w-[24%] flex-col justify-center gap-0.5 px-3 py-2 text-white" style={{ background: accent }}>
              {showCompany ? (
                <>
                  {logo && <span className="mb-1 inline-block w-fit rounded bg-white p-0.5">{logo}</span>}
                  <b className="text-[9.5pt] leading-tight tracking-wide">{companyName.toUpperCase()}</b>
                  {companyAddress && <span className="text-[7pt] leading-snug opacity-90">{companyAddress}</span>}
                </>
              ) : <b className="text-[9pt] tracking-widest">{control.docNo.split("/").slice(-2).join(" / ")}</b>}
            </div>
            <div className="flex-1 px-3 py-2">
              <div className="text-[14pt] font-bold leading-tight" style={{ color: head }}>{title}</div>
              <div className="mt-1.5 grid grid-cols-2 gap-x-4 border-t pt-1 text-[7.5pt] text-slate-600" style={{ borderColor: tint }}>
                {ctl.map(([k, v]) => <div key={k}><b className="text-slate-800">{k}:</b> {v}</div>)}
              </div>
            </div>
          </div>
        </div>
      );
    case "ribbon":
      return (
        <div className="mb-5">
          {bannerImg}
          <div className="flex items-end justify-between gap-4 text-[7.5pt] text-slate-600">
            <div className="flex items-center gap-2">
              {showCompany && <>{logo}<div><b className="text-[10pt] tracking-wide" style={{ color: head }}>{companyName.toUpperCase()}</b>{companyAddress && <div>{companyAddress}</div>}</div></>}
            </div>
            <div className="text-right leading-snug">{ctl.map(([k, v]) => <div key={k}>{k}: <b className="text-slate-800">{v}</b></div>)}</div>
          </div>
          <div className="mt-3 text-[17pt] font-extrabold leading-tight" style={{ color: head }}>{title}</div>
          <div className="mt-1.5 flex h-[5px]"><span className="w-[18%]" style={{ background: accent }} /><span className="flex-1" style={{ background: tint }} /></div>
        </div>
      );
    case "card":
      return (
        <div className="mb-4">
          {bannerImg}
          {showCompany && (
            <div className="mb-2 flex items-center gap-2" style={{ color: head }}>
              {logo}<b className="text-[10pt] tracking-wide">{companyName.toUpperCase()}</b>
              {companyAddress && <span className="text-[7.5pt] text-slate-500">{companyAddress}</span>}
            </div>
          )}
          <div className="rounded-lg px-4 py-3" style={{ background: tint, borderLeft: `6px solid ${accent}` }}>
            <div className="text-[14pt] font-bold leading-tight" style={{ color: head }}>{title}</div>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[7.5pt]">
              {ctl.map(([k, v]) => <span key={k} className="rounded-full bg-white px-2 py-0.5" style={{ border: `1px solid ${accent}66` }}><b style={{ color: head }}>{k}</b> {v}</span>)}
            </div>
          </div>
        </div>
      );
    case "frame":
      return (
        <div className="mb-5">
          {bannerImg}
          <div className="p-[3px]" style={{ border: `1px solid ${accent}` }}>
            <div className="px-4 py-3 text-center" style={{ border: `2px solid ${accent}` }}>
              {showCompany && (
                <>
                  {logo && <div className="mb-1 flex justify-center">{logo}</div>}
                  <div className="text-[13pt] font-bold tracking-[0.2em]" style={{ color: head }}>{companyName.toUpperCase()}</div>
                  {companyAddress && <div className="text-[7.5pt] italic text-slate-600">{companyAddress}</div>}
                  <div className="my-1 text-[7pt] tracking-[0.6em]" style={{ color: accent }}>◆◆◆</div>
                </>
              )}
              <div className="text-[14pt] font-bold" style={{ color: head }}>{title}</div>
              <div className="mt-1.5 text-[7.5pt] tracking-wide text-slate-600">{ctl.map(([k, v]) => `${k}: ${v}`).join("   ◆   ")}</div>
            </div>
          </div>
        </div>
      );
    case "banner":
      return (
        <div className="mb-4">
          {bannerImg}
          {showCompany && (
            <div className="mb-1 flex items-center gap-2" style={{ color: head }}>
              {logo}<div><b className="text-[10.5pt] tracking-wide">{companyName.toUpperCase()}</b>
                {companyAddress && <span className="ml-2 text-[7.5pt] opacity-75">{companyAddress}</span>}</div>
            </div>
          )}
          <div className="px-3 py-2 text-[14pt] font-bold text-white" style={{ background: head }}>{title}</div>
          <div className="grid grid-cols-4 text-[7.5pt]" style={{ background: hex(s.tintColor) }}>
            {ctl.map(([k, v]) => <div key={k} className="px-2 py-1"><b>{k}:</b> {v}</div>)}
          </div>
        </div>
      );
    case "letter":
      return (
        <div className="mb-5">
          {bannerImg}
          {showCompany && (
            <div className="pb-2 text-center" style={{ borderBottom: `2px solid ${accent}` }}>
              {logo && <div className="mb-1 flex justify-center">{logo}</div>}
              <div className="text-[15pt] font-bold tracking-wider" style={{ color: head }}>{companyName.toUpperCase()}</div>
              {companyAddress && <div className="text-[8pt] text-slate-600">{companyAddress}</div>}
            </div>
          )}
          <div className="mt-3 text-center text-[13pt] font-bold" style={{ color: head }}>{title}</div>
          <div className="mt-1 text-right text-[7.5pt] text-slate-600">{ctl.map(([k, v]) => `${k}: ${v}`).join("   |   ")}</div>
        </div>
      );
    case "form":
      return (
        <div className="mb-4">
          {bannerImg}
          <table className="w-full border-collapse" style={{ border: `3px double ${accent}` }}>
            <tbody>
              {showCompany && (
                <tr>
                  <td colSpan={2} style={cell({ textAlign: "center", background: hex(s.tintColor), borderBottom: `3px double ${accent}` })}>
                    <div className="flex items-center justify-center gap-3">{logo}<div>
                      <div className="text-[12pt] font-bold tracking-wide">{companyName.toUpperCase()}</div>
                      {companyAddress && <div className="text-[7.5pt]">{companyAddress}</div>}
                    </div></div>
                  </td>
                </tr>
              )}
              <tr>
                <td style={cell({ textAlign: "center" })}><div className="text-[12pt] font-bold">{title}</div></td>
                <td style={cell({ width: "30%", fontSize: "7.5pt", lineHeight: 1.35 })}>{ctl.map(([k, v]) => <div key={k}><b>{k}:</b> {v}</div>)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      );
    case "minimal":
      return (
        <div className="mb-5">
          {bannerImg}
          {showCompany && <div className="flex items-center gap-2 text-[8.5pt] font-semibold tracking-[0.15em] text-slate-700">{logo}{companyName.toUpperCase()}</div>}
          <div className="mt-1 text-[15pt] font-bold" style={{ color: head }}>{title}</div>
          <div className="mt-1 border-t border-slate-400 pt-1 text-[7.5pt] text-slate-600">{ctl.map(([k, v]) => `${k}: ${v}`).join("  ·  ")}</div>
        </div>
      );
    case "grid":
    default:
      return (
        <div className="mb-4">
          {bannerImg}
          <table className="w-full border-collapse">
            <tbody>
              <tr>
                {showCompany && (
                  <td className="w-[34%]" style={cell({ color: head })}>
                    {logo && <div className="mb-1">{logo}</div>}
                    <div className="text-[11pt] font-bold leading-tight tracking-wide">{companyName.toUpperCase()}</div>
                    {companyAddress && <div className="text-[7.5pt] leading-snug opacity-80">{companyAddress}</div>}
                  </td>
                )}
                <td style={cell({ textAlign: "center" })}><h1 className="text-[12.5pt] font-bold leading-tight" style={{ color: head }}>{title}</h1></td>
                <td className="w-[28%]" style={cell({ fontSize: "8pt", lineHeight: 1.35 })}>{ctl.map(([k, v]) => <div key={k}><b>{k}:</b> {v}</div>)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      );
  }
}

// ---------------------------------------------------------------------------
// Blocks

function Heading({ s, level, children }: { s: FormatStyle; level: number; children: ReactNode }) {
  const size = level === 1 ? 13 : level === 2 ? 11.5 : 10.5;
  const base: CSSProperties = { color: hex(s.headingColor), fontSize: `${size * (s.bodySizePt / 11)}pt`, fontWeight: 700, marginTop: s.spacing === "compact" ? 10 : 16, marginBottom: 6 };
  const look: Record<FormatStyle["headings"], CSSProperties> = {
    plain: {},
    bar: { background: hex(s.tintColor), borderLeft: `5px solid ${hex(s.accentColor)}`, padding: "3px 8px" },
    underline: { borderBottom: `1.5px solid ${hex(s.accentColor)}`, paddingBottom: 2 },
    boxed: { border: `1px solid ${hex(s.accentColor)}`, background: hex(s.tintColor), padding: "3px 8px" },
    filled: { background: hex(s.accentColor), color: "#FFFFFF", padding: "3px 10px", borderRadius: 3 },
    ruled: { borderTop: `1px solid ${hex(s.accentColor)}`, paddingTop: 5, letterSpacing: "0.06em" },
  };
  return <h2 style={{ ...base, ...(level > 2 && s.headings !== "underline" ? {} : look[s.headings]) }}>{children}</h2>;
}

function BlockView({ b, style: s, variant, cased }: { b: Block; style: FormatStyle; variant: ChartVariant; cased: (t: string) => string }) {
  const after = `${SPACING[s.spacing].after}pt`;
  switch (b.type) {
    case "heading": return <Heading s={s} level={b.level}>{cased(b.text)}</Heading>;
    case "paragraph": return <p className="text-justify" style={{ marginBottom: after }}>{b.text}</p>;
    case "bullets":
      return (
        <ul style={{ marginBottom: after }}>
          {b.items.map((t, i) => (
            <li key={i} className="flex gap-2 pl-2" style={{ marginBottom: 2 }}>
              <span style={{ color: hex(s.accentColor) }}>{LIST_MARK[s.list]}</span><span className="flex-1">{t}</span>
            </li>
          ))}
        </ul>
      );
    case "numbered":
      return (
        <ol style={{ marginBottom: after }}>
          {b.items.map((t, i) => (
            <li key={i} className="flex gap-2 pl-2" style={{ marginBottom: 2 }}>
              <b style={{ color: hex(s.accentColor), minWidth: "1.4em" }}>{i + 1}.</b><span className="flex-1">{t}</span>
            </li>
          ))}
        </ol>
      );
    case "table": {
      const line = s.tables === "bold" ? "1.5px solid #374151" : "1px solid #9CA3AF";
      const cellStyle = (r: number, value: string, isHead = false): CSSProperties => {
        const rating = !isHead && ratingFill(value);
        const stripe = s.tables === "striped" && !isHead && r % 2 === 1 ? hex(s.tintColor) : undefined;
        const borders: CSSProperties = s.tables === "lines"
          ? { borderTop: isHead ? `1.5px solid ${hex(s.accentColor)}` : undefined, borderBottom: isHead ? `1.5px solid ${hex(s.accentColor)}` : "1px solid #D1D5DB" }
          : s.tables === "modern" ? { borderBottom: isHead ? "none" : "1px solid #E5E7EB" }
          : { border: s.tables === "striped" ? "1px solid #E5E7EB" : line };
        return {
          ...borders, padding: s.spacing === "compact" ? "2px 6px" : "4px 8px", verticalAlign: "top", textAlign: "left",
          background: isHead ? hex(s.tableHeaderFill) : rating ? hex(rating) : stripe,
          color: isHead ? hex(s.tableHeaderText) : undefined,
        };
      };
      return (
        <div className="overflow-x-auto" style={{ marginBottom: after }}>
          {b.caption && <p className="mb-1 font-semibold italic" style={{ color: hex(s.accentColor) }}>{b.caption}</p>}
          <table className="w-full border-collapse text-[0.92em]" style={s.tables === "bold" ? { border: "2px solid #111827" } : undefined}>
            <thead><tr>{b.columns.map((c, i) => <th key={i} style={cellStyle(0, c, true)}>{c}</th>)}</tr></thead>
            <tbody>
              {b.rows.map((r, i) => <tr key={i}>{b.columns.map((_, j) => <td key={j} style={cellStyle(i, r[j] ?? "")}>{r[j] ?? ""}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      );
    }
    case "orgchart":
      return <div className="my-3 overflow-x-auto text-center [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-w-full" dangerouslySetInnerHTML={{ __html: orgChartSvg(b.nodes, s, variant) }} />;
    case "flow":
      return (
        <div className="my-3">
          {b.caption && <p className="mb-1 font-semibold" style={{ color: hex(s.accentColor) }}>{b.caption}</p>}
          <div className="text-center [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-w-full" dangerouslySetInnerHTML={{ __html: flowSvg(b.steps, s) }} />
        </div>
      );
    case "signoff":
      return (
        <div className="mt-12 flex justify-between gap-6">
          {b.roles.map((r) => <div key={r} className="flex-1 text-center"><div className="mb-1 border-b border-slate-700 pt-10" /><b>{r}</b></div>)}
        </div>
      );
  }
}
