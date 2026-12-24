"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { short } from "@/lib/format";

export function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const seen = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    seen.observe(ref.current!);
    return () => seen.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Round axis values that always include zero */
export function ticks(min: number, max: number) {
  min = Math.min(0, min); max = Math.max(0, max);
  if (min === max) max = 1000;
  const raw = (max - min) / 4, mag = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw && Number.isInteger(s)) ?? Math.ceil(raw));
  const out = [];
  for (let v = Math.floor(min / step) * step; v < max + step; v += step) { out.push(v); if (v >= max) break; }
  return out;
}

const TOP = 10, BOTTOM = 26, LEFT = 44;

/** Axes plus hover, touch and arrow-key selection, shared by the column and line charts */
export function Frame({ count, labels, min, max, active, onActive, describe, title, tip, height: H = 240, children }: {
  count: number; labels: string[]; min: number; max: number; active: number; onActive: (i: number) => void;
  describe: string; title: string;
  /** Shown beside the column under the pointer */
  tip?: ReactNode;
  height?: number;
  children: (g: { x: (i: number) => number; y: (v: number) => number; band: number }) => ReactNode;
}) {
  const [ref, width] = useWidth();
  const [hot, setHot] = useState(false);
  const right = active < count / 2;
  const values = ticks(min, max), lo = values[0], hi = values[values.length - 1];
  const band = Math.max(0, width - LEFT) / count;
  const x = (i: number) => LEFT + band * (i + 0.5);
  const y = (v: number) => TOP + ((hi - v) / (hi - lo)) * (H - TOP - BOTTOM);
  const every = Math.max(1, Math.ceil(count / Math.max(2, Math.floor((width - LEFT) / 58))));
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const at = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - LEFT) / band);
    onActive(Math.max(0, Math.min(count - 1, at)));
  };
  const key = (e: KeyboardEvent) => {
    const to = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: count - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    onActive(Math.max(0, Math.min(count - 1, to)));
  };
  return (
    <div ref={ref} className="relative" style={{ height: H }}>
      {width > 0 && (
        <svg width={width} height={H} role="slider" tabIndex={0} aria-label={title} aria-valuemin={1} aria-valuemax={count} aria-valuenow={active + 1} aria-valuetext={describe}
          className="block touch-pan-y select-none rounded-lg" onPointerEnter={() => setHot(true)} onPointerLeave={() => setHot(false)} onPointerMove={point} onPointerDown={point} onKeyDown={key}>
          {values.map((v) => (
            <g key={v}>
              <line x1={LEFT} x2={width} y1={y(v)} y2={y(v)} stroke={v === 0 ? "var(--viz-base)" : "var(--viz-grid)"} />
              <text x={LEFT - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-soft text-xs tabular-nums">{short(v)}</text>
            </g>
          ))}
          <rect x={x(active) - band / 2} y={TOP} width={band} height={H - TOP - BOTTOM} rx={Math.min(6, band / 3)} fill="var(--sunken)" />
          {children({ x, y, band })}
          {labels.map((l, i) => (count - 1 - i) % every === 0 && (
            <text key={i} x={Math.min(x(i), width - 20)} y={H - 6} textAnchor="middle" className={`text-xs ${i === active ? "fill-ink font-semibold" : "fill-soft"}`}>{l}</text>
          ))}
        </svg>
      )}
      {tip && hot && width > 0 && (
        <div aria-hidden="true" className="pointer-events-none absolute top-2 z-10 w-max max-w-52 rounded-xl border border-line bg-card px-3 py-2 text-sm" style={{ left: x(active) + (right ? band / 2 + 8 : -band / 2 - 8), transform: right ? undefined : "translateX(-100%)", boxShadow: "var(--sheet-shadow)" }}>{tip}</div>
      )}
    </div>
  );
}

/** Column with a rounded data end and a square end on the baseline */
export function column(cx: number, w: number, y0: number, y1: number) {
  const r = Math.min(4, w / 2, Math.abs(y1 - y0)), s = y1 < y0 ? 1 : -1, a = cx - w / 2, b = cx + w / 2;
  return `M${a},${y0}V${y1 + s * r}Q${a},${y1} ${a + r},${y1}H${b - r}Q${b},${y1} ${b},${y1 + s * r}V${y0}Z`;
}

export function AsTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="group mt-3 border-t border-line pt-1">
      <summary className="flex min-h-11 items-center text-sm font-semibold text-brand-ink"><span className="group-open:hidden">Show as table</span><span className="hidden group-open:inline">Hide table</span></summary>
      <div className="max-h-72 overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card"><tr>{head.map((h, i) => <th key={h} scope="col" className={`whitespace-nowrap border-b border-line py-2 font-semibold ${i ? "pl-4 text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, n) => <tr key={n}>{r.map((c, i) => <td key={i} className={`money py-1.5 ${i ? "pl-4 text-right" : ""}`}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

export function Toggle<T extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="max-w-full overflow-x-auto" style={{ scrollbarWidth: "none" }}>
      <div className="seg w-max" role="group" aria-label={label}>
        {options.map(([v, text]) => <button key={v} type="button" className="whitespace-nowrap" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
      </div>
    </div>
  );
}
