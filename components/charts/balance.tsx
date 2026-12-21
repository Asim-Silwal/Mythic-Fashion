"use client";

import { useState } from "react";
import { rs, showDay } from "@/lib/format";
import { AsTable, Frame, Toggle } from "./base";

type Point = { day: string; bank: number; pd: number };

export function BalanceChart({ points }: { points: Point[] }) {
  const [range, setRange] = useState<"30" | "90">("30");
  const [account, setAccount] = useState<"bank" | "pd">("bank");
  const rows = points.slice(-Number(range));
  const [picked, setPicked] = useState<number>();
  const i = Math.min(picked ?? rows.length - 1, rows.length - 1), at = rows[i];
  const vals = rows.map((r) => r[account]);
  return (
    <section className="card min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Balance over time</h2>
        <div className="flex flex-wrap gap-2">
          <Toggle label="Account" options={[["bank", "My Bank"], ["pd", "Pick & Drop"]] as const} value={account} onChange={setAccount} />
          <Toggle label="Range" options={[["30", "30 days"], ["90", "90 days"]] as const} value={range} onChange={(r) => { setRange(r); setPicked(undefined); }} />
        </div>
      </div>
      <div className="mb-3 mt-4" aria-live="polite"><p className="text-sm text-soft">{showDay(at.day)}</p><p className="figure mt-1 text-3xl">{rs(at[account])}</p></div>
      <Frame title="Balance by day" count={rows.length} labels={rows.map((r) => showDay(r.day).replace(/ \d{4}$/, ""))} min={Math.min(...vals)} max={Math.max(...vals)} active={i} onActive={setPicked} describe={`${showDay(at.day)}: ${rs(at[account])}`}>
        {({ x, y }) => {
          const line = rows.map((r, n) => `${n ? "L" : "M"}${x(n)},${y(r[account])}`).join("");
          return (
            <>
              <path d={`${line}L${x(rows.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill="var(--viz-profit)" opacity="0.1" />
              <path d={line} fill="none" stroke="var(--viz-profit)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              <circle cx={x(i)} cy={y(at[account])} r="5.5" fill="var(--viz-profit)" stroke="var(--card)" strokeWidth="2" />
            </>
          );
        }}
      </Frame>
      <AsTable head={["Day", "My Bank", "Pick & Drop"]} rows={[...rows].reverse().map((r) => [showDay(r.day), rs(r.bank), rs(r.pd)])} />
    </section>
  );
}
