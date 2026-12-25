import { Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ItemsBrief } from "@/components/order-items";
import { Delta, PayTag, StateTag } from "@/components/ui";
import { dayOf, orderNo, rs, showDay } from "@/lib/format";
import { LOW_STOCK, type Overview } from "@/lib/overview";
import { Thumb } from "./table";

/** A plain titled block: a heading, one link to the full page, and the content */
export function Block({ id, title, link, children, className = "" }: { id: string; title: string; link?: [string, string]; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={`min-w-0 rounded-2xl border border-line bg-card p-4 md:p-6 ${className}`}>
      <div className="flex min-h-11 items-center justify-between gap-3"><h2 id={id}>{title}</h2>{link && <Link href={link[1]} className="link inline-flex min-h-11 items-center text-sm">{link[0]}</Link>}</div>
      {children}
    </section>
  );
}

/** The four numbers that matter, side by side: sales leads */
export function Metrics({ o }: { o: Overview }) {
  // Boost (ad) spend for each order placed in these dates
  const boost = (ads: number, orders: number) => (orders ? Math.round(ads / orders) : 0);
  const perOrder = boost(o.now.ads, o.received), perOrderBefore = boost(o.prev.ads, o.receivedBefore);
  const list = [
    ["Total sales", rs(o.now.revenue), o.now.revenue, o.prev.revenue, true, ""],
    ["Net profit", rs(o.now.net_profit), o.now.net_profit, o.prev.net_profit, true, ""],
    ["Total orders", o.received.toLocaleString("en-IN"), o.received, o.receivedBefore, true, ""],
    // Never compared: it is a running balance, not a total for these dates
    [o.stockOwed < 0 ? "Stock paid ahead" : "Stock to pay", rs(Math.abs(o.stockOwed)), 0, 0, false, "/app/expenses"],
  ] as const;
  return (
    <section aria-label="Business overview" className="overview rounded-2xl p-5 text-on-hero md:p-7">
      <div className="grid grid-cols-2 gap-x-5 gap-y-7 xl:grid-cols-[1.4fr_1fr_1fr_1fr]">
        {list.map(([name, text, now, prev, upIsGood, href], i) => (
          <div key={name} className={`min-w-0 ${i ? "xl:border-l xl:border-white/12 xl:pl-6" : ""}`}>
            <h2 className="metric-name">{href ? <Link href={href} className="-my-3 inline-flex min-h-11 items-center underline decoration-white/30 underline-offset-4 hover:text-on-hero">{name}</Link> : name}</h2>
            <p className={`figure mt-3 text-[1.625rem] md:text-[2.125rem] ${i ? "" : "text-sun"}`}>{text}</p>
            {/* Only a real change shows; "nothing to compare" is left out */}
            {prev !== 0 && now !== prev && <p className="mt-3 text-sm text-hero-soft"><Delta now={now} prev={prev} upIsGood={upIsGood} onHero /></p>}
          </div>
        ))}
      </div>
      {/* Small print: what was spent in these dates, and where the cash is now */}
      <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-white/12 pt-4 text-sm md:grid-cols-4">
        {([
          ["Expenses", rs(o.now.delivery_cost + o.now.packaging + o.now.fees + o.now.ads + o.now.other), "/app/expenses", null],
          ["Boost per order", o.received ? rs(perOrder) : "—", "/app/ads", perOrderBefore && o.received ? `${rs(perOrderBefore)} before` : null],
          ["Pick & Drop", rs(o.ready), "/app/withdrawals", o.collecting > 0 ? `+${rs(o.collecting)} on the way` : null],
          ["Bank", rs(o.bank), "/app/accounts?account=my_bank", null],
        ] as const).map(([name, amount, href, note]) => (
          <div key={name} className="min-w-0">
            <dt className="text-hero-soft"><Link href={href} className="-my-3 inline-flex min-h-11 items-center hover:text-on-hero">{name}</Link></dt>
            <dd className="money font-semibold text-on-hero">{amount}</dd>
            {note && <dd className="truncate text-xs text-hero-soft">{note}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}

export function RecentOrders({ o }: { o: Overview }) {
  const empty = <p className="py-8 text-center text-soft">No orders yet. <Link href="/app/orders/new" className="link">Add the first one</Link></p>;
  return (
    <Block id="recent" title="Recent orders" link={["All orders", "/app/orders"]}>
      {!o.recent.length ? empty : (
        <>
          <table className="dash-table mt-2 hidden w-full lg:table">
            <thead><tr><th scope="col" className="py-2 text-left">Order</th><th scope="col" className="text-left">Items</th><th scope="col" className="text-left">Status</th><th scope="col" className="text-right">Total</th></tr></thead>
            <tbody>
              {o.recent.map((x) => (
                <tr key={x.id} className="align-top">
                  <td className="w-44"><Link href={`/app/orders/${x.id}`} className="font-semibold hover:underline">{x.customer_name}</Link><span className="block text-sm text-soft">{orderNo(x.order_no)}<br />{showDay(dayOf(x.created_at))}</span></td>
                  <td><ItemsBrief lines={x.lines} /></td>
                  <td><StateTag state={x.state} /></td>
                  <td className="text-right"><span className="money block font-semibold">{rs(x.bill_total)}</span><PayTag o={x} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-line lg:hidden">
            {o.recent.map((x) => (
              <li key={x.id}><Link href={`/app/orders/${x.id}`} className="press -mx-2 block rounded-xl px-2 py-3.5">
                <span className="flex items-start justify-between gap-3"><span className="min-w-0"><span className="block truncate font-semibold">{x.customer_name}</span><span className="block text-sm text-soft">{orderNo(x.order_no)}, {showDay(dayOf(x.created_at))}</span></span><span className="money font-semibold">{rs(x.bill_total)}</span></span>
                <span className="mb-2.5 mt-2 block"><ItemsBrief lines={x.lines} /></span><span className="flex flex-wrap items-center justify-between gap-2"><StateTag state={x.state} /><PayTag o={x} /></span>
              </Link></li>
            ))}
          </ul>
        </>
      )}
    </Block>
  );
}

/** Only the products that need more stock */
export function LowStock({ goods }: { goods: Overview["goods"] }) {
  const list = [...goods.filter((g) => g.status === "out"), ...goods.filter((g) => g.status === "low")];
  return (
    <Block id="stock" title="Low stock" link={["All products", "/app/products"]}>
      {list.length ? (
        <ul className="divide-y divide-line">
          {list.slice(0, 5).map((g) => {
            const gone = g.colours.filter((c) => !c.stock), few = g.colours.filter((c) => c.stock > 0 && c.stock <= LOW_STOCK);
            return (
              <li key={g.id}><Link href={`/app/products/${g.id}`} className="press -mx-2 flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-sunken">
                <Thumb photo={g.photo} className="size-12" />
                <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{g.name}</span>
                  {g.status === "out" ? <span className="block text-sm font-semibold text-bad">Every colour is out of stock</span>
                    : <span className="block text-sm text-soft">{[...few.map((c) => `${c.name}: ${c.stock} left`), ...gone.map((c) => `${c.name}: out`)].join(", ")}</span>}</span>
              </Link></li>
            );
          })}
        </ul>
      ) : <p className="flex items-center gap-2 py-3 text-soft"><Check className="size-5 text-good" aria-hidden="true" />{goods.length ? "Every product is well stocked." : "No products yet."}</p>}
      {list.length > 5 && <p className="border-t border-line pt-3 text-sm"><Link href="/app/products?show=low" className="link">{list.length - 5} more need stock</Link></p>}
    </Block>
  );
}
