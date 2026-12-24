import Link from "next/link";
import { voidWithdrawal } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ArrowDownToLine } from "lucide-react";
import { SectionHead } from "@/components/section-tabs";
import { Empty } from "@/components/ui";
import { WithdrawForm } from "@/components/withdraw-form";
import { addDays, dayOf, orderNo, rs, showDay, today } from "@/lib/format";
import { db, load } from "@/lib/supabase";
import type { Account, Order } from "@/lib/types";

export const metadata = { title: "Withdrawals" };

type Withdrawal = {
  id: string; withdrawn_on: string; amount: number; fee: number; net_received: number; note: string; voided_at: string | null;
  orders: { order_id: string; order_no: number; covered: number; fee: number }[];
};

export default async function Withdrawals() {
  const d = await db();
  const [balance, orders, past] = await Promise.all([
    load<{ account: Account; balance: number }>(d.from("account_balances").select("*").eq("account", "pd_available").single()),
    load<Order[]>(d.from("order_summary").select("*").eq("state", "delivered").eq("payment_type", "cod").order("delivered_at")),
    load<Withdrawal[]>(d.from("withdrawal_list").select("*").order("created_at", { ascending: false }).limit(50)),
  ]);
  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Finances" current="/app/withdrawals" />
      <section className="rounded-2xl bg-hero p-5 text-on-hero md:p-6">
        <h2 className="text-base font-medium text-hero-soft">{balance.balance < 0 ? "You owe Pick & Drop" : "Ready to withdraw from Pick & Drop"}</h2>
        <p className="figure mt-2 text-4xl">{rs(Math.abs(balance.balance))}</p>
        {balance.balance < 0 && <p className="mt-3 text-hero-soft">They take this from your next COD cash.</p>}
      </section>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      {balance.balance > 0 || orders.length > 0 ? (
        <section className="card">
          <WithdrawForm available={balance.balance} today={today()} orders={orders.map((o) => ({
            id: o.id, order_no: o.order_no, customer_name: o.customer_name, remaining: o.remaining, from: showDay(addDays(dayOf(o.delivered_at!), 3)),
          }))} />
        </section>
      ) : <Empty icon={ArrowDownToLine}>Nothing to withdraw yet. COD money appears here when an order is delivered.</Empty>}

      <div className="space-y-3">
      {past.length > 0 && <h2 className="pt-2 lg:pt-0">Past withdrawals</h2>}
      <ul className="space-y-3">
        {past.map((w) => (
          <li key={w.id} className="card">
            <div className={w.voided_at ? "text-soft line-through" : ""}>
              <div className="flex justify-between gap-4"><p className="text-lg font-bold">{rs(w.net_received)} received</p><p className="whitespace-nowrap text-sm text-soft">{showDay(w.withdrawn_on)}</p></div>
              <p className="text-sm text-soft">Withdrew {rs(w.amount)}, fee {rs(w.fee)}</p>
            </div>
            {w.note && <p className="text-sm text-soft">{w.note}</p>}
            {w.orders.length > 0 && <p className="text-sm">{w.orders.map((o) => <Link key={o.order_id} href={`/app/orders/${o.order_id}`} className="mr-4 inline-flex min-h-11 items-center link">{orderNo(o.order_no)}</Link>)}</p>}
            {w.voided_at ? <p className="text-sm text-soft">Undone</p> : (
              <ActionForm action={voidWithdrawal} hidden={{ withdrawal: w.id }} submit="Undo" submitClass="btn-plain min-h-11 text-sm" className="mt-2 space-y-2"
                confirm={{ title: "Undo this withdrawal?", body: "The money goes back to Pick & Drop and its orders go back to Delivered.", yes: "Undo" }} />
            )}
          </li>
        ))}
      </ul>
      </div>
      </div>
    </div>
  );
}
