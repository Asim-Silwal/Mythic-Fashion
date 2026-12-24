"use client";

import Link from "next/link";
import { useState } from "react";
import { rs, showDay } from "@/lib/format";
import { AsTable, column, Frame, Toggle } from "./base";

export type Day = { day: string; revenue: number; product_cost: number; delivery_cost: number; packaging: number; fees: number; ads: number; other: number; net_profit: number; delivered: number; returned: number };
type Metric = "net_profit" | "revenue" | "ads" | "delivered";
const METRICS = [["net_profit", "Profit"], ["revenue", "Sales"], ["ads", "Ad spend"], ["delivered", "Orders"]] as const;
const COLOR: Record<Metric, string> = { net_profit: "var(--viz-profit)", revenue: "var(--viz-profit)", ads: "var(--viz-ads)", delivered: "var(--viz-profit)" };

const fmt = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o }).format(new Date(`${day}T00:00:00Z`));

/** Daily columns, or monthly ones when the range is long */
function group(daily: Day[]) {
  if (daily.length <= 62) return daily.map((d) => ({ ...d, tick: fmt(d.day, { day: "numeric", month: "short" }), name: showDay(d.day), month: false }));
  const months = new Map<string, Day>();
  for (const d of daily) {
    const key = d.day.slice(0, 7), m = months.get(key);
    if (!m) months.set(key, { ...d });
    else for (const k of Object.keys(d) as (keyof Day)[]) if (k !== "day") m[k] += d[k];
  }
  return [...months.values()].map((d) => ({ ...d, tick: fmt(d.day, { month: "short" }), name: fmt(d.day, { month: "long", year: "numeric" }), month: true }));
}

export function Trend({ daily }: { daily: Day[] }) {
  const [metric, setMetric] = useState<Metric>("net_profit");
  const rows = group(daily);
  const [picked, setPicked] = useState<number>();
  const lastBusy = rows.findLastIndex((r) => r.delivered || r.returned || r.net_profit);
  const i = Math.min(picked ?? (lastBusy < 0 ? rows.length - 1 : lastBusy), rows.length - 1), at = rows[i];
  const show = (v: number) => (metric === "delivered" ? String(v) : rs(v));
  const vals = rows.map((r) => r[metric]);

  return (
    <section className="card min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Profit and sales over time</h2>
        <Toggle label="What to show" options={METRICS} value={metric} onChange={setMetric} />
      </div>
      <div className="mb-3 mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2" aria-live="polite">
        <div>
          <p className="text-sm text-soft">{at.name}</p>
          <p className={`figure mt-1 text-3xl ${metric === "net_profit" && at.net_profit < 0 ? "text-bad" : ""}`}>{show(at[metric])}</p>
        </div>
        <dl className="flex gap-5 text-sm">
          {METRICS.filter(([m]) => m !== metric).map(([m, label]) => (
            <div key={m}><dt className="text-soft">{label}</dt><dd className="money font-semibold">{m === "delivered" ? at[m] : rs(at[m])}</dd></div>
          ))}
        </dl>
      </div>
      <Frame title={`${METRICS.find(([m]) => m === metric)![1]} by ${rows[0].month ? "month" : "day"}`} count={rows.length} labels={rows.map((r) => r.tick)}
        min={Math.min(...vals)} max={Math.max(...vals, metric === "delivered" ? 4 : 0)} active={i} onActive={setPicked} describe={`${at.name}: ${show(at[metric])}`}>
        {({ x, y, band }) => rows.map((r, n) => r[metric] !== 0 && (
          <path key={`${metric}${r.day}`} className="grow-y" style={{ transformOrigin: r[metric] > 0 ? "bottom" : "top", animationDelay: `${Math.min(n * 12, 300)}ms` }}
            d={column(x(n), Math.max(3, Math.min(24, band * 0.62)), y(0), y(r[metric]))}
            fill={r[metric] < 0 ? "var(--viz-loss)" : COLOR[metric]} opacity={n === i ? 1 : 0.72} />
        ))}
      </Frame>
      <div className="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-x-4 text-sm text-soft">
        <p>{metric === "net_profit" ? "Green is profit, red is loss. " : ""}Touch or hover over a column for details.</p>
        {!at.month && at.delivered + at.returned > 0 && <Link className="link inline-flex min-h-11 items-center" href={`/app/orders?day=${at.day}`}>See this day&rsquo;s orders</Link>}
      </div>
      <AsTable head={[rows[0].month ? "Month" : "Day", "Profit", "Sales", "Ad spend", "Orders"]}
        rows={rows.filter((r) => r.revenue || r.net_profit || r.delivered).reverse().map((r) => [r.name, rs(r.net_profit), rs(r.revenue), rs(r.ads), r.delivered])} />
    </section>
  );
}
