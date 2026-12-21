import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { dayOf, orderNo, rs, showDay } from "@/lib/format";
import { db, load } from "@/lib/supabase";
import type { Business, Order } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function getBill(props: Props) {
  const { id } = await props.params;
  if (!UUID.test(id)) notFound();
  const d = await db();
  const [o, shop] = await Promise.all([
    load<Order | null>(d.from("order_summary").select("*").eq("id", id).maybeSingle()),
    load<Business>(d.from("businesses").select("*").single()),
  ]);
  if (!o) notFound();
  return { o, shop };
}

// The page title becomes the PDF file name
export async function generateMetadata(props: Props) {
  const { o } = await getBill(props);
  return { title: { absolute: `Bill ${orderNo(o.order_no)}` } };
}

function status(o: Order) {
  if (o.state === "cancelled") return "Cancelled";
  if (o.state === "returned") return "Returned";
  if (o.payment_type === "prepaid") return "Paid by bank transfer";
  return o.delivered_at ? "Paid, cash on delivery" : "Not paid yet, cash on delivery";
}

export default async function Bill(props: Props) {
  const { o, shop } = await getBill(props);
  const due = o.payment_type === "cod" && !o.delivered_at && !o.closed_at;
  return (
    <main data-theme="light" className="min-h-dvh bg-paper text-ink print:bg-white"><div className="mx-auto max-w-xl p-4 print:max-w-none print:p-0">
      <div className="mb-4 grid grid-cols-2 gap-3 print:hidden">
        <Link href={`/orders/${o.id}`} className="btn-plain">Back to order</Link>
        <PrintButton />
      </div>
      <article className="rounded-3xl border border-line bg-card p-6 print:border-0 print:p-0">
        <header className="flex items-start justify-between gap-6 border-b border-line pb-5">
          <div>
            <p className="flex items-center gap-2.5 font-display text-xl font-bold leading-tight"><img src="/brand/logo-black.png" width={640} height={406} className="h-auto w-16 shrink-0" alt="" />{shop.name}</p>
            {shop.address && <p className="mt-2 text-sm">{shop.address}</p>}
            {shop.phone && <p className="text-sm">{shop.phone}</p>}
          </div>
          <div className="text-right">
            <h1 className="text-xl">Bill</h1>
            <p className="whitespace-nowrap text-sm">{orderNo(o.order_no)}</p>
            <p className="whitespace-nowrap text-sm">{showDay(dayOf(o.created_at))}</p>
          </div>
        </header>
        <section className="py-4">
          <p className="text-sm text-soft">Bill to</p>
          <p className="font-semibold">{o.customer_name}</p>
          {o.phone && <p>{o.phone}</p>}
          {o.address && <p>{o.address}</p>}
        </section>
        <table className="w-full text-left">
          <thead><tr className="border-b border-line text-sm text-soft">
            <th className="py-2 font-medium">Item</th><th className="px-2 py-2 text-right font-medium">Qty</th>
            <th className="px-2 py-2 text-right font-medium">Price</th><th className="py-2 text-right font-medium">Amount</th>
          </tr></thead>
          <tbody>
            {o.items.map((i, n) => (
              <tr key={n} className="border-b border-line align-top">
                <td className="py-2">{i.name}</td>
                <td className="px-2 py-2 text-right tabular-nums">{i.quantity}</td>
                <td className="money px-2 py-2 text-right">{rs(i.price)}</td>
                <td className="money py-2 text-right">{rs(i.price * i.quantity)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={3} className="pt-3">Subtotal</td><td className="money pt-3 text-right">{rs(o.items_total)}</td></tr>
            {o.discount > 0 && <tr><td colSpan={3} className="pt-1">Discount</td><td className="money pt-1 text-right">{rs(-o.discount)}</td></tr>}
            <tr><td colSpan={3} className="pt-1">Delivery charge</td><td className="money pt-1 text-right">{o.delivery_payer === "customer" ? rs(o.delivery_charge) : "Free"}</td></tr>
            <tr className="text-lg font-bold"><td colSpan={3} className="py-2">Total</td><td className="money py-2 text-right">{rs(o.bill_total)}</td></tr>
          </tfoot>
        </table>
        <p className="mt-4 rounded-xl border border-line bg-brand-soft px-4 py-3 font-semibold text-brand-ink">{status(o)}{due && `: pay ${rs(o.bill_total)} to the rider`}</p>
        <p className="mt-6 text-center text-sm text-soft">Thank you for your order.</p>
      </article>
    </div></main>
  );
}
