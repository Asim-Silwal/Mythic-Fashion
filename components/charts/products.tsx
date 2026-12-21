"use client";

import { useState } from "react";
import { rs } from "@/lib/format";
import { Toggle } from "./base";

export type Sold = { name: string; pieces: number; revenue: number; margin: number };
const VIEWS = [["pieces", "Pieces"], ["revenue", "Sales"], ["margin", "Margin"]] as const;

export function ProductBars({ products }: { products: Sold[] }) {
  const [view, setView] = useState<"pieces" | "revenue" | "margin">("pieces");
  const max = Math.max(1, ...products.map((p) => p[view]));
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2>Best sellers</h2><Toggle label="Compare products by" options={VIEWS} value={view} onChange={setView} /></div>
      <ul className="mt-4 space-y-4">
        {[...products].sort((a, b) => b[view] - a[view]).map((p) => (
          <li key={p.name}>
            <div className="flex items-baseline justify-between gap-3"><span className="font-medium">{p.name}</span><span className="money font-bold">{view === "pieces" ? `${p.pieces} ${p.pieces === 1 ? "piece" : "pieces"}` : rs(p[view])}</span></div>
            <div className="mt-1.5 h-2.5 rounded-full bg-[var(--viz-grid)]"><div className="h-full rounded-r bg-[var(--viz-profit)] transition-[width] duration-500" style={{ width: `${Math.max(0, (p[view] / max) * 100)}%` }} /></div>
          </li>
        ))}
      </ul>
      {view === "margin" && <p className="mt-3 text-sm text-soft">Selling price minus what the product cost you, before delivery, packaging and ads.</p>}
    </section>
  );
}
