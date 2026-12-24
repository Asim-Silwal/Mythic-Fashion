"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { AsTable, Frame } from "./base";
import { Delta } from "@/components/ui";
import { rs, showDay } from "@/lib/format";
import type { Totals } from "@/lib/types";
import { CountUp } from "@/components/dash/count-up";

export type Day = { day: string; revenue: number; product_cost: number; delivery_cost: number; packaging: number; fees: number; ads: number; other: number; net_profit: number; delivered: number; returned: number };
type Row = Day & { placed: number };
type Metric = "revenue" | "net_profit" | "placed" | "ads";
const NAME: Record<Metric, string> = { revenue: "Revenue", net_profit: "Net profit", placed: "Orders", ads: "Ad spend" };
const METRICS = Object.keys(NAME) as Metric[];
const NOTE: Record<Metric, string> = {
  revenue: "What customers paid for products, counted on the day of delivery. Delivery charges are not in it.",
  net_profit: "Revenue minus every cost: products, delivery, packaging, ads, fees and other expenses.",
  placed: "Every order on the day it was placed, even ones cancelled later.",
  ads: "Ad money, counted on the day you load it.",
};
const show = (m: Metric, v: number) => (m === "placed" ? v.toLocaleString("en-IN") : rs(v));
const fmt = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o }).format(new Date(`${day}T00:00:00Z`));

/** Days, or months when the range is long */
function group(daily: Row[], monthly = daily.length > 62) {
  if (!monthly) return daily.map((d) => ({ ...d, tick: fmt(d.day, { day: "numeric", month: "short" }), name: showDay(d.day), month: false }));
  const months = new Map<string, Row>();
  for (const d of daily) {
    const key = d.day.slice(0, 7), m = months.get(key);
    if (!m) months.set(key, { ...d });
    else for (const k of Object.keys(d) as (keyof Row)[]) if (k !== "day") m[k] += d[k];
  }
  return [...months.values()].map((d) => ({ ...d, tick: fmt(d.day, { month: "short" }), name: fmt(d.day, { month: "long", year: "numeric" }), month: true }));
}

type Props = { now: Totals; prev: Totals; received: { orders: number; average: number }; receivedBefore: { orders: number }; daily: Row[]; before: Row[]; versus: string };

/** The four numbers that matter most. Each one is also the switch for the chart under it. */
export function Performance({ now, prev, received, receivedBefore, daily, before, versus }: Props) {
  const [m, setM] = useState<Metric>("revenue"), [picked, setPicked] = useState<number>(), id = useId();
  const total: Record<Metric, [number, number, string]> = {
    revenue: [now.revenue, prev.revenue, `${now.delivered} ${now.delivered === 1 ? "order" : "orders"} delivered`],
    net_profit: [now.net_profit, prev.net_profit, now.revenue > 0 ? `${Math.round((now.net_profit / now.revenue) * 100)}% of revenue is yours` : "Nothing delivered yet"],
    placed: [received.orders, receivedBefore.orders, received.average ? `${rs(received.average)} average order` : "No orders yet"],
    ads: [now.ads, prev.ads, now.delivered ? `${rs(Math.round(now.ads / now.delivered))} per delivered order` : "No orders delivered yet"],
  };
  const rows = group(daily), monthly = rows[0].month;
  // Months only line up when both ranges begin on the same day of the month
  const past = before.length && (!monthly || before[0].day.slice(8) === daily[0].day.slice(8)) ? group(before, monthly).slice(0, rows.length) : [];
  const busy = rows.findLastIndex((r) => r[m]), i = Math.min(picked ?? (busy < 0 ? rows.length - 1 : busy), rows.length - 1), at = rows[i], was = past[i];
  const vals = [...rows, ...past].map((r) => r[m]), empty = vals.every((v) => v === 0), tone = m === "ads" ? "var(--sun)" : "var(--perf-line)";

  return (
    <section aria-label="Performance" className="perf flex min-w-0 flex-col overflow-hidden rounded-3xl">
      <div role="group" aria-label="Key numbers" className="grid grid-cols-2 lg:grid-cols-4">
        {METRICS.map((k) => {
          const [v, old, note] = total[k];
          return (
            <button key={k} type="button" aria-pressed={k === m} onClick={() => { setM(k); setPicked(undefined); }} className="perf-tab flex min-w-0 flex-col items-start gap-2 p-4 text-left md:p-5">
              <span className="text-sm font-semibold">{NAME[k]}</span>
              <span className="figure text-[1.75rem] text-on-hero xl:text-[2.125rem]"><CountUp value={v} money={k !== "placed"} /></span>
              <span className="text-sm leading-snug"><Delta now={v} prev={old} upIsGood={k !== "ads"} />{old !== 0 && v !== old && <span className="whitespace-nowrap"> from {show(k, old)}</span>}<span className="block">{note}</span></span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-1 flex-col p-4 md:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2" aria-live="polite">
          <p className="text-soft">{at.name}<span className="figure ml-3 text-2xl text-ink">{show(m, at[m])}</span></p>
          {past.length > 0 && !empty && (
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
              <li className="flex items-center gap-2"><span className="h-0.5 w-5 rounded-full" style={{ background: tone }} />These dates</li>
              <li className="flex items-center gap-2"><svg width="20" height="4" aria-hidden="true"><line x1="2" x2="18" y1="2" y2="2" stroke="currentColor" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" /></svg><span className="first-letter:uppercase">{versus}</span></li>
            </ul>
          )}
        </div>
        <div className="relative">
          <Frame height={300} title={`${NAME[m]} by ${monthly ? "month" : "day"}`} count={rows.length} labels={rows.map((r) => r.tick)} min={Math.min(...vals)} max={Math.max(...vals, m === "placed" ? 4 : 0)}
            active={i} onActive={setPicked} describe={`${at.name}: ${NAME[m]} ${show(m, at[m])}`}
            tip={!empty && <><p className="font-semibold">{at.name}</p>{METRICS.map((k) => <p key={k} className={`flex justify-between gap-5 ${k === m ? "font-semibold" : "text-soft"}`}>{NAME[k]}<span className="money">{show(k, at[k])}</span></p>)}{was && <p className="mt-1 flex justify-between gap-5 border-t border-line pt-1 text-soft">{was.name}<span className="money">{show(m, was[m])}</span></p>}</>}>
            {({ x, y }) => {
              const line = (list: typeof rows) => list.map((r, n) => `${n ? "L" : "M"}${x(n)},${y(r[m])}`).join(""), end = rows.length - 1;
              return !empty && (
                <g key={m} className="perf-in">
                  <clipPath id={`${id}up`}><rect x="0" y="-20" width="4000" height={y(0) + 20} /></clipPath>
                  <clipPath id={`${id}down`}><rect x="0" y={y(0)} width="4000" height="400" /></clipPath>
                  {past.length > 1 && <path d={line(past)} fill="none" stroke="var(--soft)" strokeWidth="2" strokeDasharray="1 6" strokeLinecap="round" strokeLinejoin="round" />}
                  {[["up", tone], ["down", "var(--bad)"]].map(([side, c]) => (
                    <g key={side} clipPath={`url(#${id}${side})`}>
                      <path d={`${line(rows)}L${x(end)},${y(0)}L${x(0)},${y(0)}Z`} fill={c} opacity="0.16" />
                      <path d={line(rows)} fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </g>
                  ))}
                  <circle cx={x(i)} cy={y(at[m])} r="6" fill={at[m] < 0 ? "var(--bad)" : tone} stroke="var(--hero)" strokeWidth="3" />
                </g>
              );
            }}
          </Frame>
          {empty && <p className="pointer-events-none absolute inset-0 grid place-items-center pb-6 pl-11 text-center text-soft">Nothing to draw for these dates yet.</p>}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 text-sm text-soft">
          <p className="max-w-prose">{NOTE[m]}</p>
          {!at.month && at.delivered + at.returned > 0 && <Link className="link inline-flex min-h-11 items-center" href={`/app/orders?day=${at.day}`}>See this day&rsquo;s deliveries</Link>}
        </div>
        <AsTable head={[monthly ? "Month" : "Day", ...METRICS.map((k) => NAME[k]), "Delivered"]}
          rows={rows.filter((r) => METRICS.some((k) => r[k]) || r.delivered).reverse().map((r) => [r.name, ...METRICS.map((k) => show(k, r[k])), r.delivered])} />
      </div>
    </section>
  );
}
