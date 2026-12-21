"use client";

import { useState } from "react";
import { rs } from "@/lib/format";
import type { Totals } from "@/lib/types";

const COSTS = [
  ["product_cost", "Product cost", "What the delivered socks cost you to buy."],
  ["delivery_cost", "Delivery you paid", "Free-delivery orders, one-way charges on returns, and extra delivery expenses."],
  ["packaging", "Packaging", "The packaging cost typed on each delivered or returned order."],
  ["ads", "Ad spend", "Every top-up loaded in this period, converted to rupees."],
  ["fees", "Withdrawal fees", "What Pick & Drop took when you withdrew cash."],
  ["other", "Other", "Expenses saved under Other."],
] as const;

/** Sales step down through each cost to what is left */
export function Waterfall({ t }: { t: Totals }) {
  const [open, setOpen] = useState<string>("net_profit");
  let run = t.revenue;
  const steps = COSTS.map(([key, label, about]) => { const top = run; run -= t[key]; return { key: key as string, label, about, value: t[key], from: run, to: top, color: "var(--viz-ads)" }; });
  const rows = [
    { key: "revenue", label: "Sales", about: "Products delivered. Delivery paid by customers is left out.", value: t.revenue, from: 0, to: t.revenue, color: "var(--viz-profit)" },
    ...steps,
    { key: "net_profit", label: t.net_profit < 0 ? "Net loss" : "Net profit", about: "What is left after every cost.", value: t.net_profit, from: Math.min(0, t.net_profit), to: Math.max(0, t.net_profit), color: t.net_profit < 0 ? "var(--viz-loss)" : "var(--viz-profit)" },
  ];
  const lo = Math.min(0, t.net_profit), span = Math.max(t.revenue, 1) - lo;
  const pct = (v: number) => ((v - lo) / span) * 100;
  return (
    <section className="card">
      <h2>Where the money went</h2>
      <p className="text-sm text-soft">Tap a line to see its share of sales.</p>
      <ul className="mt-3">
        {rows.map((r, n) => {
          const on = open === r.key, total = r.key === "revenue" || r.key === "net_profit";
          return (
            <li key={r.key} className={r.key === "net_profit" ? "mt-1 border-t border-line pt-1" : ""}>
              <button type="button" aria-expanded={on} onClick={() => setOpen(on ? "" : r.key)} className={`block w-full rounded-xl px-2 py-2 text-left transition-colors ${on ? "bg-sunken" : "hover:bg-sunken"}`}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className={total ? "font-bold" : "font-medium"}>{r.label}</span>
                  <span className={`money ${total ? "font-bold" : "font-semibold"}`}>{rs(total ? r.value : -r.value)}</span>
                </span>
                <span className="relative mt-1.5 block h-2.5 overflow-hidden rounded-full bg-[var(--viz-grid)]">
                  {r.value !== 0 && <span className="grow-x absolute inset-y-0 rounded-sm" style={{ left: `${pct(r.from)}%`, width: `max(3px, ${pct(r.to) - pct(r.from)}%)`, background: r.color, animationDelay: `${n * 50}ms` }} />}
                </span>
                {on && <span className="mt-2 block text-sm text-soft">{t.revenue > 0 && r.key !== "revenue" && <b className="font-semibold text-ink">{Math.round((r.value / t.revenue) * 100)}% of sales. </b>}{r.about}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
