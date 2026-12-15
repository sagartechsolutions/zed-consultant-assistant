"use client";
import { useCallback, useRef, useState } from "react";

export type TipContent = { value: string; label: string; hint?: string };

/**
 * One small tooltip per chart: the value first, then what it is. Follows the pointer,
 * and appears beside an item that has keyboard focus too.
 */
export function useTip() {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<(TipContent & { x: number; y: number }) | null>(null);
  const place = useCallback((content: TipContent, clientX: number, clientY: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setTip({ ...content, x: Math.min(Math.max(clientX - r.left, 70), r.width - 70), y: clientY - r.top });
  }, []);
  const bind = (content: TipContent) => ({
    onPointerMove: (e: React.PointerEvent) => place(content, e.clientX, e.clientY),
    onPointerLeave: () => setTip(null),
    onFocus: (e: React.FocusEvent) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); place(content, b.left + b.width / 2, b.top); },
    onBlur: () => setTip(null),
  });
  const node = tip ? (
    <div className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-lg bg-ink px-2.5 py-1.5 text-white shadow-lg"
      style={{ left: tip.x, top: tip.y }}>
      <p className="whitespace-nowrap text-sm font-semibold">{tip.value}</p>
      <p className="whitespace-nowrap text-[11px] text-white/70">{tip.label}</p>
      {tip.hint && <p className="whitespace-nowrap text-[11px] text-white/50">{tip.hint}</p>}
    </div>
  ) : null;
  return { box, bind, node };
}
