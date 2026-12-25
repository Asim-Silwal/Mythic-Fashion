import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Box, Check, CircleX, ClipboardList, Heart, House, Truck, Undo2, Van, type LucideIcon } from "lucide-react";
import { ItemGroups } from "@/components/order-items";
import { orderNo, showTime } from "@/lib/format";
import { db } from "@/lib/supabase";
import type { OrderState } from "@/lib/types";

// The customer's page: the shop name, their first name, order number, what they ordered, and where it is.
// No surname, phone, address or prices, so a forwarded link shows almost nothing private.

type Props = { params: Promise<{ token: string }>; searchParams?: Promise<{ placed?: string }> };
type Tracked = {
  shop: string; customer?: string; order_no: number; state: OrderState; created_at: string;
  items: { name: string; quantity: number; product_id?: string; colour?: string }[];
  history: { state: OrderState; at: string }[];
  can_review?: boolean; reviewed?: boolean;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The customer's steps, in their words. The shop's money steps after delivery are not shown. */
const STEPS: { from: OrderState[]; label: string; phase: string; note: string; icon: LucideIcon }[] = [
  { from: ["processing"], label: "Order confirmed", phase: "your order is confirmed", note: "We have your order and will pack it soon.", icon: ClipboardList },
  { from: ["packed"], label: "Packed", phase: "your order is packed", note: "It is packed and ready for the courier.", icon: Box },
  { from: ["delivery_processed"], label: "Handed to courier", phase: "your order is with the courier", note: "The courier will pick it up soon.", icon: Van },
  { from: ["picked_up"], label: "On the way", phase: "your order is on the way", note: "Your parcel is on its way to you.", icon: Truck },
  { from: ["delivered", "completed", "settled"], label: "Delivered", phase: "your order is delivered", note: "We hope you love it.", icon: House },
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
    // Shown as the link preview in Messenger, Instagram and Viber: "Track your order, Archanna"
    title: { absolute: o ? (o.customer?.trim() ? `Track your order, ${o.customer.trim()}` : "Track your order") : "Order not found" },
    description: o ? `${o.shop} · Order ${orderNo(o.order_no)}` : undefined,
    openGraph: o ? { title: o.customer?.trim() ? `Track your order, ${o.customer.trim()}` : "Track your order", description: `${o.shop} · Order ${orderNo(o.order_no)}`, siteName: o.shop } : undefined,
    robots: { index: false, follow: false },
  };
}

export default async function TrackPage(props: Props) {
  const o = await getOrder((await props.params).token);
  if (!o) notFound();
  // Just ordered on the website: say so, and how to come back here
  const placed = (await props.searchParams)?.placed === "1";

  const stopped = o.state === "cancelled" || o.state === "returned";
  const at = STEPS.findIndex((s) => s.from.includes(o.state));
  // When each step was reached: the first time the order entered any state of that step
  const when = (i: number) => {
    if (i === 0) return o.created_at;
    return o.history.find((h) => STEPS[i].from.includes(h.state))?.at;
  };
  const delivered = at === STEPS.length - 1;
  const name = o.customer?.trim();
  const phase = stopped ? (o.state === "cancelled" ? "your order was cancelled" : "your order was returned") : STEPS[at]?.phase ?? STEPS[0].phase;
  const headline = name ? `Hi ${name}, ${phase}` : phase.charAt(0).toUpperCase() + phase.slice(1);

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <header className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mark.png" alt="" width={40} height={40} className="size-10 rounded-xl bg-black object-contain p-1" />
        <p className="font-display text-lg font-semibold">{o.shop}</p>
      </header>

      {placed && (
        <div role="status" className="mt-6 rounded-2xl bg-good-soft p-4 text-good">
          <p className="flex items-center gap-2 font-semibold"><Check className="size-5" strokeWidth={2.6} aria-hidden="true" />Order placed: {orderNo(o.order_no)}</p>
          <p className="mt-1 text-sm text-ink">We&rsquo;ll pack it soon. Pay cash when the parcel arrives. Bookmark this page to check on your parcel any time.</p>
          <a href="/" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Continue shopping</a>
        </div>
      )}

      <section className="mt-8">
        <p className="text-sm text-soft">Order {orderNo(o.order_no)}</p>
        <h1 className="mt-1 font-display text-[2rem] font-semibold leading-[1.1] tracking-[-0.022em]">
          {headline}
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
        <div className="card mt-3 py-1 md:py-1"><ItemGroups prices={false} lines={o.items.map((i) => ({ product_id: i.product_id ?? null, product_name: i.name, colour_name: i.colour ?? "", quantity: i.quantity, price_per_piece: 0 }))} /></div>
      </section>

      {o.can_review && (
        <Link href={`/review/${(await props.params).token}`} className="card mt-8 flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-sun-soft text-sun-ink"><Heart className="size-6" aria-hidden="true" /></span>
          <span><strong className="block font-display text-lg">How are your socks?</strong><span className="block text-sm text-soft">मोजा कस्तो लाग्यो? Tell us in 30 seconds.</span></span>
        </Link>
      )}
      {o.reviewed && <p className="mt-8 text-center text-sm text-soft">Thank you for your review.</p>}

      {!stopped && (
        <section className="mt-8 rounded-3xl bg-brand-soft px-5 py-6 text-center text-brand-ink" aria-labelledby="thanks">
          <Heart className="mx-auto size-6" aria-hidden="true" />
          <h2 id="thanks" className="mt-2 font-display text-lg font-semibold">Thank you{name ? `, ${name}` : ""}!</h2>
          <p className="mx-auto mt-1.5 max-w-xs text-pretty">
            Thank you for choosing {o.shop}. Every order means a lot to a small shop like ours. We hope you love it, and we&rsquo;d be so happy to hear what you think.
          </p>
        </section>
      )}
    </main>
  );
}
