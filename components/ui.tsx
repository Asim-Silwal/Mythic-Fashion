import { ArrowDownRight, ArrowUpRight, BadgeCheck, Banknote, Box, CircleX, ClipboardList, PackageCheck, Truck, Undo2, Van, type LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { STATE_LABEL, type Order, type OrderState } from "@/lib/types";
import { TitleBar } from "./title-bar";

export function Field({ label, hint, prefix, ...props }: { label: string; hint?: ReactNode; prefix?: string } & Omit<ComponentProps<"input">, "prefix">) {
  return (
    <label className="block min-w-0">
      <span className="label">{label}</span>
      <span className="relative block">
        {prefix && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-soft">{prefix}</span>}
        <input className={`field ${prefix === "Rs" ? "pl-10" : prefix ? "pl-8" : ""}`} {...props} />
      </span>
      {hint && <span className="mt-1.5 block text-sm text-soft">{hint}</span>}
    </label>
  );
}

export const Rupees = (props: { label: string; hint?: ReactNode } & Omit<ComponentProps<"input">, "prefix">) =>
  <Field prefix="Rs" inputMode="numeric" autoComplete="off" pattern="[0-9,]*" {...props} />;

export const STATE_ICON: Record<OrderState, LucideIcon> = {
  processing: ClipboardList, packed: Box, delivery_processed: Van, picked_up: Truck, delivered: PackageCheck,
  completed: Banknote, settled: BadgeCheck, cancelled: CircleX, returned: Undo2,
};
const TONE: Record<OrderState, string> = {
  processing: "bg-sunken text-ink", packed: "bg-brand-soft text-brand-ink", delivery_processed: "bg-brand-soft text-brand-ink",
  picked_up: "bg-brand-soft text-brand-ink", delivered: "bg-sun-soft text-sun-ink", completed: "bg-sun-soft text-sun-ink",
  settled: "bg-good-soft text-good", cancelled: "bg-sunken text-soft", returned: "bg-bad-soft text-bad",
};
export function StateTag({ state }: { state: OrderState }) {
  const Icon = STATE_ICON[state];
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full py-1 pl-2 pr-2.5 text-sm font-semibold ${TONE[state]}`}><Icon className="size-4" aria-hidden="true" />{STATE_LABEL[state]}</span>;
}

/** Where an order's payment stands. Read from its payment type, step and refund; nothing extra is stored. */
export function payment(o: Pick<Order, "payment_type" | "state" | "refund_amount" | "bill_total">): [string, string] {
  const closed = o.state === "cancelled" || o.state === "returned";
  if (o.payment_type === "prepaid") return !closed || !o.refund_amount ? ["Paid", "bg-good"] : [o.refund_amount < o.bill_total ? "Part refunded" : "Refunded", "bg-soft"];
  if (closed) return ["Not collected", "bg-soft"];
  if (o.state === "settled") return ["Paid", "bg-good"];
  return o.state === "delivered" || o.state === "completed" ? ["Collected", "bg-sun"] : ["Due on delivery", "bg-sun"];
}
export function PayTag({ o }: { o: Parameters<typeof payment>[0] }) {
  const [text, dot] = payment(o);
  return <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold"><span className={`size-2 rounded-full ${dot}`} aria-hidden="true" />{text}</span>;
}

export function Row({ label, children, strong }: { label: ReactNode; children: ReactNode; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 py-1.5 ${strong ? "mt-1.5 border-t border-line pt-3 text-lg font-bold" : ""}`}>
      <dt className={strong ? "" : "text-soft"}>{label}</dt>
      <dd className="money text-right">{children}</dd>
    </div>
  );
}

export function Empty({ icon: Icon = ClipboardList, children }: { icon?: LucideIcon; children: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 py-12 text-center text-soft">
      <span className="grid size-14 place-items-center rounded-full bg-brand-soft text-brand-ink"><Icon className="size-7" aria-hidden="true" /></span>
      <div className="max-w-xs">{children}</div>
    </div>
  );
}

/** Change against the period before. `upIsGood` is false for costs. */
export function Delta({ now, prev, upIsGood = true, onHero }: { now: number; prev: number; upIsGood?: boolean; onHero?: boolean }) {
  if (now === prev || prev === 0) return <span className={`text-sm ${onHero ? "text-hero-soft" : "text-soft"}`}>{now === prev ? "Same as before" : "Nothing to compare yet"}</span>;
  const up = now > prev, pct = Math.round((Math.abs(now - prev) / Math.abs(prev)) * 100);
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  const tone = onHero ? "text-on-hero" : up === upIsGood ? "text-good" : "text-bad";
  return <span className={`inline-flex items-center gap-0.5 align-bottom text-sm font-semibold ${tone}`}><Icon className="size-4" aria-hidden="true" /><span className="sr-only">{up ? "Up" : "Down"}</span>{pct > 999 ? "999+" : pct}%</span>;
}

export const Head = ({ title, children }: { title: string; children?: ReactNode }) =>
  <>
    <header className="page-head"><h1>{title}</h1>{children}</header>
    <TitleBar title={title} />
  </>;
