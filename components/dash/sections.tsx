import { ArrowDownToLine, Check, ReceiptText } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ItemsBrief } from "@/components/order-items";
import { Delta, STATE_ICON, StateTag } from "@/components/ui";
import { dayOf, orderNo, rs, showDay, showTime } from "@/lib/format";
import { LOW_STOCK, type Overview } from "@/lib/overview";
import type { OrderState } from "@/lib/types";
import { Thumb } from "./table";

/** A plain titled block: a heading, one link to the full page, and the content */
export function Block({ id, title, link, children, className = "" }: { id: string; title: string; link?: [string, string]; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={`min-w-0 rounded-3xl border border-line bg-card p-5 md:p-6 ${className}`}>
      <div className="flex min-h-11 items-center justify-between gap-3"><h2 id={id}>{title}</h2>{link && <Link href={link[1]} className="link inline-flex min-h-11 items-center text-sm">{link[0]}</Link>}</div>
      {children}
    </section>
  );
}

/** The four numbers that matter: sales first and largest, the other three beside it */
export function Metrics({ o, versus }: { o: Overview; versus: string }) {
  const rest = [
    ["Net profit", rs(o.now.net_profit), o.now.net_profit, o.prev.net_profit, true, ""],
    ["Total orders", o.received.toLocaleString("en-IN"), o.received, o.receivedBefore, true, ""],
    ["Pending orders", o.waiting.length.toLocaleString("en-IN"), o.waiting.length, o.openBefore, false, "since these dates began"],
  ] as const;
  return (
    <section aria-label="Business overview" className="overview grid gap-y-7 rounded-3xl p-5 text-on-hero md:p-8 xl:grid-cols-[1.15fr_2fr] xl:items-end xl:gap-x-12">
      <div>
        <h2 className="metric-name">Total sales</h2>
        <p className="figure mt-3 text-[2.75rem] md:text-[3.75rem]">{rs(o.now.revenue)}</p>
        <p className="mt-3 text-sm text-hero-soft"><Delta now={o.now.revenue} prev={o.prev.revenue} onHero />{o.prev.revenue !== 0 && o.now.revenue !== o.prev.revenue && <> compared with {versus}</>}</p>
      </div>
      <div className="grid grid-cols-2 gap-x-5 gap-y-6 border-t border-white/15 pt-6 sm:grid-cols-3 xl:border-0 xl:pt-0">
        {rest.map(([name, text, now, prev, upIsGood, than]) => (
          <div key={name} className="min-w-0 last:col-span-2 sm:last:col-span-1 xl:border-l xl:border-white/15 xl:pl-6">
            <h2 className="metric-name">{name}</h2>
            <p className="figure mt-2.5 text-[1.75rem] md:text-[2rem]">{text}</p>
            <p className="mt-2.5 text-sm text-hero-soft"><Delta now={now} prev={prev} upIsGood={upIsGood} onHero />{than && prev !== 0 && now !== prev && <> {than}</>}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Where every order stands, left to right. The first three are right now; the last two are for the chosen dates. */
export function OrderSteps({ o, from, to }: { o: Overview; from: string; to: string }) {
  const at = (...s: OrderState[]) => o.waiting.filter((w) => s.includes(w.state)), todo = at("processing"), fresh = todo.filter((w) => w.today).length;
  const rows: [string, string, number, string, string][] = [
    ["New orders", "Today", fresh, "/app/orders?state=processing", "bg-sun"],
    ["Processing", "Still to pack", todo.length - fresh, "/app/orders?state=processing", "bg-sun"],
    ["Ready for dispatch", "Packed or booked", at("packed", "delivery_processed").length, "/app/orders?state=packed,delivery_processed", "bg-brand-ink"],
    ["Delivered", "These dates", o.now.delivered, `/app/orders?state=delivered,completed,settled&day=${from}&to=${to}`, "bg-good"],
    ["Returns to check", "These dates", o.now.returned, `/app/orders?state=returned&day=${from}&to=${to}`, "bg-bad"],
  ];
  return (
    <section aria-label="Orders by step">
      <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card xl:grid xl:grid-cols-5 xl:divide-x xl:divide-y-0">
        {rows.map(([name, note, n, href, dot]) => (
          <li key={name}><Link href={href} className="press flex min-h-15 items-center justify-between gap-3 px-5 py-3 hover:bg-sunken xl:h-full xl:flex-col-reverse xl:items-start xl:justify-end xl:px-4 xl:py-5">
            <span className="min-w-0"><span className="flex items-center gap-2 font-semibold leading-snug"><span className={`size-2 shrink-0 rounded-full ${n ? dot : "bg-line"}`} aria-hidden="true" />{name}</span><span className="block pl-4 text-sm text-soft">{note}</span></span>
            <span className={`figure text-2xl xl:text-[2rem] ${n ? "" : "text-soft"}`}>{n}</span>
          </Link></li>
        ))}
      </ul>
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
            <thead><tr><th scope="col" className="py-2 text-left">Order</th><th scope="col" className="text-left">Items</th><th scope="col" className="text-left">Status</th><th scope="col" className="text-right">Bill</th></tr></thead>
            <tbody>
              {o.recent.map((x) => (
                <tr key={x.id} className="align-top">
                  <td className="w-44"><Link href={`/app/orders/${x.id}`} className="font-semibold hover:underline">{x.customer_name}</Link><span className="block text-sm text-soft">{orderNo(x.order_no)}<br />{showDay(dayOf(x.created_at))}</span></td>
                  <td><ItemsBrief lines={x.lines} /></td>
                  <td><StateTag state={x.state} /></td>
                  <td className="money text-right font-semibold">{rs(x.bill_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-line lg:hidden">
            {o.recent.map((x) => (
              <li key={x.id}><Link href={`/app/orders/${x.id}`} className="press -mx-2 block rounded-xl px-2 py-3.5">
                <span className="flex items-start justify-between gap-3"><span className="min-w-0"><span className="block truncate font-semibold">{x.customer_name}</span><span className="block text-sm text-soft">{orderNo(x.order_no)}, {showDay(dayOf(x.created_at))}</span></span><span className="money font-semibold">{rs(x.bill_total)}</span></span>
                <span className="mb-2.5 mt-2 block"><ItemsBrief lines={x.lines} /></span><StateTag state={x.state} />
              </Link></li>
            ))}
          </ul>
        </>
      )}
    </Block>
  );
}

/** Three counts, then only the products that need you */
export function Inventory({ goods }: { goods: Overview["goods"] }) {
  const out = goods.filter((g) => g.status === "out"), low = goods.filter((g) => g.status === "low"), list = [...out, ...low];
  return (
    <Block id="stock" title="Inventory" link={["All products", "/app/products"]}>
      <dl className="mt-1 grid grid-cols-3 gap-3 border-b border-line pb-4">
        {([["Products", goods.length, ""], ["Low stock", low.length, "text-sun-ink"], ["Out of stock", out.length, "text-bad"]] as const).map(([k, n, tone]) => (
          <div key={k} className="flex flex-col-reverse justify-end"><dt className="mt-1.5 text-sm text-soft">{k}</dt><dd className={`figure text-2xl ${n ? tone : "text-soft"}`}>{n}</dd></div>
        ))}
      </dl>
      {list.length ? (
        <ul className="divide-y divide-line">
          {list.slice(0, 4).map((g) => {
            const gone = g.colours.filter((c) => !c.stock), few = g.colours.filter((c) => c.stock > 0 && c.stock <= LOW_STOCK);
            return (
              <li key={g.id}><Link href={`/app/products?product=${g.id}#p-${g.id}`} className="press -mx-2 flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-sunken">
                <Thumb photo={g.photo} className="size-11" />
                <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{g.name}</span>
                  {g.status === "out" ? <span className="block text-sm font-semibold text-bad">Every colour is out of stock</span>
                    : <span className="block text-sm text-soft">{[...few.map((c) => `${c.name}: ${c.stock} left`), ...gone.map((c) => `${c.name}: out`)].join(", ")}</span>}</span>
              </Link></li>
            );
          })}
        </ul>
      ) : <p className="flex items-center gap-2 pt-4 text-soft"><Check className="size-5 text-good" aria-hidden="true" />{goods.length ? "Every product is well stocked." : "No products yet."}</p>}
      {list.length > 4 && <p className="border-t border-line pt-3 text-sm"><Link href="/app/products" className="link">{list.length - 4} more need stock</Link></p>}
    </Block>
  );
}

export function RecentActivity({ list }: { list: Overview["activity"] }) {
  return (
    <Block id="activity" title="Recent activity">
      {list.length ? (
        <ul className="divide-y divide-line">
          {list.slice(0, 4).map((a) => {
            const Icon = a.state ? STATE_ICON[a.state] : a.href === "/app/withdrawals" ? ArrowDownToLine : ReceiptText;
            return (
              <li key={a.id}><Link href={a.href} className="press -mx-2 flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 hover:bg-sunken">
                <Icon className="size-5 shrink-0 text-soft" aria-hidden="true" />
                <span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-3"><span className="font-semibold leading-snug">{a.title}</span><span className="shrink-0 text-sm text-soft">{showTime(a.at)}</span></span><span className="block truncate text-sm text-soft">{a.detail}</span></span>
              </Link></li>
            );
          })}
        </ul>
      ) : <p className="py-6 text-soft">Nothing has happened yet.</p>}
    </Block>
  );
}
