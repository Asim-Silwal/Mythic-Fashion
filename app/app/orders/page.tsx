import Link from "next/link";
import { advanceOrder, closeOrder, deleteOrder } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Download, Package, Search, X } from "lucide-react";
import { MiniProgress } from "@/components/progress";
import { ItemsBrief } from "@/components/order-items";
import { SwipeRow } from "@/components/swipe-row";
import { Tabs } from "@/components/section-tabs";
import { Empty, Head, PayTag, StateTag } from "@/components/ui";
import { dayOf, orderNo, rs, showDay } from "@/lib/format";
import { WITH_LINES } from "@/lib/group-items";
import { OPEN } from "@/lib/overview";
import { db, load } from "@/lib/supabase";
import { nextState, STATE_LABEL, STATES, type Order, type OrderState, type StateCount } from "@/lib/types";

export const metadata = { title: "Orders" };

const FILTERS: [string, readonly OrderState[]][] = [
  ["All", []], ["Open", OPEN], ["Processing", ["processing"]], ["Packed", ["packed"]], ["Delivery Processed", ["delivery_processed"]], ["Picked Up", ["picked_up"]],
  ["Delivered", ["delivered", "completed"]], ["Settled", ["settled"]], ["Cancelled", ["cancelled"]], ["Returned", ["returned"]],
];
/** The next step, said as the thing to do */
const STEP: Partial<Record<OrderState, string>> = { packed: "Mark packed", delivery_processed: "Mark processed", picked_up: "Mark picked up", delivered: "Mark delivered" };
const PAY = [["", "Any payment"], ["cod", "Cash on Delivery"], ["prepaid", "Prepaid"]] as const;

export default async function Orders({ searchParams }: { searchParams: Promise<{ state?: string; q?: string; show?: string; day?: string; to?: string; pay?: string }> }) {
  const sp = await searchParams;
  // One step, or a few together, from the tabs below or the Dashboard
  const states = STATES.filter((s) => sp.state?.split(",").includes(s)), state = states.join(",");
  const q = (sp.q ?? "").trim(), pay = PAY.find(([k]) => k === sp.pay)?.[0] ?? "";
  const show = Math.min(1000, Number(sp.show) || 50);

  const isDay = (x?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(x ?? "") && !Number.isNaN(Date.parse(x!)) ? x : undefined);
  const day = isDay(sp.day), to = day && (isDay(sp.to) ?? day);
  const d = await db();
  let query = d.from("order_summary").select(WITH_LINES).order("order_no", { ascending: false }).limit(show + 1);
  if (states.length) query = query.in("state", states);
  if (pay) query = query.eq("payment_type", pay);
  if (day) query = query.gte("profit_date", day).lte("profit_date", to!);
  // Keep only characters that are safe inside a filter
  const safe = q.replace(/[^\p{L}\p{M}\p{N} +-]/gu, " ").trim();
  if (safe) {
    const no = /^(?:me-?)?0*(\d{1,8})$/i.exec(safe)?.[1];
    query = query.or([`customer_name.ilike.*${safe}*`, `phone.ilike.*${safe}*`, ...(no ? [`order_no.eq.${no}`] : [])].join(","));
  }
  const [found, counts] = await Promise.all([load<Order[]>(query), load<StateCount[]>(d.from("state_counts").select("*"))]);
  const orders = found.slice(0, show);
  // Which of these came from the website (the summary view predates that field)
  const web = new Set((await load<{ id: string }[]>(d.from("orders").select("id").eq("source", "website").in("id", orders.map((o) => o.id)))).map((r) => r.id));
  const link = (o: { state?: string; show?: number; pay?: string }) => {
    const p = new URLSearchParams();
    if (o.state) p.set("state", o.state);
    if (q) p.set("q", q);
    if (o.pay ?? pay) p.set("pay", o.pay ?? pay);
    if (day) { p.set("day", day); p.set("to", to!); }
    if (o.show) p.set("show", String(o.show));
    return `/app/orders?${p}`;
  };

  return (
    <div className="space-y-4 md:space-y-6">
      <Head title="Orders"><a href="/api/orders?period=month" download aria-label="Export this month's orders" className="btn-plain"><Download className="size-5" aria-hidden="true" />Export month</a></Head>
      <Tabs label="Filter by status" tabs={FILTERS.map(([label, only]) => ({
        label, href: link({ state: only.join(",") }), on: only.join(",") === state, n: counts.reduce((n, c) => n + (!only.length || only.includes(c.state) ? c.count : 0), 0),
      }))} />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <form className="relative flex-1" role="search">
          {state && <input type="hidden" name="state" value={state} />}{pay && <input type="hidden" name="pay" value={pay} />}
          <Search className="pointer-events-none absolute inset-y-0 left-3.5 my-auto size-5 text-soft" aria-hidden="true" />
          <input className="field pl-11 pr-20" type="search" name="q" defaultValue={q} placeholder="Name, phone or order no." aria-label="Search orders" />
          <button className="absolute inset-y-1 right-1 rounded-md px-3 text-sm font-semibold text-brand-ink hover:bg-sunken">Search</button>
        </form>
        <nav aria-label="Filter by payment" className="seg">
          {PAY.map(([k, label]) => <Link key={k} href={link({ state, pay: k })} scroll={false} aria-current={k === pay ? "page" : undefined} className="whitespace-nowrap">{label}</Link>)}
        </nav>
      </div>
      {day && <p className="flex items-center gap-3 rounded-xl bg-sun-soft py-1 pl-4 pr-1 text-sun-ink">Delivered or returned {day === to ? `on ${showDay(day)}` : `${showDay(day)} to ${showDay(to!)}`}<Link href="/app/orders" aria-label="Clear the date" className="ml-auto grid size-11 place-items-center"><X className="size-5" aria-hidden="true" /></Link></p>}
      {orders.length === 0 && (
        <Empty icon={Package}>{state || q || day || pay ? "No orders match." : "No orders yet. Tap New order to add your first one."}</Empty>
      )}
      {orders.length > 0 && <p className="text-sm text-soft md:hidden">Swipe a card left to move it on, cancel or delete it, or right to call or see the bill.</p>}
      {orders.length > 0 && (
        <div className="panel hidden xl:block">
          <table className="list-table">
            <thead><tr>{["Order", "Customer", "Items", "Payment", "Status"].map((h) => <th key={h} scope="col">{h}</th>)}<th scope="col" className="text-right">Total</th><th scope="col"><span className="sr-only">Next step</span></th></tr></thead>
            <tbody>
              {orders.map((o) => {
                const next = nextState(o.state), cod = o.payment_type === "cod";
                return (
                  <tr key={o.id} className="align-top">
                    <td className="whitespace-nowrap"><Link href={`/app/orders/${o.id}`} className="font-semibold hover:underline">{orderNo(o.order_no)}</Link><span className="block text-sm text-soft">{showDay(dayOf(o.created_at))}</span></td>
                    <td className="max-w-44"><span className="block truncate font-semibold">{o.customer_name}</span><span className="block text-sm text-soft">{o.phone}{web.has(o.id) && <span className="block font-semibold text-brand-ink">From the website</span>}</span></td>
                    <td><ItemsBrief lines={o.lines} /></td>
                    <td><PayTag o={o} /><span className="block whitespace-nowrap text-sm text-soft">{cod ? "Cash on Delivery" : "Prepaid"}</span></td>
                    <td><StateTag state={o.state} /></td>
                    <td className="money text-right font-semibold">{rs(o.bill_total)}</td>
                    <td className="w-px">{next
                      ? <ActionForm action={advanceOrder} hidden={{ order: o.id, from: o.state }} className="space-y-2" submit={<><span className="sr-only">Move {orderNo(o.order_no)} to </span>{STEP[next]}</>} submitClass="btn-plain min-h-10 w-full whitespace-nowrap px-3.5 text-sm" />
                      : cod && o.state === "delivered" ? <Link href="/app/withdrawals" className="btn min-h-10 w-full whitespace-nowrap bg-sun-soft px-3.5 text-sm text-sun-ink hover:opacity-85">Withdraw</Link> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ul className="grid gap-3 lg:grid-cols-2 xl:hidden">
        {orders.map((o) => {
          const next = nextState(o.state), cod = o.payment_type === "cod";
          const canCancel = ["processing", "packed", "delivery_processed"].includes(o.state);
          const canDelete = (o.state === "cancelled" || o.state === "returned") && o.covered === 0;
          return (
            <SwipeRow key={o.id} phone={o.phone} billHref={`/bill/${o.id}`} next={next ? STATE_LABEL[next] : undefined} cancel={canCancel} remove={canDelete}>
              <Link href={`/app/orders/${o.id}`} className="press block flex-1 rounded-2xl p-4">
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0"><span className="block truncate text-lg font-bold leading-tight">{o.customer_name}</span><span className="mt-0.5 block text-sm text-soft">{orderNo(o.order_no)}, {showDay(dayOf(o.created_at))}{web.has(o.id) && <span className="font-semibold text-brand-ink"> · Website</span>}</span></span>
                  <span className="text-right"><span className="money block text-lg font-bold leading-tight">{rs(o.bill_total)}</span><span className="mt-0.5 block text-sm text-soft">{cod ? "Cash on Delivery" : "Prepaid"}</span></span>
                </span>
                <span className="my-3 block"><ItemsBrief lines={o.lines} /></span>
                <span className="mb-3 flex flex-wrap items-center justify-between gap-2"><StateTag state={o.state} /><PayTag o={o} /></span>
                <MiniProgress state={o.state} cod={cod} />
              </Link>
              {next ? (
                <div data-next-step><ActionForm action={advanceOrder} hidden={{ order: o.id, from: o.state }} className="space-y-2 px-3 pb-3"
                  submit={`Next: ${STATE_LABEL[next]}`} submitClass="btn w-full bg-brand-soft text-brand-ink hover:opacity-85" /></div>
              ) : cod && o.state === "delivered" && <div className="px-3 pb-3"><Link href="/app/withdrawals" className="btn w-full bg-sun-soft text-sun-ink hover:opacity-85">Withdraw {rs(o.remaining)}</Link></div>}
              {canCancel && (
                <div data-cancel className="swipe-cancel-form">
                  <ActionForm action={closeOrder} hidden={{ order: o.id, to: "cancelled", ...(cod ? {} : { refund: String(o.bill_total) }) }} className="px-3 has-[[role=alert]]:pb-3" submit="Cancel order"
                    confirm={{
                      title: `Cancel ${orderNo(o.order_no)} for ${o.customer_name}?`,
                      body: `${cod ? `${rs(o.bill_total)} is removed from Pick & Drop.` : `The full ${rs(o.bill_total)} is refunded from My Bank. For a smaller refund, cancel from the order page.`} If the parcel was sent to Pick & Drop, it is cancelled there too. The order stays under Cancelled.`,
                      yes: "Cancel order",
                    }} />
                </div>
              )}
              {canDelete && (
                <div data-delete className="swipe-cancel-form">
                  <ActionForm action={deleteOrder} hidden={{ order: o.id }} className="px-3 has-[[role=alert]]:pb-3" submit="Delete order"
                    confirm={{ title: `Delete ${orderNo(o.order_no)} for good?`, body: `${orderNo(o.order_no)} for ${o.customer_name} is removed for good, with its items, history and every money entry it made. Balances and the Dashboard will read as if it never happened. This cannot be undone.`, yes: "Delete" }} />
                </div>
              )}
            </SwipeRow>
          );
        })}
      </ul>
      {found.length > show && <Link href={link({ state, show: show + 50 })} className="btn-plain w-full">Show more</Link>}
    </div>
  );
}
