"use client";
import { useEffect, useRef, useState } from "react";

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** A number that counts up from 0 when it first appears. Shows the final value at once for "reduce motion". */
export function CountUp({ value, duration = 900, suffix = "", format = (n: number) => n.toLocaleString("en-IN") }: {
  value: number; duration?: number; suffix?: string; format?: (n: number) => string;
}) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = from.current;
    if (reduced() || start === value) { from.current = value; const id = requestAnimationFrame(() => setShown(value)); return () => cancelAnimationFrame(id); }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(start + (value - start) * eased));
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span className="tabular-nums">{format(shown)}{suffix}</span>;
}
