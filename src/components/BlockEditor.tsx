"use client";
import type { Block, DocumentContent } from "@/lib/zed/types";

/** Simple, phone-friendly editor: every block becomes plain form fields. */
export function BlockEditor({ content, onChange, onSave, onCancel }: {
  content: DocumentContent; onChange: (c: DocumentContent) => void; onSave: () => void; onCancel: () => void;
}) {
  const set = (i: number, b: Block) => onChange({ ...content, blocks: content.blocks.map((x, j) => (j === i ? b : x)) });
  const move = (i: number, d: -1 | 1) => {
    const blocks = [...content.blocks]; const j = i + d;
    if (j < 0 || j >= blocks.length) return;
    [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
    onChange({ ...content, blocks });
  };
  const remove = (i: number) => onChange({ ...content, blocks: content.blocks.filter((_, j) => j !== i) });
  const insert = (i: number, b: Block) => { const blocks = [...content.blocks]; blocks.splice(i + 1, 0, b); onChange({ ...content, blocks }); };

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="card p-4">
        <label className="label">Document title</label>
        <input className="input font-semibold" value={content.title} onChange={(e) => onChange({ ...content, title: e.target.value })} />
      </div>
      {content.blocks.map((b, i) => (
        <div key={i} className="card p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="chip bg-slate-100 capitalize text-slate-600">{b.type === "orgchart" ? "Organisation chart" : b.type}</span>
            <div className="flex gap-1 text-sm">
              <button className="rounded px-2 py-1 hover:bg-slate-100" onClick={() => move(i, -1)} aria-label="Move up">↑</button>
              <button className="rounded px-2 py-1 hover:bg-slate-100" onClick={() => move(i, 1)} aria-label="Move down">↓</button>
              <AddMenu onAdd={(nb) => insert(i, nb)} />
              <button className="rounded px-2 py-1 text-red-600 hover:bg-red-50" onClick={() => remove(i)} aria-label="Remove">✕</button>
            </div>
          </div>
          <BlockFields b={b} onChange={(nb) => set(i, nb)} />
        </div>
      ))}
      {!content.blocks.length && <AddMenu onAdd={(nb) => insert(-1, nb)} />}
      <div className="no-print sticky bottom-3 flex justify-end gap-2 rounded-xl bg-white/90 p-2 shadow ring-1 ring-slate-200 backdrop-blur">
        <button className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button className="btn-primary" onClick={onSave}>Save changes</button>
      </div>
    </div>
  );
}

function AddMenu({ onAdd }: { onAdd: (b: Block) => void }) {
  return (
    <select className="rounded border border-slate-200 px-1 text-sm" value="" onChange={(e) => {
      const t = e.target.value;
      if (t === "heading") onAdd({ type: "heading", level: 2, text: "New heading" });
      if (t === "paragraph") onAdd({ type: "paragraph", text: "" });
      if (t === "bullets") onAdd({ type: "bullets", items: [""] });
      if (t === "table") onAdd({ type: "table", caption: "", columns: ["Column 1", "Column 2"], rows: [["", ""]] });
      if (t === "signoff") onAdd({ type: "signoff", roles: ["Prepared by", "Approved by"] });
    }}>
      <option value="">+ Add below</option>
      <option value="heading">Heading</option><option value="paragraph">Paragraph</option>
      <option value="bullets">Bullet list</option><option value="table">Table</option><option value="signoff">Signatures</option>
    </select>
  );
}

const lines = (s: string) => s.split("\n");

function BlockFields({ b, onChange }: { b: Block; onChange: (b: Block) => void }) {
  switch (b.type) {
    case "heading":
      return <input className="input font-semibold" value={b.text} onChange={(e) => onChange({ ...b, text: e.target.value })} />;
    case "paragraph":
      return <textarea className="input min-h-24" value={b.text} onChange={(e) => onChange({ ...b, text: e.target.value })} />;
    case "bullets":
    case "numbered":
      return (
        <>
          <textarea className="input min-h-24" value={b.items.join("\n")} onChange={(e) => onChange({ ...b, items: lines(e.target.value) })} />
          <p className="mt-1 text-xs text-slate-500">One point per line.</p>
        </>
      );
    case "signoff":
      return <input className="input" value={b.roles.join(", ")} onChange={(e) => onChange({ ...b, roles: e.target.value.split(",").map((s) => s.trim()) })} />;
    case "flow":
      return (
        <div className="space-y-2">
          <input className="input" placeholder="Caption" value={b.caption} onChange={(e) => onChange({ ...b, caption: e.target.value })} />
          {b.steps.map((s, i) => (
            <div key={i} className="flex gap-2">
              <input className="input w-2/5" value={s.label} onChange={(e) => onChange({ ...b, steps: b.steps.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
              <input className="input flex-1" value={s.detail} onChange={(e) => onChange({ ...b, steps: b.steps.map((x, j) => (j === i ? { ...x, detail: e.target.value } : x)) })} />
              <button className="text-red-600" onClick={() => onChange({ ...b, steps: b.steps.filter((_, j) => j !== i) })}>✕</button>
            </div>
          ))}
          <button className="text-sm text-brand-600" onClick={() => onChange({ ...b, steps: [...b.steps, { label: "New step", detail: "" }] })}>+ Add step</button>
        </div>
      );
    case "orgchart":
      return (
        <div className="space-y-2">
          {b.nodes.map((n, i) => (
            <div key={n.id} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
              <input className="input" placeholder="Name" value={n.name} onChange={(e) => onChange({ ...b, nodes: b.nodes.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
              <input className="input" placeholder="Role" value={n.role} onChange={(e) => onChange({ ...b, nodes: b.nodes.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)) })} />
              <select className="input" value={n.parentId} onChange={(e) => onChange({ ...b, nodes: b.nodes.map((x, j) => (j === i ? { ...x, parentId: e.target.value } : x)) })}>
                <option value="">(top)</option>
                {b.nodes.filter((x) => x.id !== n.id).map((x) => <option key={x.id} value={x.id}>reports to {x.name || x.role}</option>)}
              </select>
              <button className="text-red-600" onClick={() => onChange({ ...b, nodes: b.nodes.filter((_, j) => j !== i).map((x) => (x.parentId === n.id ? { ...x, parentId: n.parentId } : x)) })}>✕</button>
            </div>
          ))}
          <button className="text-sm text-brand-600" onClick={() => onChange({ ...b, nodes: [...b.nodes, { id: `n${Date.now()}`, name: "", role: "New position", parentId: b.nodes[0]?.id ?? "" }] })}>+ Add position</button>
        </div>
      );
    case "table":
      return (
        <div className="space-y-2">
          <input className="input" placeholder="Caption" value={b.caption} onChange={(e) => onChange({ ...b, caption: e.target.value })} />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead><tr>
                {b.columns.map((c, j) => (
                  <th key={j} className="border border-slate-200 p-0">
                    <input className="w-full min-w-28 bg-slate-50 p-1.5 font-semibold outline-none" value={c} onChange={(e) => onChange({ ...b, columns: b.columns.map((x, k) => (k === j ? e.target.value : x)) })} />
                  </th>
                ))}
                <th className="w-8" />
              </tr></thead>
              <tbody>
                {b.rows.map((r, i) => (
                  <tr key={i}>
                    {b.columns.map((_, j) => (
                      <td key={j} className="border border-slate-200 p-0">
                        <textarea rows={1} className="w-full min-w-28 resize-y p-1.5 outline-none" value={r[j] ?? ""}
                          onChange={(e) => onChange({ ...b, rows: b.rows.map((row, k) => (k === i ? b.columns.map((__, m) => (m === j ? e.target.value : row[m] ?? "")) : row)) })} />
                      </td>
                    ))}
                    <td className="text-center"><button className="text-red-600" onClick={() => onChange({ ...b, rows: b.rows.filter((_, k) => k !== i) })}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-3 text-sm">
            <button className="text-brand-600" onClick={() => onChange({ ...b, rows: [...b.rows, b.columns.map(() => "")] })}>+ Add row</button>
            <button className="text-brand-600" onClick={() => onChange({ ...b, columns: [...b.columns, "New column"], rows: b.rows.map((r) => [...r, ""]) })}>+ Add column</button>
            {b.columns.length > 1 && <button className="text-red-600" onClick={() => onChange({ ...b, columns: b.columns.slice(0, -1), rows: b.rows.map((r) => r.slice(0, b.columns.length - 1)) })}>− Last column</button>}
          </div>
        </div>
      );
  }
}
