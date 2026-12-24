"use client";

import { Banknote, ChevronRight, Gift, Landmark, Minus, Plus, Search, User, X, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { useEarlyInput } from "@/lib/early-input";
import { createOrder } from "@/app/actions";
import { rs } from "@/lib/format";
import { pairs, type Line } from "@/lib/group-items";
import type { Colour, Product } from "@/lib/types";
import { ActionForm } from "./action-form";
import { AreaField } from "./area-field";
import { Thumb } from "./dash/table";
import { ItemGroups } from "./order-items";
import { Field, Row, Rupees } from "./ui";

export function Choice<T extends string>({ label, name, options, value, onChange }: {
  label: string; name: string; options: [T, string, LucideIcon][]; value: T; onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map(([v, text, Icon]) => (
          <label key={v} className="pick min-h-14">
            <input type="radio" className="sr-only" name={name} value={v} checked={value === v} onChange={() => onChange(v)} /><Icon className="size-5 shrink-0" aria-hidden="true" />{text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const toInt = (s: string) => Number(s.replace(/\D/g, "")) || 0;

type Sellable = Product & { product_colours: Colour[] };
/** What can be ordered of a product: its colours, or the product itself when it has none */
type Option = { key: string; colour: Colour | null; left: number };
const optionsOf = (p: Sellable): Option[] => p.product_colours.length
  ? p.product_colours.map((c) => ({ key: c.id, colour: c, left: c.stock }))
  : [{ key: p.id, colour: null, left: 9999 }];

function Stepper({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (n: number) => void }) {
  const set = (n: number) => onChange(Math.max(0, Math.min(max, n)));
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" className="btn-plain size-11 px-0" aria-label={`One less ${label}`} disabled={!value} onClick={() => set(value - 1)}><Minus className="size-5" aria-hidden="true" /></button>
      <input className="h-11 w-12 bg-transparent text-center text-lg font-bold tabular-nums" inputMode="numeric" pattern="[0-9]*" autoComplete="off" aria-label={`${label}, pairs`}
        value={value} onFocus={(e) => e.target.select()} onChange={(e) => set(toInt(e.target.value))} />
      <button type="button" className="btn size-11 bg-brand-soft px-0 text-brand-ink" aria-label={`One more ${label}`} disabled={value >= max} onClick={() => set(value + 1)}><Plus className="size-5" aria-hidden="true" /></button>
    </div>
  );
}

/** One product in the order, with a quantity for each of its colours */
function ProductGroup({ p, qty, onQty, onRemove }: { p: Sellable; qty: Record<string, number>; onQty: (key: string, n: number) => void; onRemove: () => void }) {
  const options = optionsOf(p), n = options.reduce((sum, o) => sum + (qty[o.key] ?? 0), 0);
  return (
    <section className="card" aria-label={p.name} data-group={p.name}>
      <div className="flex items-center gap-3">
        <Thumb photo={p.photos[0] ?? null} className="size-14" />
        <div className="min-w-0 flex-1"><h3 className="text-lg font-semibold leading-snug">{n > 0 && `${n} × `}{p.name}</h3><p className="text-sm text-soft">{rs(p.price_per_piece)} a pair</p></div>
        <button type="button" className="press -mr-2 grid size-11 shrink-0 place-items-center rounded-xl text-soft hover:bg-sunken" aria-label={`Remove ${p.name}`} onClick={onRemove}><X className="size-5" aria-hidden="true" /></button>
      </div>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {options.map((o) => (
          <li key={o.key} className={`flex min-h-15 items-center gap-3 py-2 ${qty[o.key] ? "" : "text-soft"}`}>
            {o.colour && <span className="size-6 shrink-0 rounded-full border border-line" style={{ background: o.colour.hex }} aria-hidden="true" />}
            <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug text-ink">{o.colour?.name ?? "Quantity"}</span>
              {o.colour && <span className={`block text-sm ${o.left ? "text-soft" : "text-bad"}`}>{o.left ? `${o.left} in stock` : "Out of stock"}</span>}</span>
            {o.left > 0 && <Stepper label={o.colour ? `${p.name} in ${o.colour.name}` : p.name} value={qty[o.key] ?? 0} max={o.left} onChange={(v) => onQty(o.key, v)} />}
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between gap-4 pt-3" aria-live="polite"><span className="text-soft">Total: <b className="tabular-nums text-ink">{pairs(n)}</b></span><b className="money text-lg">{rs(n * p.price_per_piece)}</b></p>
    </section>
  );
}

/** The products not in the order yet. Tapping one opens its colours. */
function Picker({ products, onPick, onClose }: { products: Sellable[]; onPick: (id: string) => void; onClose?: () => void }) {
  const [q, setQ] = useState(""), found = products.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <section className="card" aria-labelledby="pick-title">
      <div className="flex min-h-11 items-center justify-between gap-3"><h2 id="pick-title">Choose a product</h2>{onClose && <button type="button" className="link min-h-11 text-sm" onClick={onClose}>Close</button>}</div>
      {products.length > 6 && (
        <label className="relative mt-2 block"><span className="sr-only">Find a product</span><Search className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-soft" aria-hidden="true" />
          <input type="search" className="field pl-11" placeholder="Find a product" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} /></label>
      )}
      <ul className="mt-1 divide-y divide-line">
        {found.map((p) => {
          const stock = p.product_colours.reduce((n, c) => n + c.stock, 0), gone = p.product_colours.length > 0 && !stock;
          return (
            <li key={p.id}><button type="button" disabled={gone} onClick={() => onPick(p.id)} className="press flex min-h-18 w-full items-center gap-3 py-2 text-left disabled:opacity-55">
              <Thumb photo={p.photos[0] ?? null} className="size-12" />
              <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{p.name}</span><span className="block text-sm text-soft">{rs(p.price_per_piece)} a pair{p.product_colours.length > 0 && `, ${p.product_colours.length === 1 ? "1 colour" : `${p.product_colours.length} colours`}`}</span></span>
              {gone ? <span className="text-sm font-semibold text-bad">Out of stock</span> : <ChevronRight className="size-5 shrink-0 text-soft" aria-hidden="true" />}
            </button></li>
          );
        })}
        {!found.length && <li className="py-6 text-center text-soft">No product matches.</li>}
      </ul>
    </section>
  );
}

export function NewOrder({ products, pnd }: { products: Sellable[]; pnd: boolean }) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [added, setAdded] = useState<string[]>([]), [picking, setPicking] = useState(true);
  const [name, setName] = useState("");
  const [delivery, setDelivery] = useState("");
  const [discount, setDiscount] = useState("");
  const [payer, setPayer] = useState<"customer" | "me">("customer");
  const [pay, setPay] = useState<"cod" | "prepaid">("cod");
  useEarlyInput({ delivery_charge: setDelivery, discount: setDiscount, customer_name: setName });
  const [rate, setRate] = useState<{ state: "idle" | "loading" | "done" | "error"; text?: string }>({ state: "idle" });

  // Picking an area asks Pick & Drop for its charge and puts it in Delivery charge
  const asked = useRef(0);
  async function pickArea(area: string | null) {
    const mine = ++asked.current; // only the latest pick may set the charge
    if (!area) { setRate({ state: "idle" }); return; }
    setRate({ state: "loading" });
    try {
      const r = await fetch(`/api/pnd/rate?area=${encodeURIComponent(area)}`);
      const j = await r.json();
      if (mine !== asked.current) return;
      if (!r.ok) throw new Error(j.error);
      setDelivery(String(j.amount));
      setRate({ state: "done", text: `Pick & Drop charges ${rs(j.amount)} to ${j.area}, ${j.branch}. It is filled in as the delivery charge.` });
    } catch (e) {
      if (mine === asked.current) setRate({ state: "error", text: `${(e as Error).message || "Could not get the charge."} Type the delivery charge yourself.` });
    }
  }

  const groups = added.map((id) => products.find((p) => p.id === id)!), rest = products.filter((p) => !added.includes(p.id));
  const lines: (Line & { colour_id?: string })[] = groups.flatMap((p) => optionsOf(p).filter((o) => qty[o.key]).map((o) => ({
    product_id: p.id, product_name: p.name, colour_name: o.colour?.name ?? "", colour_id: o.colour?.id, colour: o.colour, quantity: qty[o.key], price_per_piece: p.price_per_piece,
  })));
  const items = lines.reduce((sum, l) => sum + l.price_per_piece * l.quantity, 0), count = lines.reduce((sum, l) => sum + l.quantity, 0);
  const off = toInt(discount);
  const tooMuch = off > items;
  const total = items - Math.min(off, items) + (payer === "customer" ? toInt(delivery) : 0);
  const remove = (p: Sellable) => {
    setAdded((a) => a.filter((id) => id !== p.id));
    setQty((q) => ({ ...q, ...Object.fromEntries(optionsOf(p).map((o) => [o.key, 0])) }));
    if (added.length === 1) setPicking(true);
  };
  const bill = (
    <dl>
      <Row label="Socks">{rs(items)}</Row>
      {off > 0 && <Row label="Discount">{rs(-Math.min(off, items))}</Row>}
      <Row label="Delivery charge">{payer === "customer" ? rs(toInt(delivery)) : "Free"}</Row>
      <Row label={`Bill total, ${pay === "cod" ? "cash on delivery" : "prepaid"}`} strong>{rs(total)}</Row>
    </dl>
  );

  return (
    <ActionForm action={createOrder} disabled={!count || tooMuch} submitClass="btn-sun min-h-14 w-full text-lg lg:ml-auto lg:flex lg:max-w-md" className="space-y-4" submit={count ? `Review order, ${rs(total)}` : "Choose socks first"}
      hidden={{ items: JSON.stringify(lines.map((l) => ({ product_id: l.product_id, colour_id: l.colour_id, quantity: l.quantity }))) }}
      confirm={{ title: `Confirm order${name.trim() ? ` for ${name.trim()}` : ""}`, yes: "Confirm order", body: <div className="text-ink"><ItemGroups lines={lines} />{bill}</div> }}>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
        {groups.map((p) => <ProductGroup key={p.id} p={p} qty={qty} onQty={(key, n) => setQty((q) => ({ ...q, [key]: n }))} onRemove={() => remove(p)} />)}
        {rest.length > 0 && (picking
          ? <Picker products={rest} onPick={(id) => { setAdded((a) => [...a, id]); setPicking(false); }} onClose={added.length ? () => setPicking(false) : undefined} />
          : <button type="button" className="btn-plain w-full" onClick={() => setPicking(true)}><Plus className="size-5" aria-hidden="true" />Add another product</button>)}
      </div>
      <div className="space-y-4">
      <section className="card space-y-4">
        <h2>Customer</h2>
        <Field label="Name" name="customer_name" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} required />
        <Field label="Phone" name="phone" type="tel" autoComplete="off" />
        <Field label="Delivery address" name="address" autoComplete="off" />
        {pnd && <AreaField label="Delivery area (Pick & Drop)" required={false} onPick={pickArea}
          status={rate.state === "loading" ? "Checking Pick & Drop's charge…" : rate.state === "idle" ? undefined : <span className={rate.state === "error" ? "text-bad" : "text-good"}>{rate.text}</span>} />}
      </section>
      <section className="card space-y-4">
        <h2>Discount, delivery and payment</h2>
        <Rupees label="Discount (optional)" name="discount" value={discount} onChange={(e) => setDiscount(e.target.value)}
          hint={tooMuch ? <span className="text-bad">The discount is more than the items cost ({rs(items)}).</span> : "Taken off the price of the items."} />
        <Rupees label="Delivery charge" name="delivery_charge" value={delivery} onChange={(e) => setDelivery(e.target.value)} required
          hint="Added to the bill when the customer pays delivery." />
        <Choice label="Who pays delivery?" name="delivery_payer" value={payer} onChange={setPayer} options={[["customer", "Customer", User], ["me", "Me (free)", Gift]]} />
        <Choice label="Payment" name="payment_type" value={pay} onChange={setPay} options={[["cod", "On delivery", Banknote], ["prepaid", "Prepaid", Landmark]]} />
        {pay === "prepaid" && <p className="text-sm text-soft">{rs(total)} is added to My Bank when you create the order.</p>}
        <Rupees label="Packaging cost" name="packaging_cost" defaultValue="50" required />
        <Field label="Notes (optional, not on the bill)" name="notes" />
      </section>
      <section className="card" aria-label="Bill">{bill}</section>
      </div>
      </div>
    </ActionForm>
  );
}
