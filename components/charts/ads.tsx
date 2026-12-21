"use client";

import { useState } from "react";
import { rs, showDay } from "@/lib/format";
import { AsTable, column, Frame } from "./base";

type Week = { from: string; to: string; ads: number; revenue: number; delivered: number };

export function AdsChart({ weeks }: { weeks: Week[] }) {
  const [picked, setPicked] = useState<number>();
  const busy = weeks.findLastIndex((w) => w.ads || w.revenue);
  const i = picked ?? (busy < 0 ? weeks.length - 1 : busy), at = weeks[i];
  const name = (w: Week) => (w.from === w.to ? showDay(w.from) : `${showDay(w.from).replace(/ \d{4}$/, "")} to ${showDay(w.to)}`);
  const all = weeks.flatMap((w) => [w.ads, w.revenue]);
  return (
    <section className="card min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Ad spend and sales by week</h2>
        <ul className="flex gap-4 text-sm">
          <li className="flex items-center gap-2"><span className="size-3 rounded-sm bg-[var(--viz-ads)]" />Ad spend</li>
          <li className="flex items-center gap-2"><span className="size-3 rounded-sm bg-[var(--viz-profit)]" />Sales</li>
        </ul>
      </div>
      <div className="mb-3 mt-4" aria-live="polite">
        <p className="text-sm text-soft">{name(at)}</p>
        <dl className="mt-1 flex flex-wrap gap-x-6 gap-y-2">
          {[["Ad spend", rs(at.ads)], ["Sales", rs(at.revenue)], ["Ad cost per order", at.delivered ? rs(Math.round(at.ads / at.delivered)) : "No orders"]].map(([k, v]) => (
            <div key={k}><dd className="figure text-xl">{v}</dd><dt className="mt-1 text-sm text-soft">{k}</dt></div>
          ))}
        </dl>
      </div>
      <Frame title="Ad spend and sales by week" count={weeks.length} labels={weeks.map((w) => showDay(w.from).replace(/ \d{4}$/, ""))} min={Math.min(0, ...all)} max={Math.max(...all)} active={i} onActive={setPicked} describe={`${name(at)}: ad spend ${rs(at.ads)}, sales ${rs(at.revenue)}`}>
        {({ x, y, band }) => {
          const w = Math.min(20, band * 0.32);
          return weeks.map((r, n) => (
            <g key={r.from} opacity={n === i ? 1 : 0.72}>
              {r.ads > 0 && <path className="grow-y" style={{ transformOrigin: "bottom" }} d={column(x(n) - w / 2 - 1, w, y(0), y(r.ads))} fill="var(--viz-ads)" />}
              {r.revenue > 0 && <path className="grow-y" style={{ transformOrigin: "bottom" }} d={column(x(n) + w / 2 + 1, w, y(0), y(r.revenue))} fill="var(--viz-profit)" />}
            </g>
          ));
        }}
      </Frame>
      <AsTable head={["Week", "Ad spend", "Sales", "Orders"]} rows={[...weeks].reverse().map((w) => [name(w), rs(w.ads), rs(w.revenue), w.delivered])} />
    </section>
  );
}
