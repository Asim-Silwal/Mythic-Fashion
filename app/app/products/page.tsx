import { addColour, removeColour, saveColour, saveProduct, saveProductShop, setOnWebsite } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ColourPhoto, ProductPhotos } from "@/components/product-photos";
import { Check, ChevronDown, Globe, Package, Pencil, Plus, Trash2, X } from "lucide-react";
import { Field, Head, Rupees } from "@/components/ui";
import { ProductsPanel } from "@/components/dash/products";
import { PeriodPicker } from "@/components/period-picker";
import { periodRange, rs, today } from "@/lib/format";
import { loadGoods, LOW_STOCK } from "@/lib/overview";
import { CATEGORY, photoUrl, TAG } from "@/lib/shop";
import { db, load } from "@/lib/supabase";
import type { Colour, Product } from "@/lib/types";

export const metadata = { title: "Products" };

type Row = Product & { created_at: string; product_colours: Colour[] };

function ProductForm({ p }: { p?: Product }) {
  return (
    <ActionForm action={saveProduct} submit={p ? "Save changes" : "Add product"} hidden={p ? { product: p.id } : undefined} done="Saved." closeOnDone
      key={p ? `${p.name}-${p.cost_per_piece}-${p.price_per_piece}-${p.active}` : "new"}>
      <Field label="Name" name="name" defaultValue={p?.name} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Rupees label="Cost price per piece" name="cost_per_piece" defaultValue={p?.cost_per_piece} required hint="What you pay for one piece." />
        <Rupees label="Selling price per piece" name="price_per_piece" defaultValue={p?.price_per_piece} required hint="What the customer pays for one piece, in the app and on the website." />
      </div>
      <label className="flex min-h-12 items-center gap-3">
        <input type="checkbox" name="active" defaultChecked={p?.active ?? true} className="size-6 accent-[var(--viz-profit)]" /> Show when making orders
      </label>
    </ActionForm>
  );
}

function ColourRow({ c, choices }: { c: Colour; choices: string[] }) {
  return (
    <li>
      <details className="group rounded-xl border border-line">
        <summary className="press flex min-h-14 items-center gap-3 rounded-xl px-3 py-2">
          {c.photo
            ? <img src={photoUrl(c.photo)} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
            : <span className="size-10 shrink-0 rounded-lg border border-line" style={{ background: c.hex }} aria-hidden="true" />}
          <span className="min-w-0 flex-1"><span className="block font-semibold">{c.name}</span>
            <span className={`block text-sm ${c.stock ? "text-soft" : "font-semibold text-bad"}`}>{c.stock ? `${c.stock} in stock` : "Sold out"}{!c.photo && " · no photo yet"}</span></span>
          <ChevronDown className="size-5 shrink-0 text-soft transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-3 border-t border-line p-3">
          <ColourPhoto colour={c.id} name={c.name} url={c.photo ? photoUrl(c.photo) : null}
            choices={choices.filter((x) => x !== c.photo).map((path) => ({ path, url: photoUrl(path) }))} />
          <ActionForm action={saveColour} hidden={{ colour: c.id }} submit={`Save ${c.name}`} done="Saved." closeOnDone
            className="space-y-3" key={`${c.name}-${c.hex}-${c.stock}`}>
            <div className="grid grid-cols-[3rem_1fr_7rem] items-end gap-2"><label className="block"><span className="sr-only">Colour of {c.name}</span>
              <input type="color" name="hex" defaultValue={c.hex} className="h-12 w-12 cursor-pointer rounded-xl border border-line bg-card p-1" /></label>
            <Field label="Colour" name="name" defaultValue={c.name} required maxLength={40} />
            <Field label="Pairs in stock" name="stock" defaultValue={c.stock} inputMode="numeric" pattern="[0-9]*" required /></div>
          </ActionForm>
          <ActionForm action={removeColour} hidden={{ colour: c.id }} className="" submitClass="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-1 text-sm font-semibold text-bad"
            submit={<><Trash2 className="size-4" aria-hidden="true" />Remove {c.name}</>}
            confirm={{ title: `Remove ${c.name}?`, body: "Customers won't be able to pick this colour. Orders already placed keep it.", yes: "Remove" }} />
        </div>
      </details>
    </li>
  );
}

function Ready({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className={`flex items-center gap-2 ${ok ? "text-good" : "text-soft"}`}>
      {ok ? <Check className="size-4 shrink-0" aria-hidden="true" /> : <X className="size-4 shrink-0" aria-hidden="true" />}
      <span>{children}<span className="sr-only">{ok ? ": done" : ": still needed"}</span></span>
    </li>
  );
}

function Website({ p }: { p: Row }) {
  const colours = [...p.product_colours].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  const inStock = colours.some((c) => c.stock > 0);
  // Photos a colour can reuse: the product’s own, then ones other colours already have
  const choices = [...new Set([...p.photos, ...colours.map((c) => c.photo).filter((x): x is string => !!x)])];
  const ready = p.price_per_piece > 0 && p.photos.length > 0 && inStock;
  return (
    <div className="space-y-6 pt-3">
      <section className="space-y-3">
        <h3 className="font-semibold">Photos</h3>
        <ProductPhotos product={p.id} name={p.name} photos={p.photos.map((path) => ({ path, url: photoUrl(path) }))} />
      </section>

      <section className="space-y-3">
        <h3 className="font-semibold">Colours and stock</h3>
        <p className="text-sm text-soft">Give each colour a photo: on the website, picking a colour shows its photo.</p>
        {colours.length > 0 && <ul className="space-y-2">{colours.map((c) => <ColourRow key={c.id} c={c} choices={choices} />)}</ul>}
        <details className="rounded-xl bg-sunken p-3" open={!colours.length}>
          <summary className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-ink"><Plus className="size-4" aria-hidden="true" />Add a colour</summary>
          <ActionForm action={addColour} hidden={{ product: p.id }} submit="Add colour" done="Added." closeOnDone className="mt-2 space-y-2">
            <div className="grid grid-cols-[3rem_1fr_7rem] items-end gap-2"><label className="block"><span className="sr-only">Colour</span>
              <input type="color" name="hex" defaultValue="#e3a3a6" className="h-12 w-12 cursor-pointer rounded-xl border border-line bg-card p-1" /></label>
            <Field label="Colour" name="name" placeholder="Pink" required maxLength={40} />
            <Field label="Pairs in stock" name="stock" inputMode="numeric" pattern="[0-9]*" placeholder="0" required /></div>
          </ActionForm>
        </details>
      </section>

      <details className="group rounded-xl border border-line">
        <summary className="press flex min-h-12 items-center justify-between gap-2 rounded-xl px-3 font-semibold">Details for the website
          <ChevronDown className="size-5 text-soft transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
        <div className="border-t border-line p-3"><ActionForm action={saveProductShop} hidden={{ product: p.id }} submit="Save details" done="Saved." closeOnDone key={`${p.description}-${p.category}-${p.tag}-${p.sort}`}>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block"><span className="label">For</span>
              <select name="category" defaultValue={p.category} className="field">{Object.entries(CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label className="block"><span className="label">Label on the card</span>
              <select name="tag" defaultValue={p.tag ?? ""} className="field"><option value="">None</option>{Object.entries(TAG).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <Field label="Place on the page" name="sort" defaultValue={p.sort} inputMode="numeric" pattern="[0-9]*" hint="1 shows first." />
          </div>
          <label className="block"><span className="label">Description</span>
            <textarea name="description" defaultValue={p.description} rows={4} maxLength={2000} className="field py-3"
              placeholder="What it feels like, size, fabric and how to wash it." /></label>
        </ActionForm></div>
      </details>

      <section className="space-y-3 rounded-xl border border-line p-4">
        <h3 className="flex items-center gap-2 font-semibold"><Globe className="size-5" aria-hidden="true" />{p.on_website ? "Shown on the website" : "Not on the website yet"}</h3>
        {!p.on_website && (
          <ul className="space-y-1 text-sm">
            <Ready ok={p.price_per_piece > 0}>Selling price</Ready>
            <Ready ok={p.photos.length > 0}>At least one photo</Ready>
            <Ready ok={inStock}>A colour with stock</Ready>
          </ul>
        )}
        <ActionForm action={setOnWebsite} hidden={{ product: p.id, on: p.on_website ? "0" : "1" }} disabled={!p.on_website && !ready}
          submit={p.on_website ? "Hide from website" : "Show on website"} submitClass={p.on_website ? "btn-plain w-full" : "btn-main w-full"} />
        <p className="text-sm text-soft">The website itself comes in the next stage. Until then this only marks the product as ready.</p>
      </section>
    </div>
  );
}

export default async function Products({ searchParams }: { searchParams: Promise<{ product?: string; add?: string; period?: string; from?: string; to?: string }> }) {
  const sp = await searchParams, { product, add } = sp, r = periodRange(sp); // links from the Dashboard open the right part
  const d = await db();
  const [rows, sold] = await Promise.all([
    load<Row[]>(d.from("products").select("*, product_colours(*)").order("active", { ascending: false }).order("sort").order("created_at")),
    load<{ id: string; pieces_sold: number }[]>(d.from("product_sales").select("id, pieces_sold")),
  ]);
  const pieces = new Map(sold.map((s) => [s.id, s.pieces_sold]));
  const products = rows.map((p) => ({ ...p, pieces_sold: pieces.get(p.id) ?? 0 }));
  const goods = (await loadGoods(r, rows)).filter((g) => g.active || g.pieces > 0);
  return (
    <div className="space-y-4">
      <Head title="Products" />
      <details className="group" open={add === "1"}>
        <summary className="btn-main w-full sm:w-auto"><Plus className="size-5 transition-transform group-open:rotate-45" aria-hidden="true" />Add product</summary>
        <div className="card mt-3"><ProductForm /></div>
      </details>
      <ul className="grid gap-4 lg:grid-cols-2 lg:items-start">
        {products.map((p) => (
          <li key={p.id} id={`p-${p.id}`}>
            <details open={p.id === product} className={`card group/p ${p.active ? "" : "opacity-80"}`}>
              <summary className="press -m-2 flex items-center gap-3 rounded-2xl p-2">
                {p.photos[0]
                  ? <img src={photoUrl(p.photos[0])} alt="" className="size-14 shrink-0 rounded-2xl object-cover" />
                  : <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink"><Package className="size-6" aria-hidden="true" /></span>}
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-lg font-semibold leading-snug">{p.name}</span>
                  <span className="block text-sm text-soft"><span className="money">{rs(p.price_per_piece)}</span> a piece · {p.pieces_sold} sold{!p.active && " · hidden in orders"}</span>
                  <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${p.on_website ? "bg-good-soft text-good" : "bg-sunken text-soft"}`}>
                    <Globe className="size-3.5" aria-hidden="true" />{p.on_website ? "On website" : "Not on website"}</span>
                </span>
                <ChevronDown className="size-6 shrink-0 text-soft transition-transform group-open/p:rotate-180" aria-hidden="true" />
              </summary>
              <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-sunken p-3">
                {([["Selling price", p.price_per_piece], ["Cost price", p.cost_per_piece], ["Margin", p.price_per_piece - p.cost_per_piece]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-soft">{k}</dt><dd className="money font-bold">{rs(v)}</dd></div>)}
              </dl>
              <details className="mt-2">
                <summary className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-ink"><Pencil className="size-4" aria-hidden="true" />Edit name and prices</summary>
                <div className="pt-3"><ProductForm p={p} /></div>
              </details>
              <details open={p.id === product} className="border-t border-line">
                <summary className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-ink"><Globe className="size-4" aria-hidden="true" />Website: photos, colours and stock</summary>
                <Website p={p} />
              </details>
            </details>
          </li>
        ))}
      </ul>
      {goods.length > 0 && (
        <details className="card group/s" open={!!sp.period}>
          <summary className="flex min-h-11 items-center justify-between gap-3"><h2>Sales and stock by product</h2><ChevronDown className="size-5 shrink-0 text-soft transition-transform group-open/s:rotate-180" aria-hidden="true" /></summary>
          <div className="space-y-4 pt-3"><PeriodPicker base="/app/products" period={r.period} from={r.from} to={r.to} today={today()} /><ProductsPanel goods={goods} low={LOW_STOCK} /></div>
        </details>
      )}
      <p className="text-sm text-soft">Sold counts pieces in delivered orders. Price changes apply to new orders only.</p>
    </div>
  );
}
