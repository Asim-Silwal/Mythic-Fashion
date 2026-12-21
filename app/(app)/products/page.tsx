import { saveProduct } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Package, Pencil, Plus } from "lucide-react";
import { Field, Head, Rupees } from "@/components/ui";
import { rs } from "@/lib/format";
import { db, load } from "@/lib/supabase";
import type { Product } from "@/lib/types";

export const metadata = { title: "Products" };

function ProductForm({ p }: { p?: Product }) {
  return (
    <ActionForm action={saveProduct} submit={p ? "Save changes" : "Add product"} hidden={p ? { product: p.id } : undefined} done="Saved."
      key={p ? `${p.name}-${p.cost_per_piece}-${p.price_per_piece}-${p.active}` : "new"}>
      <Field label="Name" name="name" defaultValue={p?.name} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Rupees label="Cost price per piece" name="cost_per_piece" defaultValue={p?.cost_per_piece} required hint="What you pay for one piece." />
        <Rupees label="Selling price per piece" name="price_per_piece" defaultValue={p?.price_per_piece} required hint="What the customer pays for one piece." />
      </div>
      <label className="flex min-h-12 items-center gap-3">
        <input type="checkbox" name="active" defaultChecked={p?.active ?? true} className="size-6 accent-[var(--viz-profit)]" /> Show when making orders
      </label>
    </ActionForm>
  );
}

export default async function Products() {
  const products = await load<Product[]>((await db()).from("product_sales").select("*").order("active", { ascending: false }).order("created_at").order("name", { ascending: false }));
  return (
    <div className="space-y-4">
      <Head title="Products" />
      <ul className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {products.map((p) => (
          <li key={p.id} className={`card ${p.active ? "" : "opacity-70"}`}>
            <div className="flex items-start gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink"><Package className="size-6" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1"><h2>{p.name}</h2><p className="text-soft">Per piece{!p.active && ", hidden"}</p></div>
              <p className="text-right"><span className="figure block text-3xl">{p.pieces_sold}</span><span className="mt-1 block text-sm text-soft">sold</span></p>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-sunken p-3">
              {([["Selling price", p.price_per_piece], ["Cost price", p.cost_per_piece], ["Margin", p.price_per_piece - p.cost_per_piece]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-soft">{k}</dt><dd className="money font-bold">{rs(v)}</dd></div>)}
            </dl>
            <details className="mt-2">
              <summary className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-ink"><Pencil className="size-4" aria-hidden="true" />Edit</summary>
              <div className="pt-3"><ProductForm p={p} /></div>
            </details>
          </li>
        ))}
      </ul>
      <p className="text-sm text-soft">Sold counts pieces in delivered orders. See the Dashboard for today, this week or this month. Price changes apply to new orders only.</p>
      <details className="card">
        <summary className="flex min-h-11 items-center gap-2 font-semibold text-brand-ink"><Plus className="size-5" aria-hidden="true" />Add a product</summary>
        <div className="pt-3"><ProductForm /></div>
      </details>
    </div>
  );
}
