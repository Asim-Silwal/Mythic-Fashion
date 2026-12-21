import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Box, Check, CircleX, ClipboardList, House, Truck, Undo2, Van, type LucideIcon } from "lucide-react";
import { orderNo, showTime } from "@/lib/format";
import { db } from "@/lib/supabase";
import type { OrderState } from "@/lib/types";

// The customer's page: only the shop name, order number, what they ordered, and where it is.
// No name, phone, address or prices, so a forwarded link shows nothing private.

type Props = { params: Promise<{ token: string }> };
type Tracked = {
  shop: string; order_no: number; state: OrderState; created_at: string;
  items: { name: string; quantity: number }[];
  history: { state: OrderState; at: string }[];
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The customer's steps, in their words. The shop's money steps after delivery are not shown. */
const STEPS: { from: OrderState[]; label: string; note: string; icon: LucideIcon }[] = [
  { from: ["processing"], label: "Order confirmed", note: "We have your order.", icon: ClipboardList },
  { from: ["packed"], label: "Packed", note: "Your order is packed and ready.", icon: Box },
  { from: ["delivery_processed"], label: "Handed to courier", note: "The courier will pick it up soon.", icon: Van },
  { from: ["picked_up"], label: "On the way", note: "Your parcel is on its way to you.", icon: Truck },
  { from: ["delivered", "completed", "settled"], label: "Delivered", note: "Enjoy your order.", icon: House },
];

const getOrder = cache(async (token: string) => {
  if (!UUID.test(token)) return null;
  const { data, error } = await (await db()).rpc("track_order", { p_token: token });
  if (error) throw new Error("Could not load this order. Please try again.");
  return (data as Tracked | null) ?? null;
});

export async function generateMetadata(props: Props): Promise<Metadata> {
  const o = await getOrder((await props.params).token);
  return {
    title: { absolute: o ? `Order ${orderNo(o.order_no)} · ${o.shop}` : "Order not found" },
    robots: { index: false, follow: false },
  };
}

export default async function TrackPage(props: Props) {
  const o = await getOrder((await props.params).token);
  if (!o) notFound();

  const stopped = o.state === "cancelled" || o.state === "returned";
  const at = STEPS.findIndex((s) => s.from.includes(o.state));
  // When each step was reached: the first time the order entered any state of that step
  const when = (i: number) => {
    if (i === 0) return o.created_at;
    return o.history.find((h) => STEPS[i].from.includes(h.state))?.at;
  };
  const delivered = at === STEPS.length - 1;

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mark.png" alt="" width={40} height={40} className="size-10 rounded-xl bg-black object-contain p-1" />
        <p className="font-display text-lg font-semibold">{o.shop}</p>
      </header>

      <section className="mt-8">
        <p className="text-sm text-soft">Order {orderNo(o.order_no)}</p>
        <h1 className="mt-1 font-display text-[2rem] font-semibold leading-[1.1] tracking-[-0.022em]">
          {stopped ? (o.state === "cancelled" ? "Order cancelled" : "Order returned") : STEPS[at]?.label ?? "Order confirmed"}
        </h1>
        <p className="mt-2 text-soft">
          {stopped
            ? o.state === "cancelled" ? "This order was cancelled. Contact the shop if you have questions." : "This parcel went back to the shop."
            : STEPS[at]?.note}
        </p>
      </section>

      {stopped ? (
        <div className="card mt-6 flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-bad-soft text-bad">
            {o.state === "cancelled" ? <CircleX className="size-5" aria-hidden="true" /> : <Undo2 className="size-5" aria-hidden="true" />}
          </span>
          <p className="font-semibold">{o.state === "cancelled" ? "Cancelled" : "Returned"}</p>
        </div>
      ) : (
        <ol className="card mt-6" aria-label="Order progress">
          {STEPS.map((s, i) => {
            const done = i < at || (delivered && i === at), now = i === at && !done, time = i <= at ? when(i) : undefined;
            const Icon = s.icon;
            return (
              <li key={s.label} aria-current={now ? "step" : undefined} className="relative flex gap-3 pb-5 last:pb-0">
                {i < STEPS.length - 1 && <span aria-hidden="true" className={`absolute left-[1.1875rem] top-10 bottom-0 w-0.5 ${i < at ? "bg-[var(--viz-profit)]" : "bg-line"}`} />}
                <span className={`grid size-10 shrink-0 place-items-center rounded-full ${done ? "bg-good-soft text-good" : now ? "bg-sun text-on-sun" : "bg-sunken text-soft"}`}>
                  {done ? <Check className="size-5" strokeWidth={2.6} aria-hidden="true" /> : <Icon className="size-5" aria-hidden="true" />}
                </span>
                <span className="min-w-0 pt-1">
                  <span className={`block leading-tight ${now || done ? "font-semibold" : "text-soft"}`}>{s.label}</span>
                  {time && <span className="block text-sm text-soft">{showTime(time)}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <section className="mt-8">
        <h2 className="font-display text-lg font-semibold">Your order</h2>
        <ul className="card mt-3 divide-y divide-line py-1">
          {o.items.map((it, i) => (
            <li key={i} className="flex items-baseline justify-between gap-4 py-3">
              <span>{it.name}</span>
              <span className="shrink-0 tabular-nums text-soft">× {it.quantity}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
