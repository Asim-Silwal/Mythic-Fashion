"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Find, Pager, Th, Thumb, useTable } from "@/components/dash/table";
import { rs } from "@/lib/format";

export type Item = { id: string; name: string; photo: string | null; price: number; active: boolean; published: boolean; sold: number; colours: number; stock: number; out: number; low: number };

const KEEP = { all: () => true, low: (p: Item) => p.out + p.low > 0, published: (p: Item) => p.published, hidden: (p: Item) => !p.published };
type Only = keyof typeof KEEP;

function Stock({ p }: { p: Item }) {
  if (!p.colours) return <span className="text-sm text-soft">Not counted yet</span>;
  const note = !p.stock ? "Out of stock" : [p.out && `${p.out} sold out`, p.low && `${p.low} low`].filter(Boolean).join(", ");
  return <span className="block"><span className="block whitespace-nowrap font-semibold tabular-nums">{p.stock} {p.stock === 1 ? "pair" : "pairs"}</span>{note && <span className={`block text-sm ${p.out ? "text-bad" : "text-sun-ink"}`}>{note}</span>}</span>;
}
const Status = ({ p }: { p: Item }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold"><span className={`size-2 rounded-full ${p.published ? "bg-good" : "bg-[var(--viz-base)]"}`} aria-hidden="true" />{p.published ? "Published" : "Not published"}</span>
);

export function ProductList({ items, first }: { items: Item[]; first: Only }) {
  const [only, setOnly] = useState<Only>(first);
  const t = useTable(items.filter(KEEP[only]), { text: (p) => p.name, by: { place: (p) => items.indexOf(p), name: (p) => p.name, price: (p) => p.price, stock: (p) => p.stock, sold: (p) => p.sold }, first: ["place", 1], size: 20 });
  if (!items.length) return <p className="panel px-5 py-12 text-center text-soft">No products yet. <Link href="/app/products/new" className="link">Add your first product</Link></p>;
  return (
    <>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Find value={t.q} onChange={t.find} label="Search products" />
        <div className="seg max-lg:grid-flow-row max-lg:grid-cols-2 sm:max-lg:grid-cols-4" role="group" aria-label="Which products">
          {([["all", "All"], ["low", "Needs stock"], ["published", "Published"], ["hidden", "Not published"]] as const).map(([k, label]) => <button key={k} type="button" className="whitespace-nowrap" aria-pressed={only === k} onClick={() => { setOnly(k); t.go(0); }}>{label}</button>)}
        </div>
      </div>
      {!t.view.length ? <p className="panel px-5 py-12 text-center text-soft">{t.q ? "No product matches." : only === "low" ? "Every product is well stocked." : "Nothing here."}</p> : (
        <div className="panel">
          <table className="list-table hidden md:table">
            <thead><tr><Th t={t} k="name">Product</Th><Th t={t} k="price" right>Price</Th><Th t={t} k="stock">In stock</Th><th scope="col">Status</th><Th t={t} k="sold" right>Sold</Th></tr></thead>
            <tbody>
              {t.view.map((p) => (
                <tr key={p.id}>
                  <td><Link href={`/app/products/${p.id}`} className="group flex items-center gap-4"><Thumb photo={p.photo} className="size-14" />
                    <span className="min-w-0"><span className="block font-semibold group-hover:underline">{p.name}</span><span className="block text-sm text-soft">{p.colours} {p.colours === 1 ? "colour" : "colours"}{!p.active && ", hidden in new orders"}</span></span></Link></td>
                  <td className="money text-right font-semibold">{rs(p.price)}</td><td><Stock p={p} /></td><td><Status p={p} /></td><td className="text-right tabular-nums">{p.sold}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-line md:hidden">
            {t.view.map((p) => (
              <li key={p.id}><Link href={`/app/products/${p.id}`} className="press flex items-center gap-3.5 px-4 py-3.5">
                <Thumb photo={p.photo} className="size-16" />
                <span className="min-w-0 flex-1"><span className="flex justify-between gap-3 font-semibold"><span className="min-w-0">{p.name}</span><span className="money">{rs(p.price)}</span></span>
                  <span className="mt-1 flex items-start justify-between gap-3"><Stock p={p} /><Status p={p} /></span></span>
                <ChevronRight className="size-5 shrink-0 text-soft" aria-hidden="true" />
              </Link></li>
            ))}
          </ul>
        </div>
      )}
      <Pager t={t} noun="products" />
    </>
  );
}
