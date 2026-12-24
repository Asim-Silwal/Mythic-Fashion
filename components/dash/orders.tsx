"use client";

import { ChevronDown, CircleAlert, Download, Phone, Plus } from "lucide-react";
import Link from "next/link";
import { Fragment, useState } from "react";
import { advanceOrder } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { STATE_ICON, StateTag } from "@/components/ui";
import { dayOf, orderNo, rs, showDay } from "@/lib/format";
import type { OpenOrder } from "@/lib/overview";
import { nextState, STATE_LABEL, type OrderState, type StateCount } from "@/lib/types";
import { Find, Pager, SectionHead, Th, useTable } from "./table";

const STEPS = [["processing", "Pack these"], ["packed", "Book the delivery"], ["delivery_processed", "Waiting for pickup"], ["picked_up", "On the way"]] as const;
const DONE: OrderState[] = ["settled", "cancelled", "returned"];
const ago = (n: number) => (n === 0 ? "Today" : `${n} ${n === 1 ? "day" : "days"}`);
const pays = (o: OpenOrder) => (o.payment_type === "prepaid" ? "Paid in advance" : "Cash on delivery");

/** Orders on their way through the shop. Choosing a step shows its orders in the table. */
export function OrdersPanel({ counts, waiting, today, exportHref }: { counts: StateCount[]; waiting: OpenOrder[]; today: string; exportHref: string }) {
  const late = waiting.filter((o) => o.todo).length, fresh = waiting.filter((o) => dayOf(o.created_at) === today).length;
  const [step, setStep] = useState<OrderState | "late" | "all">(late ? "late" : "all"), [open, setOpen] = useState<string>();
  const t = useTable(waiting.filter((o) => step === "all" || (step === "late" ? o.todo : o.state === step)), {
    text: (o) => `${o.customer_name} ${o.phone} ${orderNo(o.order_no)} ${o.address} ${(o.items ?? []).map((i) => i.name).join(" ")}`,
    by: { order: (o) => o.order_no, name: (o) => o.customer_name, wait: (o) => o.days, amount: (o) => o.bill_total }, first: ["wait", -1], size: 8,
  });
  // "completed" is an old step that now belongs to Delivered
  const of = (s: OrderState) => counts.filter((c) => c.state === s || (s === "delivered" && c.state === "completed")).reduce((a, c) => ({ n: a.n + c.count, total: a.total + c.total }), { n: 0, total: 0 });
  const pick = (s: typeof step) => { setStep(s === step ? "all" : s); t.go(0); setOpen(undefined); };
  const box = "press flex h-full w-full flex-col gap-1 rounded-2xl p-4 text-left ";
  const Money = STATE_ICON.delivered, cash = of("delivered");
  return (
    <>
      <SectionHead title="Orders" about={waiting.length ? `${waiting.length} on the way to customers${fresh ? `, ${fresh} placed today` : ""}` : "No order is waiting right now"}>
        <a href={exportHref} download className="btn-plain min-h-11 px-4 text-sm"><Download className="size-4" aria-hidden="true" />Export orders</a>
        <Link href="/app/orders/new" className="btn-plain min-h-11 px-4 text-sm"><Plus className="size-4" aria-hidden="true" />New order</Link>
      </SectionHead>
      <ol className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-5" aria-label="Steps">
        {STEPS.map(([s, hint]) => {
          const Icon = STATE_ICON[s], { n, total } = of(s), behind = waiting.filter((o) => o.state === s && o.todo).length;
          return (
            <li key={s}><button type="button" aria-pressed={step === s} onClick={() => pick(s)} className={`${box} border ${step === s ? "border-brand-ink bg-brand-soft" : "border-line bg-card hover:border-[var(--viz-base)]"}`}>
              <span className="flex w-full items-center justify-between"><span className="figure text-3xl">{n}</span><Icon className="size-5 text-soft" aria-hidden="true" /></span>
              <span className="mt-1 font-semibold">{STATE_LABEL[s]}</span><span className="text-sm text-soft">{hint}</span>
              <span className={`mt-auto pt-1 text-sm font-semibold ${behind ? "text-sun-ink" : "text-soft"}`}>{behind ? `${behind} waiting too long` : n ? rs(total) : "None"}</span>
            </button></li>
          );
        })}
        <li className="col-span-2 lg:col-span-1"><Link href="/app/withdrawals" className={`${box} border border-dashed border-[var(--viz-base)] hover:bg-card`}>
          <span className="flex w-full items-center justify-between"><span className="figure text-3xl">{cash.n}</span><Money className="size-5 text-soft" aria-hidden="true" /></span>
          <span className="mt-1 font-semibold">{STATE_LABEL.delivered}</span><span className="text-sm text-soft">Payment not settled yet</span><span className="mt-auto pt-1 text-sm font-semibold text-brand-ink">Withdraw the cash</span>
        </Link></li>
      </ol>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="seg" role="group" aria-label="Which orders">
          <button type="button" aria-pressed={step === "late"} onClick={() => { setStep("late"); t.go(0); }}>Needs you ({late})</button>
          <button type="button" aria-pressed={step === "all"} onClick={() => { setStep("all"); t.go(0); }}>All open ({waiting.length})</button>
        </div>
        <Find value={t.q} onChange={t.find} label="Search open orders" />
      </div>
      {t.view.length > 0 ? (
        <table className="dash-table mt-3 w-full">
          <thead><tr>
            <Th t={t} k="name">Customer</Th><Th t={t} k="order" className="hidden lg:table-cell">Order</Th><th scope="col" className="hidden text-left lg:table-cell">Step</th>
            <Th t={t} k="wait" className="hidden lg:table-cell">In this step</Th><Th t={t} k="amount" right>Amount</Th><th scope="col" className="w-12"><span className="sr-only">Details</span></th>
          </tr></thead>
          <tbody>
            {t.view.map((o) => {
              const next = nextState(o.state), shown = open === o.id;
              return (
                <Fragment key={o.id}>
                  <tr className={shown ? "bg-card" : ""}>
                    <td><Link href={`/app/orders/${o.id}`} className="font-semibold hover:underline">{o.customer_name}</Link>
                      <span className="block text-sm text-soft"><span className="lg:hidden">{orderNo(o.order_no)} · </span>{o.pieces} {o.pieces === 1 ? "pair" : "pairs"} · {pays(o)}</span>
                      <span className="mt-1.5 block lg:hidden"><StateTag state={o.state} /></span>
                      {o.todo && <span className="mt-1 block text-sm font-semibold text-sun-ink lg:hidden">{o.todo}, {ago(o.days)}</span>}</td>
                    <td className="hidden lg:table-cell"><span className="money">{orderNo(o.order_no)}</span><span className="block text-sm text-soft">{showDay(dayOf(o.created_at))}</span></td>
                    <td className="hidden lg:table-cell"><StateTag state={o.state} /></td>
                    <td className="hidden lg:table-cell">{ago(o.days)}{o.todo && <span className="flex items-center gap-1 text-sm font-semibold text-sun-ink"><CircleAlert className="size-4 shrink-0" aria-hidden="true" />{o.todo}</span>}</td>
                    <td className="money text-right font-semibold">{rs(o.bill_total)}</td>
                    <td className="text-right"><button type="button" onClick={() => setOpen(shown ? undefined : o.id)} aria-expanded={shown} aria-label={`Details of ${orderNo(o.order_no)}`} className="press inline-grid size-11 place-items-center rounded-xl text-soft hover:bg-sunken hover:text-ink"><ChevronDown className={`size-5 transition-transform ${shown ? "rotate-180" : ""}`} aria-hidden="true" /></button></td>
                  </tr>
                  {shown && (
                    <tr className="bg-card"><td colSpan={6}>
                      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4 pb-2">
                        <div className="min-w-0"><ul>{(o.items ?? []).map((i, n) => <li key={n}><span className="money mr-2 text-soft">{i.quantity} ×</span>{i.name}</li>)}</ul>
                          {(o.address || o.phone) && <p className="mt-1 text-sm text-soft">{[o.address, o.phone].filter(Boolean).join(" · ")}</p>}</div>
                        <div className="flex flex-wrap items-start gap-2">
                          {o.phone && <a href={`tel:${o.phone}`} className="btn-plain"><Phone className="size-5" aria-hidden="true" />Call</a>}
                          <Link href={`/app/orders/${o.id}`} className="btn-plain">Open order</Link>
                          {next && <ActionForm action={advanceOrder} hidden={{ order: o.id, from: o.state }} className="max-w-64 space-y-2" submit={`Next: ${STATE_LABEL[next]}`} submitClass="btn-main w-full" />}
                        </div>
                      </div>
                    </td></tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="mt-3 border-y border-line py-10 text-center text-soft">
          {t.q ? <>No open order matches. <Link className="link" href={`/app/orders?q=${encodeURIComponent(t.q)}`}>Search every order</Link></> : step === "late" ? "No order is waiting too long. Good work." : "No orders here. New ones appear by themselves."}
        </p>
      )}
      <Pager t={t} noun="orders" />
      <p className="mt-4 flex flex-wrap items-center gap-x-5 text-sm text-soft">Finished:
        {DONE.map((s) => <Link key={s} href={`/app/orders?state=${s}`} className="link inline-flex min-h-11 items-center">{of(s).n} {STATE_LABEL[s].toLowerCase()}</Link>)}
        <Link href="/app/orders" className="link inline-flex min-h-11 items-center">All orders</Link>
      </p>
    </>
  );
}
