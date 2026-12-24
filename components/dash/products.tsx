"use client";

import { CirclePlus, PackagePlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Delta } from "@/components/ui";
import { rs } from "@/lib/format";
import type { Overview } from "@/lib/overview";
import { Find, Pager, SectionHead, Th, Thumb, useTable } from "./table";

type Good = Overview["goods"][number];
const lasts = (d: number) => (d < 14 ? `about ${d} ${d === 1 ? "day" : "days"}` : d < 90 ? `about ${Math.round(d / 7)} weeks` : `about ${Math.round(d / 30)} months`);
const page = (g: Good) => `/app/products?product=${g.id}#p-${g.id}`;

/** What each product sold beside what is left of it, colour by colour */
export function ProductsPanel({ goods, low }: { goods: Good[]; low: number }) {
  const [only, setOnly] = useState<"all" | "low" | "out" | "slow">("all");
  const colours = goods.flatMap((g) => g.colours), out = colours.filter((c) => !c.stock).length, few = colours.filter((c) => c.stock > 0 && c.stock <= low).length, fine = colours.length - out - few;
  const slow = goods.filter((g) => g.slow).length, pairs = goods.reduce((n, g) => n + g.stock, 0), sales = goods.reduce((n, g) => n + g.revenue, 0), best = Math.max(0, ...goods.map((g) => g.pieces));
  const keep = { all: () => true, slow: (g: Good) => g.slow, out: (g: Good) => g.colours.some((c) => !c.stock), low: (g: Good) => g.colours.some((c) => c.stock > 0 && c.stock <= low) };
  const t = useTable(goods.filter(keep[only]), {
    text: (g) => `${g.name} ${g.colours.map((c) => c.name).join(" ")}`,
    by: { name: (g) => g.name, sold: (g) => g.pieces, revenue: (g) => g.revenue, stock: (g) => g.stock, change: (g) => (g.before ? g.pieces / g.before : g.pieces ? 999 : 0) }, first: ["sold", -1], size: 8,
  });
  const parts = [["all", "Well stocked", fine, "var(--viz-profit)"], ["low", "Running low", few, "var(--sun)"], ["out", "Sold out", out, "var(--viz-loss)"]] as const;
  const filters = [["all", "All"], ["low", `Low (${few})`], ["out", `Sold out (${out})`], ["slow", `Not selling (${slow})`]] as const;
  return (
    <>
      <SectionHead title="Products and stock" about={goods.length ? `${pairs.toLocaleString("en-IN")} pairs of ${goods.length} ${goods.length === 1 ? "product" : "products"}, which cost you ${rs(goods.reduce((n, g) => n + g.stock * g.cost, 0)).replace(" ", "\u00a0")}` : "No products yet"}>
        <Link href="/app/products?add=1" className="btn-plain min-h-11 px-4 text-sm"><CirclePlus className="size-4" aria-hidden="true" />Add a product</Link>
        <Link href="/app/products" className="btn-plain min-h-11 px-4 text-sm"><PackagePlus className="size-4" aria-hidden="true" />Update stock</Link>
      </SectionHead>
      {colours.length > 0 && (
        <div className="mt-5">
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">{parts.map(([k, , n, c]) => n > 0 && <span key={k} style={{ flexGrow: n, background: c }} />)}</div>
          <ul className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1 text-sm">{parts.map(([k, label, n, c]) => <li key={k} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: c }} aria-hidden="true" /><b className="tabular-nums">{n}</b><span className="text-soft">{n === 1 ? "colour" : "colours"} {label.toLowerCase()}</span></li>)}</ul>
        </div>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-full overflow-x-auto" style={{ scrollbarWidth: "none" }}><div className="seg w-max" role="group" aria-label="Which products">{filters.map(([k, label]) => <button key={k} type="button" className="whitespace-nowrap" aria-pressed={only === k} onClick={() => { setOnly(k); t.go(0); }}>{label}</button>)}</div></div>
        <Find value={t.q} onChange={t.find} label="Search products or colours" />
      </div>
      {t.view.length > 0 ? (
        <table className="dash-table mt-3 w-full">
          <thead><tr>
            <Th t={t} k="name">Product</Th><th scope="col" className="hidden text-left lg:table-cell">Stock by colour</th><Th t={t} k="stock" right className="hidden lg:table-cell">In stock</Th>
            <Th t={t} k="sold" right>Sold</Th><Th t={t} k="revenue" right className="hidden lg:table-cell">Revenue</Th><Th t={t} k="change" right className="hidden lg:table-cell">Performance</Th>
          </tr></thead>
          <tbody>
            {t.view.map((g) => {
              const chips = g.colours.length ? (
                <ul className="flex flex-wrap gap-1.5">{g.colours.map((c) => (
                  <li key={c.id} className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm ${!c.stock ? "bg-bad-soft text-bad" : c.stock <= low ? "bg-sun-soft text-sun-ink" : "bg-card"}`}>
                    <span className="size-3 rounded-full border border-line" style={{ background: c.hex }} aria-hidden="true" />{c.name}<b className="tabular-nums">{c.stock || "Sold out"}</b>{c.stock > 0 && c.stock <= low && <span>left</span>}
                  </li>
                ))}</ul>
              ) : <span className="text-sm text-soft">No colours yet, so its stock is not counted. <Link href={page(g)} className="link">Add colours</Link></span>;
              const stock = !g.colours.length ? "Not counted" : `${g.stock} pairs`, note = g.slow ? "None sold in 60 days" : g.colours.length && g.stock && g.lasts !== null ? `Lasts ${lasts(g.lasts)}` : "";
              return (
                <tr key={g.id}>
                  <td className="lg:w-72"><Link href={page(g)} className="press group/p flex items-center gap-3"><Thumb photo={g.photo} className="size-14" /><span className="min-w-0"><span className="block font-semibold leading-snug group-hover/p:underline">{g.name}</span><span className="block text-sm text-soft">{rs(g.price)} each</span></span></Link>
                    <div className="mt-2.5 lg:hidden">{chips}{note && <p className="mt-1.5 text-sm text-soft lg:hidden">{note}</p>}</div></td>
                  <td className="hidden lg:table-cell">{chips}</td>
                  <td className="hidden whitespace-nowrap text-right lg:table-cell"><span className={g.colours.length ? "font-semibold" : "text-soft"}>{stock}</span>{note && <span className={`block text-sm ${g.slow ? "font-semibold text-sun-ink" : "text-soft"}`}>{note}</span>}</td>
                  <td className="money text-right align-top font-semibold lg:align-middle">{g.pieces}<span className="block text-sm font-normal text-soft lg:hidden">{rs(g.revenue)}</span></td>
                  <td className="money hidden text-right lg:table-cell">{rs(g.revenue)}{sales > 0 && g.revenue > 0 && <span className="block text-sm text-soft">{Math.round((g.revenue / sales) * 100)}% of sales</span>}</td>
                  <td className="hidden whitespace-nowrap text-right lg:table-cell">{g.pieces > 0 && g.pieces === best && <span className="block text-sm font-semibold text-brand-ink">Best seller</span>}{g.pieces || g.before ? <Delta now={g.pieces} prev={g.before} /> : <span className="text-sm text-soft">None sold</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : <p className="mt-3 border-y border-line py-10 text-center text-soft">{!goods.length ? <>Nothing to show yet. <Link href="/app/products?add=1" className="link">Add your first product</Link></> : t.q ? "No product matches." : "Nothing here. That is good news."}</p>}
      <Pager t={t} noun="products" />
      {goods.length > 0 && <p className="mt-4 max-w-prose text-sm text-soft">Sold and revenue are for the dates you chose, before order discounts. Stock is what is left now. It is kept by colour: products have no sizes recorded. Orders you type in do not lower the stock, so lower it on the Products page.</p>}
    </>
  );
}
