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
  const [o, shop, parcel] = await Promise.all([
    load<Order | null>(d.from("order_summary").select("*").eq("id", id).maybeSingle()),
    load<Business>(d.from("businesses").select("*").single()),
    load<{ pnd_order_id: string; test_server: boolean } | null>(d.from("pnd_shipments").select("pnd_order_id, test_server").eq("order_id", id).maybeSingle()),
  ]);
  if (!o) notFound();
  return { o, shop, parcel: parcel && !parcel.test_server ? parcel.pnd_order_id : null };
}

// The page title becomes the PDF file name
export async function generateMetadata(props: Props) {
  const { o } = await getBill(props);
  return { title: { absolute: `Bill ${orderNo(o.order_no)}` } };
}

function Person({ title, name, place, phone }: { title: string; name: string; place: string; phone: string }) {
  return (
    <div className="min-w-0">
      <h2 className="text-[11pt] font-bold uppercase tracking-[0.08em]">{title}</h2>
      <dl className="mt-2 space-y-1 text-[10.5pt] leading-snug">
        <div className="flex gap-1.5"><dt className="shrink-0 font-bold">Name:</dt><dd className="min-w-0 break-words">{name || "—"}</dd></div>
        <div className="flex gap-1.5"><dt className="shrink-0 font-bold">Location:</dt><dd className="min-w-0 break-words">{place || "—"}</dd></div>
        <div className="flex gap-1.5"><dt className="shrink-0 font-bold">Phone:</dt><dd className="min-w-0 break-words tabular-nums">{phone || "—"}</dd></div>
      </dl>
    </div>
  );
}

export default async function Bill(props: Props) {
  const { o, shop, parcel } = await getBill(props);
  const cod = o.payment_type === "cod";
  const due = cod && !o.delivered_at && !o.closed_at;
  return (
    <main data-theme="light" className="min-h-dvh bg-paper text-black print:bg-white">
      <div className="mx-auto max-w-[148mm] p-4 print:max-w-none print:p-0">
        <div className="mb-4 grid grid-cols-2 gap-3 print:hidden">
          <Link href={`/orders/${o.id}`} className="btn-plain">Back to order</Link>
          <PrintButton />
        </div>
        <p className="mb-3 text-center text-sm text-soft print:hidden">Prints on A5 paper. In the print window, choose A5 if it isn&rsquo;t picked already.</p>

        {/* One A5 sheet with the parcel label at the top. Black and white only. */}
        <article className="a5-sheet mx-auto flex flex-col bg-white p-[7mm] shadow-sm print:p-0 print:shadow-none">
          <section className="label-frame px-[6mm] pb-[5mm] pt-[5mm]">
            <div className="flex items-start justify-between gap-4">
              <p className="text-[9pt] font-bold tabular-nums">{orderNo(o.order_no)}<br /><span className="font-normal">{showDay(dayOf(o.created_at))}</span></p>
              <img src="/brand/logo-black.png" width={640} height={406} className="h-auto w-[30mm]" alt={shop.name} />
              <p className="text-right text-[9pt] font-bold tabular-nums">{parcel ? <>Parcel<br /><span className="font-normal">{parcel}</span></> : null}</p>
            </div>
            <div className="mt-[5mm] grid grid-cols-2 gap-[6mm]">
              <Person title="Delivered by" name={shop.name} place={shop.address} phone={shop.phone} />
              <Person title="Received by" name={o.customer_name} place={o.address} phone={o.phone} />
            </div>
            <p className="mt-[5mm] border-y-2 border-black py-[2.5mm] text-center text-[13pt] font-bold">
              {o.state === "cancelled" || o.state === "returned" ? o.state === "cancelled" ? "CANCELLED" : "RETURNED"
                : due ? <>CASH ON DELIVERY: {rs(o.bill_total)}</> : cod ? "PAID, CASH ON DELIVERY" : "PAID: NOTHING TO COLLECT"}
            </p>
            <p className="mt-[4mm] text-center text-[10.5pt] font-bold uppercase leading-relaxed tracking-[0.06em]">Thank you for shopping with us<br />Please leave us your review after use</p>
          </section>

        </article>
      </div>
    </main>
  );
}
