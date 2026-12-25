import { voidExpense } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ExpenseForm } from "@/components/expense-form";
import { ArrowDownToLine, Boxes, Megaphone, PackageOpen, ReceiptText, Truck, Wallet } from "lucide-react";
import Link from "next/link";
import { SectionHead } from "@/components/section-tabs";
import { Empty } from "@/components/ui";
import { orderNo, rs, showDay, today } from "@/lib/format";
import { db, load } from "@/lib/supabase";
import { CATEGORY_LABEL, NOT_IN_PROFIT, type Category } from "@/lib/types";

export const metadata = { title: "Expenses" };

type Expense = { id: string; spent_on: string; category: Category; amount: number; note: string };
type Sold = { id: string; order_no: number; profit_date: string; delivery_cost: number };
/** One line of the statement: typed in by the owner, or worked out from an order or a withdrawal */
type Line = { key: string; day: string; category: Category; amount: number; note: string; expense?: string; href?: string };
const SHOW = 100;

const ICON = { ads: Megaphone, packaging: PackageOpen, delivery: Truck, withdrawal_fee: ArrowDownToLine, stock_purchase: Boxes, other: Wallet };

export default async function Expenses() {
  const d = await db();
  const [typed, sold, withdrawals] = await Promise.all([
    load<Expense[]>(d.from("expenses").select("*").is("voided_at", null).order("spent_on", { ascending: false }).order("created_at", { ascending: false }).limit(SHOW)),
    // Delivered or returned orders where you paid the delivery (free delivery, or a parcel that came back)
    load<Sold[]>(d.from("order_summary").select("id, order_no, profit_date, delivery_cost").gt("delivery_cost", 0).or("sold.eq.true,state.eq.returned").order("profit_date", { ascending: false }).order("order_no", { ascending: false }).limit(SHOW)),
    load<{ id: string; withdrawn_on: string; fee: number }[]>(d.from("withdrawals").select("id, withdrawn_on, fee").is("voided_at", null).gt("fee", 0).order("withdrawn_on", { ascending: false }).limit(SHOW)),
  ]);
  const list: Line[] = [
    ...typed.map((e) => ({ key: e.id, day: e.spent_on, category: e.category, amount: e.amount, note: e.note, expense: e.id })),
    ...sold.map((o) => ({ key: `d${o.id}`, day: o.profit_date, category: "delivery" as const, amount: o.delivery_cost, note: `${orderNo(o.order_no)}, Pick & Drop`, href: `/app/orders/${o.id}` })),
    ...withdrawals.map((w) => ({ key: `w${w.id}`, day: w.withdrawn_on, category: "withdrawal_fee" as const, amount: w.fee, note: "Withdrawal", href: "/app/withdrawals" })),
  ].sort((a, b) => b.day.localeCompare(a.day)).slice(0, SHOW);
  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Finances" current="/app/expenses" />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <section className="card"><ExpenseForm today={today()} /><p className="mt-4 text-sm text-soft">Paying for ads? <Link href="/app/ads" className="link">Use Advertising</Link>, which converts dollars for you.</p></section>
      <div className="space-y-3">
      <div className="pt-2 lg:pt-0"><h2>Latest expenses</h2><p className="text-sm text-soft">Delivery you pay and withdrawal fees are added for you.</p></div>
      {list.length === 0 ? <Empty icon={ReceiptText}>No expenses yet. Stock you buy, extra packaging and other costs go here.</Empty> : (
        <ul className="card divide-y divide-line py-1 md:py-1">
          {list.map((e) => { const Icon = ICON[e.category]; return (
            <li key={e.key} className="flex items-center gap-3 py-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink"><Icon className="size-5" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{CATEGORY_LABEL[e.category]}
                  {e.expense && NOT_IN_PROFIT.includes(e.category) && <span className="text-sm font-normal text-soft"> (bank only)</span>}</p>
                <p className="text-sm text-soft">{showDay(e.day)}{e.note && ", "}{e.href ? <Link href={e.href} className="hover:underline">{e.note}</Link> : e.note}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="money font-semibold">{rs(e.amount)}</span>
                {e.expense ? <ActionForm action={voidExpense} hidden={{ expense: e.expense }} submit="Remove" submitClass="min-h-11 px-2 text-sm font-semibold text-bad" className=""
                  confirm={{ title: "Remove this expense?", body: `${rs(e.amount)} goes back to My Bank.`, yes: "Remove" }} />
                  : <span className="min-w-16 px-2 text-right text-sm text-soft">Auto</span>}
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
