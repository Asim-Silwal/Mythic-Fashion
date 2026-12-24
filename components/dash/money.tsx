import { ArrowDown, ArrowDownToLine, ReceiptText } from "lucide-react";
import Link from "next/link";
import { rs } from "@/lib/format";
import type { Overview } from "@/lib/overview";
import type { Totals } from "@/lib/types";
import { SectionHead } from "./table";

/** What was earned in these dates, and where the cash is today. They are two different things, so they never share a total. */
export function MoneyPanel({ t, open, m, dates }: { t: Totals; open: number; m: Overview["money"]; dates: string }) {
  const running: [string, number][] = [["Delivery you paid", t.delivery_cost], ["Packaging", t.packaging], ["Withdrawal fees", t.fees], ["Other expenses", t.other]];
  const costs = [
    { name: "Product costs", v: t.product_cost, note: "What the delivered socks cost you", c: "var(--money-1)" }, { name: "Advertising", v: t.ads, note: "Ad money loaded in these dates", c: "var(--money-2)" },
    { name: "Running costs", v: running.reduce((n, [, v]) => n + v, 0), note: "", c: "var(--money-3)" },
  ];
  const spent = costs.reduce((n, c) => n + c.v, 0), whole = Math.max(t.revenue, spent, 1), share = (v: number) => (t.revenue > 0 ? `${Math.round((v / t.revenue) * 100)}%` : "");
  const line = "grid grid-cols-[1fr_auto] gap-x-4 border-b border-line py-3.5 sm:grid-cols-[1fr_3.5rem_7rem]";
  const Line = ({ name, note, v, dot, minus }: { name: string; note: string; v: number; dot?: string; minus?: boolean }) => (
    <div className={line}>
      <dt className="flex gap-3">{dot && <span className="mt-1.5 size-3 shrink-0 rounded-sm" style={{ background: dot }} aria-hidden="true" />}<span><span className="font-semibold">{name}</span><span className="block text-sm text-soft">{note}</span></span></dt>
      <dd className="hidden text-right tabular-nums text-soft sm:block">{minus && share(v)}</dd><dd className="money text-right text-lg font-semibold">{minus && v > 0 ? `−${rs(v)}` : rs(v)}</dd>
    </div>
  );
  const places = [
    { v: m.collecting, name: "Still to collect", note: "Customers pay this in cash when their parcels arrive", href: "/app/orders?state=picked_up", go: "See parcels on the way" },
    { v: m.ready, name: m.ready < 0 ? "You owe Pick & Drop" : "Waiting to be paid out", note: m.ready < 0 ? "Delivery charges were more than the cash collected" : "Collected by Pick & Drop. Withdraw it to your bank", href: "/app/withdrawals", go: "Withdraw cash" },
    { v: m.bank, name: "In your bank", note: "Yours to use today", href: "/app/accounts", go: "See every transaction" },
  ];
  return (
    <>
      <SectionHead title="Money" about="What you earned, and where the cash is now">
        <Link href="/app/expenses" className="btn-plain min-h-11 px-4 text-sm"><ReceiptText className="size-4" aria-hidden="true" />Record an expense</Link>
        <Link href="/app/withdrawals" className="btn-plain min-h-11 px-4 text-sm"><ArrowDownToLine className="size-4" aria-hidden="true" />Withdraw cash</Link>
      </SectionHead>
      <div className="mt-5 grid gap-x-12 gap-y-10 xl:grid-cols-[1.45fr_1fr]">
        <div>
          <h3 className="font-semibold">What you earned <span className="font-normal text-soft">{dates}</span></h3>
          {t.revenue > 0 && <div className="mt-3 flex h-9 gap-0.5 overflow-hidden rounded-xl" role="img" aria-label={`Of the revenue, ${costs.map((c) => `${share(c.v)} went to ${c.name.toLowerCase()}`).join(", ")}, and ${share(t.net_profit)} is profit`}>
            {costs.map((c) => c.v > 0 && <span key={c.name} style={{ width: `${(c.v / whole) * 100}%`, background: c.c }} />)}{t.net_profit > 0 && <span className="flex-1" style={{ background: "var(--viz-profit)" }} />}
          </div>}
          <dl className="mt-2">
            <Line name="Revenue" note={`From ${t.delivered} delivered ${t.delivered === 1 ? "order" : "orders"}, after refunds`} v={t.revenue} />
            {costs.slice(0, 2).map((c) => <Line key={c.name} {...c} dot={c.c} minus />)}
            <Line {...costs[2]} dot={costs[2].c} minus note={running.filter(([, v]) => v).map(([k, v]) => `${k} ${rs(v).replace(" ", "\u00a0")}`).join(", ") || "Delivery, packaging, fees and other expenses"} />
            <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 py-4 sm:grid-cols-[1fr_3.5rem_auto]">
              <dt className="flex gap-3"><span className="mt-2 size-3 shrink-0 rounded-sm" style={{ background: t.net_profit < 0 ? "var(--viz-loss)" : "var(--viz-profit)" }} aria-hidden="true" /><span><span className="text-lg font-bold">{t.net_profit < 0 ? "Net loss" : "Net profit"}</span><span className="block text-sm text-soft">What is left after every cost</span></span></dt>
              <dd className="hidden text-right tabular-nums text-soft sm:block">{share(t.net_profit)}</dd><dd data-profit className={`figure text-3xl ${t.net_profit < 0 ? "text-bad" : "text-good"}`}>{rs(t.net_profit)}</dd>
            </div>
          </dl>
          <p className="text-sm text-soft">Refunded in these dates: <b className="money text-ink">{rs(m.refunded)}</b>, already taken out of revenue. Stock and packaging you bought: <b className="money text-ink">{rs(m.bought)}</b>. That left your bank, but it is a cost only when an order uses it.</p>
        </div>
        <div>
          <h3 className="font-semibold">Where the cash is <span className="font-normal text-soft">right now</span></h3>
          <ol className="mt-3">
            {places.map((p, i) => (
              <li key={p.name}>
                {i > 0 && <ArrowDown className="mx-auto my-1.5 size-5 text-soft" aria-hidden="true" />}
                <div className={`rounded-2xl p-4 ${i === 2 ? "bg-hero text-on-hero" : "border border-line bg-card"}`}>
                  <p className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="font-semibold">{p.name}</span><span className={`figure text-2xl ${p.v < 0 ? "text-bad" : ""}`}>{rs(Math.abs(p.v))}</span></p>
                  <p className={`mt-1 text-sm ${i === 2 ? "text-hero-soft" : "text-soft"}`}>{p.note}</p>
                  <Link href={p.href} className={`-mb-2 inline-flex min-h-11 items-center text-sm font-semibold underline decoration-1 underline-offset-4 ${i === 2 ? "" : "text-brand-ink"}`}>{p.go}</Link>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-soft">{open ? <>If all {open} open orders are delivered, they bring about <b data-expected className="money text-ink">{rs(m.expected)}</b> more profit, before ads and fees.</> : "No open orders, so no more profit is expected yet."}</p>
        </div>
      </div>
    </>
  );
}
