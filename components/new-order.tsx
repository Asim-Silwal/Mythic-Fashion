"use client";

import { Banknote, Gift, Landmark, Minus, Plus, User, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { useEarlyInput } from "@/lib/early-input";
import { createOrder } from "@/app/actions";
import { rs } from "@/lib/format";
import type { Product } from "@/lib/types";
import { ActionForm } from "./action-form";
import { AreaField } from "./area-field";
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

export function NewOrder({ products, pnd }: { products: Product[]; pnd: boolean }) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [delivery, setDelivery] = useState("");
  const [discount, setDiscount] = useState("");
  const [payer, setPayer] = useState<"customer" | "me">("customer");
  const [pay, setPay] = useState<"cod" | "prepaid">("cod");
  useEarlyInput({ delivery_charge: setDelivery, discount: setDiscount });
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

  const chosen = products.filter((p) => qty[p.id]);
  const items = chosen.reduce((sum, p) => sum + p.price_per_piece * qty[p.id], 0);
  const off = toInt(discount);
  const tooMuch = off > items;
  const total = items - Math.min(off, items) + (payer === "customer" ? toInt(delivery) : 0);
  const change = (id: string, by: number) => setQty((q) => ({ ...q, [id]: Math.max(0, (q[id] ?? 0) + by) }));

  return (
    <ActionForm action={createOrder} disabled={!chosen.length || tooMuch} submitClass="btn-sun min-h-14 w-full text-lg" className="space-y-4" submit={chosen.length ? `Create order, ${rs(total)}` : "Choose a product"}
      hidden={{ items: JSON.stringify(chosen.map((p) => ({ product_id: p.id, quantity: qty[p.id] }))) }}>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
      <section className="card">
        <h2>Products</h2>
        <ul className="divide-y divide-line">
          {products.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-3">
              <div><p className="font-semibold">{p.name}</p><p className="text-sm text-soft">{rs(p.price_per_piece)} per piece</p></div>
              <div className="flex shrink-0 items-center">
                <button type="button" className="btn-plain size-12 px-0" aria-label={`Remove one ${p.name}`} disabled={!qty[p.id]} onClick={() => change(p.id, -1)}><Minus className="size-5" aria-hidden="true" /></button>
                <output className="w-11 text-center text-xl font-bold tabular-nums" aria-label={`${p.name} pieces`}>{qty[p.id] ?? 0}</output>
                <button type="button" className="btn size-12 bg-brand-soft px-0 text-brand-ink" aria-label={`Add one ${p.name}`} onClick={() => change(p.id, 1)}><Plus className="size-5" aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="card space-y-4">
        <h2>Customer</h2>
        <Field label="Name" name="customer_name" autoComplete="off" required />
        <Field label="Phone" name="phone" type="tel" autoComplete="off" />
        <Field label="Delivery address" name="address" autoComplete="off" />
        {pnd && <AreaField label="Delivery area (Pick & Drop)" required={false} onPick={pickArea}
          status={rate.state === "loading" ? "Checking Pick & Drop's charge…" : rate.state === "idle" ? undefined : <span className={rate.state === "error" ? "text-bad" : "text-good"}>{rate.text}</span>} />}
      </section>
      </div>
      <div className="space-y-4">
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
      <dl className="card">
        <Row label="Items">{rs(items)}</Row>
        {off > 0 && <Row label="Discount">{rs(-Math.min(off, items))}</Row>}
        <Row label="Delivery charge">{payer === "customer" ? rs(toInt(delivery)) : "Free"}</Row>
        <Row label="Bill total" strong>{rs(total)}</Row>
      </dl>
      </div>
      </div>
    </ActionForm>
  );
}
