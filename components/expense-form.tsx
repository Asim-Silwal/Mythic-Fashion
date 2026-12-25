"use client";

import { useState } from "react";
import { createExpense } from "@/app/actions";
import { CATEGORY_LABEL, type Category } from "@/lib/types";
import { ActionForm } from "./action-form";
import { Field, Rupees } from "./ui";

const HINT: Partial<Record<Category, string>> = {
  packaging: "Counts as a cost on the day you buy it. Orders carry no packaging cost of their own.",
  stock_purchase: "Reduces My Bank only. Stock to pay grows once you withdraw an order’s money from Pick & Drop.",
  delivery: "Only for extra delivery costs. Delivery on orders is recorded for you.",
  withdrawal_fee: "Only for extra fees. Fees on withdrawals are recorded for you.",
};

export function ExpenseForm({ today }: { today: string }) {
  const [cat, setCat] = useState<Category>("stock_purchase");
  return (
    <ActionForm action={createExpense} submit="Add expense" done="Expense added.">
      <fieldset>
        <legend className="label">Category</legend>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(CATEGORY_LABEL) as Category[]).filter((c) => c !== "ads").map((c) => (
            <label key={c} className="pick last:col-span-2">
              <input type="radio" className="sr-only" name="category" value={c} checked={cat === c} onChange={() => setCat(c)} />{CATEGORY_LABEL[c]}
            </label>
          ))}
        </div>
      </fieldset>
      {HINT[cat] && <p className="text-sm text-soft">{HINT[cat]}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Rupees label="Amount" name="amount" required />
        <Field label="Date" name="date" type="date" defaultValue={today} max={today} required />
      </div>
      <Field label="Note (optional)" name="note" />
    </ActionForm>
  );
}
