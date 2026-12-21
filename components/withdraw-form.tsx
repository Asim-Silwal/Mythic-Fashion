"use client";

import { useState } from "react";
import { createWithdrawal } from "@/app/actions";
import { orderNo, rs } from "@/lib/format";
import { ActionForm } from "./action-form";
import { Field, Row, Rupees } from "./ui";

export type Waiting = { id: string; order_no: number; customer_name: string; remaining: number; from: string };
const toInt = (s: string) => Number(s.replace(/\D/g, "")) || 0;

export function WithdrawForm({ orders, available, today }: { orders: Waiting[]; available: number; today: string }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [typed, setTyped] = useState<string | null>(null);
  const [fee, setFee] = useState("10");

  const chosen = orders.filter((o) => picked.includes(o.id));
  const waiting = orders.reduce((s, o) => s + o.remaining, 0);
  // Return and prepaid delivery charges Pick & Drop already took from the balance
  const deducted = Math.max(0, waiting - available);
  const sum = chosen.reduce((s, o) => s + o.remaining, 0);
  const suggested = chosen.length ? Math.max(0, Math.min(available, sum - deducted)) : 0;
  const amountText = typed ?? (suggested ? String(suggested) : "");
  const amount = toInt(amountText), feeNo = toInt(fee);
  const short = chosen.length > 0 && amount + deducted < sum;
  const all = orders.length > 0 && chosen.length === orders.length;
  const pick = (ids: string[]) => { setPicked(ids); setTyped(null); };

  return (
    <ActionForm action={createWithdrawal} submit="Log withdrawal" done="Withdrawal logged." disabled={!amount || amount > available || feeNo > amount}
      onDone={() => pick([])}
      confirm={{
        title: `Log withdrawal of ${rs(amount)}?`, yes: "Confirm",
        body: <>Pick &amp; Drop goes down by {rs(amount)}. My Bank receives {rs(amount - feeNo)} after the {rs(feeNo)} fee.</>,
      }}>
      {orders.length > 0 && (
        <fieldset>
          <legend className="label">Completed COD orders</legend>
          <button type="button" className="min-h-11 text-sm font-semibold text-brand-ink" onClick={() => pick(all ? [] : orders.map((o) => o.id))}>{all ? "Clear all" : "Select all"}</button>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
            {orders.map((o) => (
              <li key={o.id}>
                <label className="flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2.5 transition-colors hover:bg-sunken has-checked:bg-brand-soft">
                  <input type="checkbox" name="orders" value={o.id} className="size-6 shrink-0 accent-[var(--viz-profit)]" checked={picked.includes(o.id)}
                    onChange={(e) => pick(e.target.checked ? [...picked, o.id] : picked.filter((x) => x !== o.id))} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{o.customer_name}</span>
                    <span className="block text-sm text-soft">{orderNo(o.order_no)}, usually from {o.from}</span></span>
                  <span className="money font-semibold">{rs(o.remaining)}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      {deducted > 0 && <p className="rounded-xl bg-sun-soft px-3.5 py-3 text-sm text-sun-ink">Pick &amp; Drop has taken {rs(deducted)} for returns, prepaid deliveries or corrections, so you can withdraw less than these orders add up to. The orders still settle.</p>}
      <Rupees label="Amount to withdraw" name="amount" value={amountText} onChange={(e) => setTyped(e.target.value)} required
        hint={orders.length ? "Select orders, or type an amount to settle the oldest orders first." : `Up to ${rs(Math.max(0, available))}.`} />
      {amount > available && <p role="alert" className="text-sm text-bad">Only {rs(available)} is available.</p>}
      {short && amount > 0 && <p className="text-sm text-sun-ink">This does not cover every selected order. Orders not fully covered stay Completed.</p>}
      <div className="grid grid-cols-2 gap-3">
        <Rupees label="Fee" name="fee" value={fee} onChange={(e) => setFee(e.target.value)} required />
        <Field label="Date" name="date" type="date" defaultValue={today} max={today} required />
      </div>
      <Field label="Note (optional)" name="note" />
      <dl><Row label="My Bank receives" strong>{rs(Math.max(0, amount - feeNo))}</Row></dl>
    </ActionForm>
  );
}
