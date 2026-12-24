import { addColour, removeColour, saveColour, saveProductShop, saveStock, setOnWebsite } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ProductForm } from "@/components/product-form";
import { ColourPhoto, ProductPhotos } from "@/components/product-photos";
import { TitleBar } from "@/components/title-bar";
import { Field, Row } from "@/components/ui";
import { rs } from "@/lib/format";
import { LOW_STOCK } from "@/lib/overview";
import { CATEGORY, photoUrl, TAG } from "@/lib/shop";
import { db, load } from "@/lib/supabase";
import type { Colour, Product } from "@/lib/types";
import { Check, ChevronDown, ChevronLeft, ExternalLink, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata = { title: "Edit product" };

type Full = Product & { slug: string | null; product_colours: Colour[] };

function ColourRow({ c, choices }: { c: Colour; choices: string[] }) {
  return (
    <li>
      <details className="group rounded-lg border border-line">
        <summary className="press flex min-h-14 items-center gap-3 rounded-xl px-3 py-2">
          {c.photo
            ? <img src={photoUrl(c.photo)} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
            : <span className="size-10 shrink-0 rounded-lg border border-line" style={{ background: c.hex }} aria-hidden="true" />}
          <span className="min-w-0 flex-1"><span className="block font-semibold">{c.name}</span>
            <span className="block text-sm text-soft">{c.photo ? "Photo added" : "No photo yet"}</span></span>
          <ChevronDown className="size-5 shrink-0 text-soft transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-3 border-t border-line p-3">
          <ColourPhoto colour={c.id} name={c.name} url={c.photo ? photoUrl(c.photo) : null}
            choices={choices.filter((x) => x !== c.photo).map((path) => ({ path, url: photoUrl(path) }))} />
          <ActionForm action={saveColour} hidden={{ colour: c.id }} submit={`Save ${c.name}`} closeOnDone
            className="space-y-3" key={`${c.name}-${c.hex}`}>
            <div className="grid grid-cols-[3rem_1fr] items-end gap-2"><label className="block"><span className="sr-only">Colour of {c.name}</span>
              <input type="color" name="hex" defaultValue={c.hex} className="h-12 w-12 cursor-pointer rounded-xl border border-line bg-card p-1" /></label>
            <Field label="Colour" name="name" defaultValue={c.name} required maxLength={40} />
            </div>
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

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const d = await db();
  const [p, sold] = await Promise.all([
    load<Full | null>(d.from("products").select("*, product_colours(*)").eq("id", id).maybeSingle()),
    load<{ pieces_sold: number } | null>(d.from("product_sales").select("pieces_sold").eq("id", id).maybeSingle()),
  ]);
  if (!p) notFound();
  const colours = [...p.product_colours].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  const stock = colours.reduce((n, c) => n + c.stock, 0), inStock = stock > 0;
  // Photos a colour can reuse: the product’s own, then ones other colours already have
  const choices = [...new Set([...p.photos, ...colours.map((c) => c.photo).filter((x): x is string => !!x)])];
  const canShow = p.price_per_piece > 0 && p.photos.length > 0 && inStock;
  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <Link href="/app/products" className="back"><ChevronLeft className="size-5" aria-hidden="true" />Products</Link>
        <header className="page-head"><h1>{p.name}</h1>
          {p.on_website && p.slug && <Link href={`/p/${p.slug}`} target="_blank" className="btn-plain"><ExternalLink className="size-5" aria-hidden="true" />See on website</Link>}</header>
        <TitleBar title={p.name} back={{ href: "/app/products", label: "Products" }} />
      </div>
      <div className="grid gap-4 md:gap-6 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] xl:items-start">
        <div className="min-w-0 space-y-4 md:space-y-6">
          <section className="card space-y-4"><h2>Basic information and pricing</h2><ProductForm p={p} /></section>

          <section className="card space-y-4"><h2>Product images</h2>
            <ProductPhotos product={p.id} name={p.name} photos={p.photos.map((path) => ({ path, url: photoUrl(path) }))} /></section>

          <section id="stock" className="card space-y-4">
            <div className="flex items-baseline justify-between gap-3"><h2>Inventory</h2><p className="text-sm text-soft"><b className="tabular-nums text-ink">{stock}</b> pairs in stock</p></div>
            {colours.length ? (
              <ActionForm action={saveStock} submit="Save stock" submitClass="btn-main w-full sm:w-auto" done="Stock saved." key={colours.map((c) => c.id).join()}>
                <ul className="divide-y divide-line border-y border-line">
                  {colours.map((c) => (
                    <li key={c.id} className="flex min-h-15 items-center gap-3 py-2">
                      <span className="size-6 shrink-0 rounded-full border border-line" style={{ background: c.hex }} aria-hidden="true" />
                      <span className="min-w-0 flex-1 font-semibold">{c.name}{c.stock <= LOW_STOCK && <span className={`ml-2 text-sm ${c.stock ? "text-sun-ink" : "text-bad"}`}>{c.stock ? "Low" : "Sold out"}</span>}</span>
                      <input type="hidden" name={`was-${c.id}`} value={c.stock} />
                      <input key={c.stock} name={`stock-${c.id}`} defaultValue={c.stock} inputMode="numeric" pattern="[0-9]*" required aria-label={`Pairs of ${c.name} in stock`} className="field w-24 text-right tabular-nums" />
                    </li>
                  ))}
                </ul>
              </ActionForm>
            ) : <p className="text-soft">Stock is counted by colour. Add the first colour below.</p>}
          </section>

          <section className="card space-y-4">
            <div><h2>Colours</h2><p className="text-sm text-soft">On the website, picking a colour shows its photo.</p></div>
            {colours.length > 0 && <ul className="space-y-2">{colours.map((c) => <ColourRow key={c.id} c={c} choices={choices} />)}</ul>}
            <details className="rounded-lg bg-sunken p-3" open={!colours.length}>
              <summary className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-ink"><Plus className="size-4" aria-hidden="true" />Add a colour</summary>
              <ActionForm action={addColour} hidden={{ product: p.id }} submit="Add colour" done="Added." closeOnDone className="mt-2 space-y-3">
                <div className="grid grid-cols-[3rem_1fr_7rem] items-end gap-2"><label className="block"><span className="sr-only">Colour</span>
                  <input type="color" name="hex" defaultValue="#e3a3a6" className="h-12 w-12 cursor-pointer rounded-lg border border-line bg-card p-1" /></label>
                <Field label="Colour" name="name" placeholder="Pink" required maxLength={40} />
                <Field label="Pairs in stock" name="stock" inputMode="numeric" pattern="[0-9]*" placeholder="0" required /></div>
              </ActionForm>
            </details>
          </section>
        </div>

        <div className="min-w-0 space-y-4 md:space-y-6">
          <section className="card space-y-4">
            <div className="flex items-center justify-between gap-3"><h2>Publishing</h2><span className={`rounded-full px-2.5 py-1 text-sm font-semibold ${p.on_website ? "bg-good-soft text-good" : "bg-sunken text-soft"}`}>{p.on_website ? "Published" : "Not published"}</span></div>
            {!p.on_website && (
              <ul className="space-y-1.5 text-sm">
                <Ready ok={p.price_per_piece > 0}>Selling price</Ready><Ready ok={p.photos.length > 0}>At least one photo</Ready><Ready ok={inStock}>A colour with stock</Ready>
              </ul>
            )}
            <ActionForm action={setOnWebsite} hidden={{ product: p.id, on: p.on_website ? "0" : "1" }} disabled={!p.on_website && !canShow}
              submit={p.on_website ? "Unpublish from website" : "Publish on website"} submitClass={p.on_website ? "btn-plain w-full" : "btn-main w-full"} />
          </section>
          <section className="card"><h2>At a glance</h2>
            <dl className="mt-2"><Row label="Profit on each pair">{rs(p.price_per_piece - p.cost_per_piece)}</Row><Row label="Pairs sold">{sold?.pieces_sold ?? 0}</Row><Row label="Stock at cost price">{rs(stock * p.cost_per_piece)}</Row></dl></section>
          <section className="card space-y-4"><h2>Website details</h2>
            <ActionForm action={saveProductShop} hidden={{ product: p.id }} submit="Save details" key={`${p.description}-${p.category}-${p.tag}-${p.sort}`}>
              <label className="block"><span className="label">Description</span>
                <textarea name="description" defaultValue={p.description} rows={5} maxLength={2000} className="field py-3" placeholder="What it feels like, size, fabric and how to wash it." /></label>
              <label className="block"><span className="label">For</span>
                <select name="category" defaultValue={p.category} className="field">{Object.entries(CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label className="block"><span className="label">Label on the card</span>
                <select name="tag" defaultValue={p.tag ?? ""} className="field"><option value="">None</option>{Object.entries(TAG).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <Field label="Place on the page" name="sort" defaultValue={p.sort} inputMode="numeric" pattern="[0-9]*" hint="1 shows first." />
            </ActionForm></section>
        </div>
      </div>
    </div>
  );
}
