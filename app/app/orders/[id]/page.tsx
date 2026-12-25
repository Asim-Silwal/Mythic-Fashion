import Link from "next/link";
import { notFound } from "next/navigation";
import { advanceOrder, closeOrder, deleteOrder, editContact, forgetTestParcel, sendToPnd, undoStep } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { AreaField } from "@/components/area-field";
import { CalendarClock, ChevronLeft, TriangleAlert, ExternalLink, MapPin, MessageSquareHeart, Pencil, Phone, StickyNote, Truck } from "lucide-react";
import { pndBranches, pndConfig, pndDetails, pndPhone, pndStatuses, type PndDetails } from "@/lib/pnd";
import { cache, Suspense } from "react";
import { Tracker } from "@/components/progress";
import { Field, Row, Rupees, PayTag, StateTag } from "@/components/ui";
import { TitleBar } from "@/components/title-bar";
import { RefreshNow } from "@/components/refresh-now";
import { ItemGroups } from "@/components/order-items";
import { PrintBillLink } from "@/components/print-button";
import { ShareTracking } from "@/components/share-tracking";
import { AskReview } from "@/components/ask-review";
import { addDays, dayOf, orderNo, rs, showDay, showTime } from "@/lib/format";
import { itemsText, WITH_LINES } from "@/lib/group-items";
import { db, load } from "@/lib/supabase";
import { nextState, STATE_LABEL, type Order, type OrderState } from "@/lib/types";

export const metadata = { title: "Order" };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type History = { id: number; from_state: OrderState | null; to_state: OrderState; changed_at: string; undone_at: string | null };
type Parcel = { pnd_order_id: string; reference: string; tracking_url: string; branch: string; area: string; cod_amount: number; test_server: boolean; sent_at: string };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const d = await db();
  const [o, history, parcel, saved, review, shopName] = await Promise.all([
    load<Order | null>(d.from("order_summary").select(WITH_LINES).eq("id", id).maybeSingle()),
    load<History[]>(d.from("order_state_history").select("*").eq("order_id", id).order("id")),
    load<Parcel | null>(d.from("pnd_shipments").select("*").eq("order_id", id).maybeSingle()),
    load<{ pnd_branch: string; pnd_area: string; track_token: string; source: string } | null>(d.from("orders").select("pnd_branch, pnd_area, track_token, source").eq("id", id).maybeSingle()),
    load<{ rating: number } | null>(d.from("reviews").select("rating").eq("order_id", id).maybeSingle()),
    load<{ name: string }>(d.from("businesses").select("name").single()).then((b) => b.name),
  ]);
  if (!o) notFound();

  const cod = o.payment_type === "cod";
  const next = nextState(o.state);
  const at = { order: o.id, from: o.state };
  const canCancel = ["processing", "packed", "delivery_processed"].includes(o.state);
  const canUndo = o.state !== "processing" && !(cod && o.state === "settled") && !(cod && o.state === "delivered" && o.covered > 0);
  const closed = o.state === "cancelled" || o.state === "returned";
  const to = canCancel ? "cancelled" : "returned";
  const effect = (cod
    ? `${rs(o.bill_total)} is removed from Pick & Drop.${to === "returned" ? ` The ${rs(o.delivery_charge)} one-way delivery charge is recorded as your loss.` : ""}`
    : `The refund is taken from My Bank.${to === "returned" ? ` The ${rs(o.delivery_charge)} one-way delivery charge is recorded as your loss.` : ""}`)
    + (parcel && to === "cancelled" ? ` Parcel ${parcel.pnd_order_id} is cancelled in Pick & Drop too.` : "")
    + (o.lines.some((l) => l.colour) ? ` Back in stock: ${itemsText(o.lines.filter((l) => l.colour))}.` : "");

  const pnd = pndConfig();
  const canSend = !!pnd && !parcel && canCancel;
  const sameServer = !!parcel && !!pnd && parcel.test_server === pnd.test;
  // A test parcel on a real order: once the live key is in, offer to book it for real
  const withdrawn = o.covered > 0;
  const liveParcel = !!parcel && !parcel.test_server && !closed;
  const rebook = !!parcel && parcel.test_server && !!pnd && !pnd.test && canCancel;
  // Start loading the branch list now so the first area search is quick
  if (canSend) pndBranches().catch(() => {});
  const description = itemsText(o.lines);

  // A review is worth asking for once the socks have been worn a couple of days
  const askFrom = o.delivered_at && ["delivered", "completed", "settled"].includes(o.state) ? addDays(dayOf(o.delivered_at), 2) : null;
  const canAsk = !!askFrom && !review && !!saved?.track_token && askFrom <= dayOf(new Date().toISOString());

  const times = Object.fromEntries(history.filter((h) => !h.undone_at).map((h) => [h.to_state, showTime(h.changed_at)]));

  return (
    <div className="space-y-4">
      <div>
        <Link href="/app/orders" className="-ml-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-soft hover:text-ink"><ChevronLeft className="size-5" aria-hidden="true" />Orders</Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1>{o.customer_name}</h1><p className="text-soft">{orderNo(o.order_no)}, {showTime(o.created_at)}{saved?.source === "website" && <span className="font-semibold text-brand-ink"> · From the website</span>}</p></div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><PayTag o={o} /><StateTag state={o.state} /></div>
        </div>
      </div>
      <TitleBar title={o.customer_name} back={{ href: "/app/orders", label: "Orders" }} />

      {!closed && (
        <section className="card space-y-5" aria-label="Progress">
          <Tracker state={o.state} cod={cod} times={times} />
          {saved?.track_token && <ShareTracking token={saved.track_token} orderLabel={orderNo(o.order_no)} customer={o.customer_name} />}
          {canAsk && <AskReview token={saved!.track_token} customer={o.customer_name} shop={shopName} />}
          {askFrom && !canAsk && !review && <p className="flex items-center gap-2.5 text-sm text-soft"><MessageSquareHeart className="size-5 shrink-0" aria-hidden="true" />You can ask for a review from {showDay(askFrom)}</p>}
          {review && <Link href="/app/settings/reviews" className="flex min-h-11 items-center gap-2.5 text-sm font-semibold text-brand-ink"><MessageSquareHeart className="size-5 shrink-0" aria-hidden="true" />Reviewed: {review.rating} of 5 stars. See reviews</Link>}
          {cod && o.delivered_at && o.state === "delivered" && (
            <p className="flex items-center gap-2.5 rounded-xl bg-sun-soft px-3.5 py-3 text-sun-ink"><CalendarClock className="size-5 shrink-0" aria-hidden="true" />Usually withdrawable from {showDay(addDays(dayOf(o.delivered_at), 3))}</p>
          )}
          {next && <ActionForm action={advanceOrder} hidden={at} submit={`Next: ${STATE_LABEL[next]}`} submitClass="btn-sun min-h-14 w-full text-lg" className="space-y-2" />}
          {cod && o.state === "delivered" && <Link href="/app/withdrawals" className="btn-sun min-h-14 w-full text-lg">Withdraw {rs(o.remaining)}</Link>}
        </section>
      )}

      <div className="grid gap-4 md:gap-6 xl:grid-cols-[3fr_2fr] xl:items-start">
      <div className="min-w-0 space-y-4 md:space-y-6">
      <section className="card">
        <h2>Items</h2>
        <ItemGroups lines={o.lines} />
        <dl className="border-t border-line pt-2">
          <Row label="Socks">{rs(o.items_total)}</Row>
          {o.discount > 0 && <Row label="Discount">{rs(-o.discount)}</Row>}
          <Row label="Delivery charge">{o.delivery_payer === "customer" ? rs(o.delivery_charge) : "Free"}</Row>
          <Row label={`Total, ${cod ? "Cash on Delivery" : "Prepaid"}`} strong>{rs(o.bill_total)}</Row>
          <Row label="Payment"><PayTag o={o} /></Row>
          {o.refund_amount > 0 && <Row label="Refunded">{rs(o.refund_amount)}</Row>}
        </dl>
        <PrintBillLink id={o.id} name={`Label ${orderNo(o.order_no)}`} className="btn-plain mt-4 w-full" />
      </section>

      {parcel && (
        <section className="card" aria-labelledby="pnd-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="pnd-title" className="flex items-center gap-2"><Truck className="size-5 text-brand-ink" aria-hidden="true" />Pick &amp; Drop</h2>
            {parcel.test_server && <span className="rounded-full bg-sun-soft px-2.5 py-1 text-sm font-semibold text-sun-ink">Test server</span>}
          </div>
          <dl className="mt-2">
            <Row label="Parcel code"><span className="font-semibold">{parcel.pnd_order_id}</span></Row>
            {sameServer && <Suspense fallback={<Row label="Status"><span className="text-soft">Checking…</span></Row>}><LiveStatus reference={parcel.reference} order={o.id} state={o.state} live={!parcel.test_server} /></Suspense>}
            <Row label="Area">{parcel.area}, {parcel.branch}</Row>
            <Row label="Cash to collect">{rs(parcel.cod_amount)}</Row>
            <Row label="Sent">{showTime(parcel.sent_at)}</Row>
          </dl>
          {sameServer && <Suspense><LiveCharge reference={parcel.reference} charge={o.delivery_charge} /></Suspense>}
          {parcel.test_server && (
            <div className="mt-4 rounded-xl bg-bad-soft px-3.5 py-3 text-bad">
              <p className="flex items-start gap-2 font-semibold"><TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />Not a real parcel</p>
              <p className="mt-1 text-sm">
                This was booked on Pick &amp; Drop&rsquo;s test server, so no rider will come.
                {rebook ? " Book it again on your live Pick & Drop account." : pnd?.test ? " The app is still on the test server: add your live Pick & Drop API key in Vercel, then book it again here." : ""}
              </p>
              {rebook && (
                <ActionForm action={forgetTestParcel} hidden={{ order: o.id }} submit="Book on live Pick & Drop" submitClass="btn-main mt-3 w-full" className=""
                  confirm={{ title: "Book this parcel for real?", body: `The test parcel ${parcel.pnd_order_id} is removed from this order. Then fill in the delivery form and send it to your live Pick & Drop account. The order and its money stay as they are.`, yes: "Continue" }} />
              )}
            </div>
          )}
          {parcel.tracking_url && (
            <a href={parcel.tracking_url} target="_blank" rel="noopener noreferrer" className="btn-plain mt-4 w-full">
              <ExternalLink className="size-5" aria-hidden="true" />Open tracking page
            </a>
          )}
        </section>
      )}

      {canSend && (
        <section className="card" aria-labelledby="send-title">
          <h2 id="send-title" className="flex items-center gap-2"><Truck className="size-5 text-brand-ink" aria-hidden="true" />Send to Pick &amp; Drop</h2>
          <p className="mt-1 text-sm text-soft">
            Books this parcel in your Pick &amp; Drop dashboard and moves the order to Delivery Processed.
          </p>
          {pnd?.test && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-bad-soft px-3.5 py-3 text-sm font-medium text-bad">
              <TriangleAlert className="size-5 shrink-0" aria-hidden="true" />
              Test server: no real parcel is booked and no rider will come. Add your live Pick &amp; Drop API key in Vercel before sending real orders.
            </p>
          )}
          {!pndPhone(o.phone) ? (
            <p className="mt-3 rounded-xl bg-sun-soft px-3.5 py-3 text-sm text-sun-ink">Add a 10-digit phone number, like 98XXXXXXXX, in Edit contact details first.</p>
          ) : (
            <ActionForm action={sendToPnd} hidden={{ order: o.id }} submit="Send to Pick & Drop" busy="Sending…" submitClass="btn-main w-full" className="mt-4 space-y-4">
              <AreaField defaultQuery={o.address.split(/[,\n]/)[0]?.trim()} defaultValue={saved?.pnd_area ? `${saved.pnd_area} · ${saved.pnd_branch}` : ""} />
              <Field label="Landmark or full address" name="landmark" defaultValue={o.address} />
              <Field label="What is inside" name="description" defaultValue={description} required />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Weight (kg)" name="weight" inputMode="decimal" defaultValue="0.5" required />
                <div><span className="label">Cash to collect</span><p className="money flex min-h-12 items-center text-lg font-bold">{rs(cod ? o.bill_total : 0)}</p></div>
              </div>
              <Field label="Note for the rider (optional)" name="instruction" />
            </ActionForm>
          )}
        </section>
      )}

      </div>

      <div className="min-w-0 space-y-4 md:space-y-6">
      <section className="card">
        <h2>Customer</h2>
        <ul className="mt-2 space-y-1">
          {o.phone && <li><a className="link inline-flex min-h-11 items-center gap-2.5" href={`tel:${o.phone.replace(/[^\d+]/g, "")}`}><Phone className="size-5 shrink-0" aria-hidden="true" />{o.phone}</a></li>}
          {o.address && <li className="flex gap-2.5 py-1.5"><MapPin className="size-5 shrink-0 text-soft" aria-hidden="true" />{o.address}</li>}
          {o.notes && <li className="flex gap-2.5 py-1.5"><StickyNote className="size-5 shrink-0 text-soft" aria-hidden="true" />{o.notes}</li>}
          {!o.phone && !o.address && !o.notes && <li className="text-soft">No phone or address saved.</li>}
        </ul>
        <details className="mt-1">
          <summary className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-ink"><Pencil className="size-4" aria-hidden="true" />Edit contact details</summary>
          <div className="pt-2">
          <ActionForm action={editContact} hidden={{ order: o.id }} submit="Save" key={`${o.customer_name}|${o.phone}|${o.address}|${o.notes}`}>
            <Field label="Name" name="customer_name" defaultValue={o.customer_name} required />
            <Field label="Phone" name="phone" type="tel" defaultValue={o.phone} />
            <Field label="Delivery address" name="address" defaultValue={o.address} />
            <Field label="Notes" name="notes" defaultValue={o.notes} />
          </ActionForm>
          </div>
        </details>
      </section>

      <section className="card">
        <h2>{closed ? "Result of this order" : "Your profit"}</h2>
        {!closed && !o.delivered_at && <p className="text-sm text-soft">Expected. It counts on the Dashboard once delivered.</p>}
        <dl>
          <Row label={closed ? "Money kept" : "Products sold"}>{rs(o.revenue)}</Row>
          {o.product_cost > 0 && <Row label="Product cost">{rs(-o.product_cost)}</Row>}
          {o.delivery_cost > 0 && <Row label="Delivery paid by you">{rs(-o.delivery_cost)}</Row>}
          {o.packaging > 0 && <Row label="Packaging">{rs(-o.packaging)}</Row>}
          {o.fee_share > 0 && <Row label="Share of withdrawal fee">{rs(-o.fee_share)}</Row>}
          <Row label={o.profit < 0 ? "Loss" : "Profit"} strong><span className={o.profit < 0 ? "text-bad" : "text-good"}>{rs(o.profit)}</span></Row>
        </dl>
      </section>

      <section className="card">
        <h2>History</h2>
        <ol className="mt-2 space-y-2">
          {history.map((h) => (
            <li key={h.id} className="flex justify-between gap-4">
              <span className={h.undone_at ? "text-soft line-through" : ""}>{STATE_LABEL[h.to_state]}</span>
              <span className="text-right text-sm text-soft">{showTime(h.changed_at)}{h.undone_at && ", undone"}</span>
            </li>
          ))}
        </ol>
        {canUndo && <ActionForm action={undoStep} hidden={at} submit="Undo last step" submitClass="btn-plain w-full" className="mt-4 space-y-2"
          confirm={{ title: "Undo the last step?", body: "The order goes back one step and any money it moved is reversed.", yes: "Undo" }} />}
        {cod && (o.state === "settled" || (o.state === "delivered" && o.covered > 0)) && (
          <p className="mt-3 text-sm text-soft">To change this order, undo its withdrawal on the <Link className="link" href="/app/withdrawals">Withdrawals page</Link>.</p>
        )}
      </section>

      {(canCancel || o.state === "picked_up") && (
        <ActionForm action={closeOrder} hidden={{ order: o.id, to }} submitClass="btn-bad w-full" className={cod ? "space-y-2" : "card space-y-4"}
          submit={canCancel ? "Cancel order" : "Customer refused, mark returned"}
          confirm={{ title: canCancel ? `Cancel ${orderNo(o.order_no)}?` : `Mark ${orderNo(o.order_no)} as returned?`, body: effect, yes: canCancel ? "Cancel order" : "Mark returned" }}>
          {!cod && <Rupees label={`Refund if ${canCancel ? "cancelled" : "returned"} (Rs)`} name="refund" defaultValue={o.bill_total} required hint="The amount you send back to the customer." />}
        </ActionForm>
      )}

      <section className="card space-y-3" aria-labelledby="delete-title">
        <h2 id="delete-title">Delete order</h2>
        {withdrawn ? (
          <p className="text-sm text-soft">This order is part of a withdrawal, so it can&rsquo;t be deleted. Undo that withdrawal on the <Link className="link" href="/app/withdrawals">Withdrawals page</Link> first.</p>
        ) : liveParcel ? (
          <p className="text-sm text-soft">This order has a real Pick &amp; Drop parcel. Cancel the order first (that cancels the parcel too), then delete it.</p>
        ) : (
          <>
            <p className="text-sm text-soft">For sample or mistaken orders. Removes it and all its money entries, as if it never happened. To keep a record, cancel it instead.</p>
            <ActionForm action={deleteOrder} hidden={{ order: o.id, back: "1" }} submit="Delete order" busy="Deleting…" submitClass="btn-bad w-full" className="space-y-2"
              confirm={{ title: `Delete ${orderNo(o.order_no)} for good?`, body: `${orderNo(o.order_no)} for ${o.customer_name} is removed for good, with its items, history and every money entry it made. Balances and the Dashboard will read as if it never happened. This cannot be undone.`, yes: "Delete" }} />
          </>
        )}
      </section>
      </div>
      </div>
    </div>
  );
}

// Pick & Drop answers in about half a second, so its live status streams in after the page is shown.
// cache() makes the two pieces below share one request.
const liveParcel = cache((reference: string): Promise<PndDetails | null | "failed"> => pndDetails(reference).catch(() => "failed" as const));

/** Shows Pick & Drop's status, and moves the order forward if Pick & Drop is ahead (in case a webhook was missed) */
async function LiveStatus({ reference, order, state, live: real }: { reference: string; order: string; state: OrderState; live: boolean }) {
  const live = await liveParcel(reference);
  let moved = false;
  if (real && live && live !== "failed") {
    const { data } = await (await db()).rpc("pnd_sync_all", { p_order: order, p_statuses: pndStatuses(live), p_details: live.raw });
    moved = !!data && data !== state;
  }
  // Their top status stays "Open" for the whole trip, so show the latest history entry when there is one
  const shown = live && live !== "failed" ? live.status_logs.at(-1)?.status || live.status : null;
  return (
    <>
      <Row label="Status">{live === "failed" ? <span className="text-soft">Could not check right now</span> : shown ? shown.replace(/_/g, " ") : "Not found"}</Row>
      {moved && <RefreshNow />}
    </>
  );
}

async function LiveCharge({ reference, charge }: { reference: string; charge: number }) {
  const live = await liveParcel(reference);
  if (live === "failed" || !live || !(live.delivery_amount > 0)) return null;
  return (
    <>
      <dl><Row label="Pick & Drop delivery charge">{rs(live.delivery_amount)}</Row></dl>
      {live.delivery_amount !== charge && (
        <p className="mt-3 rounded-xl bg-sun-soft px-3.5 py-3 text-sm text-sun-ink">
          Pick &amp; Drop charges {rs(live.delivery_amount)} for this parcel, but this order says {rs(charge)}. Your profit uses {rs(charge)}.
        </p>
      )}
    </>
  );
}
