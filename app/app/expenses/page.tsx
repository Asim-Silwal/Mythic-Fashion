import { voidExpense } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ExpenseForm } from "@/components/expense-form";
import { ArrowDownToLine, Boxes, Megaphone, PackageOpen, ReceiptText, Truck, Wallet } from "lucide-react";
import Link from "next/link";
import { SectionHead } from "@/components/section-tabs";
import { Empty } from "@/components/ui";
import { rs, showDay, today } from "@/lib/format";
import { db, load } from "@/lib/supabase";
import { CATEGORY_LABEL, NOT_IN_PROFIT, type Category } from "@/lib/types";

export const metadata = { title: "Expenses" };

type Expense = { id: string; spent_on: string; category: Category; amount: number; note: string };

const ICON = { ads: Megaphone, packaging: PackageOpen, delivery: Truck, withdrawal_fee: ArrowDownToLine, stock_purchase: Boxes, other: Wallet };

export default async function Expenses() {
  const list = await load<Expense[]>((await db()).from("expenses").select("*").is("voided_at", null)
    .order("spent_on", { ascending: false }).order("created_at", { ascending: false }).limit(100));
  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Finances" current="/app/expenses" />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <section className="card"><ExpenseForm today={today()} /><p className="mt-4 text-sm text-soft">Paying for ads? <Link href="/app/ads" className="link">Use Advertising</Link>, which converts dollars for you.</p></section>
      <div className="space-y-3">
      <h2 className="pt-2 lg:pt-0">Latest expenses</h2>
      {list.length === 0 ? <Empty icon={ReceiptText}>No expenses yet. Stock you buy, extra packaging and other costs go here.</Empty> : (
        <ul className="card divide-y divide-line py-1 md:py-1">
          {list.map((e) => { const Icon = ICON[e.category]; return (
            <li key={e.id} className="flex items-center gap-3 py-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink"><Icon className="size-5" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{CATEGORY_LABEL[e.category]}{NOT_IN_PROFIT.includes(e.category) && <span className="text-sm font-normal text-soft"> (bank only)</span>}</p>
                <p className="text-sm text-soft">{showDay(e.spent_on)}{e.note && `, ${e.note}`}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="money font-semibold">{rs(e.amount)}</span>
                <ActionForm action={voidExpense} hidden={{ expense: e.id }} submit="Remove" submitClass="min-h-11 px-2 text-sm font-semibold text-bad" className=""
                  confirm={{ title: "Remove this expense?", body: `${rs(e.amount)} goes back to My Bank.`, yes: "Remove" }} />
              </div>
            </li>
          ); })}
        </ul>
      )}
      </div>
      </div>
    </div>
  );
}
