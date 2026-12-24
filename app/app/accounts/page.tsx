import { setBalance } from "@/app/actions";
import Link from "next/link";
import { ArrowDownLeft, ArrowDownToLine, ArrowUpRight, ChevronDown, Landmark } from "lucide-react";
import { BalanceChart } from "@/components/charts/balance";
import { ActionForm } from "@/components/action-form";
import { SectionHead, Tabs } from "@/components/section-tabs";
import { Empty, Field, Rupees } from "@/components/ui";
import { addDays, orderNo, rs, showDay, today, usd } from "@/lib/format";
import { db, load } from "@/lib/supabase";
import { CATEGORY_LABEL, type Account, type Category } from "@/lib/types";

export const metadata = { title: "Accounts" };

type Entry = {
  id: number; account: Account; kind: string; amount: number; entry_date: string; note: string; order_id: string | null;
  order_no: number | null; customer_name: string | null; expense_category: Category | null; expense_note: string | null;
  usd_cents: number | null; exchange_rate: number | string | null; platform: string | null;
};
const ACCOUNT: Record<Account, string> = { my_bank: "My Bank", pd_available: "Pick & Drop available", pd_pending: "Pick & Drop pending" };
const KIND: Record<string, string> = {
  opening_balance: "Starting balance", prepaid_received: "Prepaid order received", cod_pending: "COD order", cod_released: "COD order delivered",
  delivery_charge: "Delivery charge", return_delivery: "Return delivery charge", withdrawal: "Withdrawal", withdrawal_fee: "Withdrawal fee",
  expense: "Expense", refund: "Refund", adjustment: "Balance correction", reversal: "Reversal",
};

export default async function Accounts({ searchParams }: { searchParams: Promise<{ account?: string; show?: string }> }) {
  const sp = await searchParams;
  const account = (Object.keys(ACCOUNT) as Account[]).find((a) => a === sp.account);
  const show = Math.min(1000, Number(sp.show) || 50);
  const d = await db();
  let query = d.from("transactions").select("*").order("id", { ascending: false }).limit(show + 1);
  if (account) query = query.eq("account", account);
  const [balances, found, points] = await Promise.all([
    load<{ account: Account; balance: number }[]>(d.from("account_balances").select("*")), load<Entry[]>(query),
    load<{ day: string; bank: number; pd: number }[]>(d.rpc("balance_history", { p_from: addDays(today(), -89), p_to: today() })),
  ]);
  const bal = Object.fromEntries(balances.map((b) => [b.account, b.balance])) as Record<Account, number>;
  const link = (a?: Account, n?: number) => `/app/accounts?${new URLSearchParams({ ...(a && { account: a }), ...(n && { show: String(n) }) })}`;

  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Finances" current="/app/accounts" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:items-start">
        <section className="overflow-hidden rounded-2xl bg-hero text-on-hero">
          <div className="p-5 md:p-6"><h2 className="text-base font-medium text-hero-soft">My Bank</h2><p className="figure mt-2 text-4xl">{rs(bal.my_bank)}</p></div>
          <div className="border-t border-hero-line p-5 md:p-6">
            <h2 className="text-base font-medium text-hero-soft">Pick &amp; Drop</h2>
            <dl className="mt-3 space-y-2.5">
              <div className="flex items-baseline justify-between gap-4"><dt>{bal.pd_available < 0 ? "You owe them" : "Ready to withdraw"}</dt><dd className="money text-xl font-bold">{rs(Math.abs(bal.pd_available))}</dd></div>
              <div className="flex items-baseline justify-between gap-4"><dt>Pending<span className="block text-sm text-hero-soft">Before delivery charges</span></dt><dd className="money text-xl font-bold">{rs(bal.pd_pending)}</dd></div>
            </dl>
            <Link href="/app/withdrawals" className="btn-sun mt-5 w-full"><ArrowDownToLine className="size-5" aria-hidden="true" />Withdraw cash</Link>
          </div>
        </section>
        <BalanceChart points={points} />
      </div>

      <details className="card group">
        <summary className="flex min-h-11 items-center justify-between gap-3"><h2>Correct a balance</h2><ChevronDown className="size-5 text-soft transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
        <p className="mt-1 text-sm text-soft">Type the real balance to set your starting amount or fix a difference. The change is added to your transactions.</p>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          {([["my_bank", "My Bank"], ["pd_available", "Pick & Drop (available)"]] as const).map(([a, name]) => (
            <ActionForm key={a} action={setBalance} submit={`Update ${a === "my_bank" ? "My Bank" : "Pick & Drop"}`} hidden={{ account: a }} done="Balance updated."
              confirm={{ title: `Update ${name}?`, body: "The difference is recorded as a transaction.", yes: "Update" }}>
              <p className="flex justify-between gap-3 border-b border-line pb-2"><span className="font-semibold">{name}</span><span className="money">{rs(bal[a])}</span></p>
              <Rupees label="Real balance" name="balance" required /><Field label="Note (optional)" name="note" />
            </ActionForm>
          ))}
        </div>
      </details>

      <h2 className="pt-2">Transactions</h2>
      <Tabs label="Filter by account" tabs={([undefined, "my_bank", "pd_available", "pd_pending"] as const).map((a) => ({ label: a ? ACCOUNT[a] : "All", href: link(a), on: a === account }))} />
      {found.length === 0 ? <Empty icon={Landmark}>No transactions yet. They appear here as you create orders and expenses.</Empty> : (
        <ul className="card divide-y divide-line py-1 md:py-1">
          {found.slice(0, show).map((t) => (
            <li key={t.id} className="flex items-start gap-3 py-3">
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${t.amount > 0 ? "bg-good-soft text-good" : "bg-sunken text-soft"}`}>{t.amount > 0 ? <ArrowDownLeft className="size-5" aria-hidden="true" /> : <ArrowUpRight className="size-5" aria-hidden="true" />}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{KIND[t.kind]}{t.expense_category && `: ${CATEGORY_LABEL[t.expense_category]}`}</p>
                <p className="text-sm text-soft">{showDay(t.entry_date)}, {ACCOUNT[t.account]}</p>
                {t.order_id && <Link className="inline-flex min-h-8 items-center link text-sm" href={`/app/orders/${t.order_id}`}>{orderNo(t.order_no!)} {t.customer_name}</Link>}
                {t.usd_cents && <p className="text-sm text-soft">{usd(t.usd_cents)} on {t.platform} at {Number(t.exchange_rate).toFixed(2)}</p>}
                {(t.note || t.expense_note) && <p className="text-sm text-soft">{t.note || t.expense_note}</p>}
              </div>
              <p className={`money font-semibold ${t.amount > 0 ? "text-good" : ""}`}>{t.amount > 0 && "+"}{rs(t.amount)}</p>
            </li>
          ))}
        </ul>
      )}
      {found.length > show && <Link href={link(account, show + 50)} scroll={false} className="btn-plain w-full">Show more</Link>}
    </div>
  );
}
