import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { dayOf, orderNo, rs, showDay } from "@/lib/format";
import { coloursText, groupItems, pairs } from "@/lib/group-items";
import { billRows, collectLine, getLabel, labelFileName } from "@/lib/label";

type Props = { params: Promise<{ id: string }> };

async function getBill(props: Props) {
  const label = await getLabel((await props.params).id);
  if (!label) notFound();
  return label;
}

// The page title becomes the PDF file name
export async function generateMetadata(props: Props) {
  const { o } = await getBill(props);
  return { title: { absolute: labelFileName(o) } };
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
  const groups = groupItems(o.lines);
  return (
    <main data-theme="light" className="min-h-dvh bg-paper text-black print:bg-white">
      <div className="mx-auto max-w-[148mm] p-4 print:max-w-none print:p-0">
        <div className="mb-4 grid grid-cols-2 gap-3 print:hidden">
          <Link href={`/app/orders/${o.id}`} className="btn-plain">Back to order</Link>
          <PrintButton id={o.id} name={labelFileName(o)} />
        </div>
        <p className="mb-3 text-center text-sm text-soft print:hidden">Prints on A5 paper. On a phone it opens the share menu with the label as a PDF. <a href={`/bill/${o.id}/pdf`} target="_blank" className="underline underline-offset-2">Open as PDF</a></p>

        {/* One A5 sheet: the parcel label. Black and white only. */}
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
              {collectLine(o, rs)}
            </p>
            <p className="mt-[4mm] text-center text-[10.5pt] font-bold uppercase leading-relaxed tracking-[0.06em]">Thank you for shopping with us<br />Please leave us your review after use</p>
          </section>

          {/* What to pack, for the screen only: the printed label stops at the thank-you note */}
          <section className="px-[2mm] pt-[6mm] text-[10pt] leading-snug print:hidden">
            <h2 className="text-[11pt] font-bold">Order {orderNo(o.order_no)}: {pairs(groups.reduce((n, g) => n + g.quantity, 0))}</h2>
            <ul className="mt-[2mm] border-t border-black">
              {groups.map((g) => (
                <li key={g.key} className="flex break-inside-avoid justify-between gap-4 border-b border-black/30 py-[2mm]">
                  <div className="min-w-0"><p className="font-bold">{g.quantity} × {g.name}</p>{coloursText(g) && <p>{coloursText(g)}</p>}</div>
                  <div className="shrink-0 text-right tabular-nums"><p className="font-bold">{rs(g.total)}</p>{g.price !== null && <p>{rs(g.price)} a pair</p>}</div>
                </li>
              ))}
            </ul>
            <dl className="ml-auto mt-[2mm] w-[55mm]">
              {billRows(o).map(([k, v]) => <div key={k} className={`flex justify-between ${k === "Total" ? "mt-[1mm] border-t border-black pt-[1mm] font-bold" : ""}`}><dt>{k}</dt><dd className="tabular-nums">{v === "Free" ? v : rs(v)}</dd></div>)}
            </dl>
          </section>
        </article>
      </div>
    </main>
  );
}
