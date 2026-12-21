import { ArrowDownRight, ArrowDownToLine, ArrowUpRight, Megaphone, Plus, ReceiptText } from "lucide-react";
import Link from "next/link";
import { Pipeline } from "@/components/charts/pipeline";
import { ProductBars, type Sold } from "@/components/charts/products";
import { Trend, type Day } from "@/components/charts/trend";
import { Waterfall } from "@/components/charts/waterfall";
import { PeriodPicker } from "@/components/period-picker";
import { Delta, Head } from "@/components/ui";
import { periodRange, rs, showDay, today, usd } from "@/lib/format";
import { db, load } from "@/lib/supabase";
import type { Account, StateCount, Totals } from "@/lib/types";

export const metadata = { title: "Dashboard" };

type Data = { now: Totals; prev: Totals; daily: Day[]; usd_cents: number; products: Sold[] };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const r = periodRange(await searchParams);
  const d = await db();
  const [x, balances, counts] = await Promise.all([
    load<Data>(d.rpc("dashboard", { p_from: r.from, p_to: r.to, p_prev_from: r.prevFrom, p_prev_to: r.prevTo, p_chart_from: r.chartFrom })),
    load<{ account: Account; balance: number }[]>(d.from("account_balances").select("*")),
    load<StateCount[]>(d.from("state_counts").select("*")),
  ]);
  const { now, prev } = x;
  const bal = (a: Account) => balances.find((b) => b.account === a)!.balance;
  const per = (n: number) => (now.delivered ? Math.round(n / now.delivered) : null);
  const finished = now.delivered + now.returned, each = per(now.net_profit), adEach = per(now.ads);
  const gap = now.net_profit - prev.net_profit;
  const tiles = [
    { label: "Sales", value: rs(now.revenue), foot: <Delta now={now.revenue} prev={prev.revenue} /> },
    { label: "Orders delivered", value: String(now.delivered), foot: <Delta now={now.delivered} prev={prev.delivered} /> },
    { label: "Ad cost per order", value: adEach === null ? "No orders" : rs(adEach), foot: <span className="text-sm text-soft">{rs(now.ads)} spent{x.usd_cents > 0 && ` (${usd(x.usd_cents)})`}</span> },
    { label: "Return rate", value: finished ? `${Math.round((now.returned / finished) * 100)}%` : "No orders", foot: <span className="text-sm text-soft">{now.returned} returned of {finished}</span> },
  ];
  const quick = [
    { href: "/orders/new", label: "New order", icon: Plus }, { href: "/ads", label: "Load ads", icon: Megaphone },
    { href: "/expenses", label: "Expense", icon: ReceiptText }, { href: "/withdrawals", label: "Withdraw", icon: ArrowDownToLine },
  ];
  const money: [string, number][] = [
    ["My Bank", bal("my_bank")],
    [bal("pd_available") < 0 ? "You owe Pick & Drop" : "Ready at Pick & Drop", Math.abs(bal("pd_available"))],
    ["Cash still on its way", bal("pd_pending")],
  ];

  return (
    <div className="space-y-4">
      <Head title="Dashboard"><p className="text-sm text-soft">{r.from === r.to ? showDay(r.from) : `${showDay(r.from)} to ${showDay(r.to)}`}</p></Head>
      <PeriodPicker base="/dashboard" period={r.period} from={r.from} to={r.to} today={today()} />

      <section className="overflow-hidden rounded-3xl bg-hero text-on-hero lg:grid lg:grid-cols-[1.35fr_1fr]">
        <div className="p-5 md:p-7">
          <h2 className="text-base font-medium text-hero-soft">{now.net_profit < 0 ? "Net loss" : "Net profit"}</h2>
          <p className="figure mt-2 text-[clamp(2.75rem,13vw,4.5rem)]">{rs(now.net_profit)}</p>
          <p className="mt-3 text-lg font-semibold">{each === null ? "No orders delivered in this period" : `${rs(Math.abs(each))} ${each < 0 ? "lost" : "earned"} per order`}</p>
          {gap !== 0 && (prev.revenue !== 0 || prev.net_profit !== 0) && <p className="mt-1.5 flex items-start gap-1.5 text-hero-soft">{gap > 0 ? <ArrowUpRight className="mt-0.5 size-5 shrink-0 text-sun" aria-hidden="true" /> : <ArrowDownRight className="mt-0.5 size-5 shrink-0 text-sun" aria-hidden="true" />}<span>{rs(Math.abs(gap))} {gap > 0 ? "more" : "less"} than {r.versus}</span></p>}
        </div>
        <div className="border-t border-hero-line p-5 md:p-7 lg:border-l lg:border-t-0">
          <h2 className="text-base font-medium text-hero-soft">Your money now</h2>
          <dl className="mt-3 space-y-3">
            {money.map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-4"><dt className="text-hero-soft">{k}</dt><dd className="money text-lg font-bold">{rs(v)}</dd></div>)}
          </dl>
        </div>
      </section>

      <ul className="grid grid-cols-4 gap-2 md:hidden">
        {quick.map(({ href, label, icon: Icon }) => (
          <li key={href}><Link href={href} className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-card text-[0.8125rem] font-semibold transition-transform active:scale-95"><Icon className="size-5 text-brand-ink" aria-hidden="true" />{label}</Link></li>
        ))}
      </ul>

      <dl className="card grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-line">
        {tiles.map((t) => <div key={t.label} className="lg:px-5 lg:first:pl-1"><dt className="text-sm text-soft">{t.label}</dt><dd><span className="figure my-2 block text-2xl">{t.value}</span>{t.foot}</dd></div>)}
      </dl>

      <Trend key={`${r.from}${r.to}`} daily={x.daily} />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Waterfall t={now} />
        <div className="space-y-4"><Pipeline counts={counts} /><ProductBars products={x.products} /></div>
      </div>
      <p className="text-sm text-soft">An order counts on the day it is delivered. A return counts on the day it comes back.</p>
    </div>
  );
}
