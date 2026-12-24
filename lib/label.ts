import { orderNo } from "@/lib/format";
import { WITH_LINES } from "@/lib/group-items";
import { db, load } from "@/lib/supabase";
import type { Business, Order } from "@/lib/types";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type Label = { o: Order; shop: Business; parcel: string | null };

/** Everything the parcel label shows. Null if the order isn't yours or doesn't exist. */
export async function getLabel(id: string): Promise<Label | null> {
  if (!UUID.test(id)) return null;
  const d = await db();
  const [o, shop, parcel] = await Promise.all([
    load<Order | null>(d.from("order_summary").select(WITH_LINES).eq("id", id).maybeSingle()),
    load<Business>(d.from("businesses").select("*").single()),
    load<{ pnd_order_id: string; test_server: boolean } | null>(d.from("pnd_shipments").select("pnd_order_id, test_server").eq("order_id", id).maybeSingle()),
  ]);
  if (!o) return null;
  return { o, shop, parcel: parcel && !parcel.test_server ? parcel.pnd_order_id : null };
}

/** The bold line for the rider */
export function collectLine(o: Order, money: (n: number) => string) {
  if (o.state === "cancelled") return "CANCELLED";
  if (o.state === "returned") return "RETURNED";
  const cod = o.payment_type === "cod";
  if (cod && !o.delivered_at && !o.closed_at) return `CASH ON DELIVERY: ${money(o.bill_total)}`;
  return cod ? "PAID, CASH ON DELIVERY" : "PAID: NOTHING TO COLLECT";
}

/** The sums under the list of items */
export const billRows = (o: Order): [string, number | "Free"][] => [
  ["Items", o.items_total], ...(o.discount > 0 ? [["Discount", -o.discount] as [string, number]] : []),
  ["Delivery", o.delivery_payer === "customer" ? o.delivery_charge : "Free"], ["Total", o.bill_total],
];

export const labelFileName = (o: Order) => `Label ${orderNo(o.order_no)}`;
