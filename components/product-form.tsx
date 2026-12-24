import { saveProduct } from "@/app/actions";
import { ActionForm } from "./action-form";
import { Field, Rupees } from "./ui";
import type { Product } from "@/lib/types";

/** Name, prices and whether it can be ordered: the only things a new product needs */
export function ProductForm({ p }: { p?: Product }) {
  return (
    <ActionForm action={saveProduct} submit={p ? "Save changes" : "Add product and continue"} submitClass="btn-main w-full sm:w-auto" hidden={p ? { product: p.id } : undefined}
      key={p ? `${p.name}-${p.cost_per_piece}-${p.price_per_piece}-${p.active}` : "new"}>
      <Field label="Product name" name="name" placeholder="Classic Crew Socks" defaultValue={p?.name} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Rupees label="Cost price" name="cost_per_piece" defaultValue={p?.cost_per_piece} required hint="What you pay for one pair." />
        <Rupees label="Selling price" name="price_per_piece" defaultValue={p?.price_per_piece} required hint="What the customer pays for one pair." />
      </div>
      <label className="flex min-h-12 items-center gap-3">
        <input type="checkbox" name="active" defaultChecked={p?.active ?? true} className="size-6 accent-[var(--viz-profit)]" /> Can be added to new orders
      </label>
    </ActionForm>
  );
}

