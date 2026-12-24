import { NextResponse, type NextRequest } from "next/server";
import { csvFile } from "@/lib/csv";
import { addDays, dayOf, orderNo, periodRange } from "@/lib/format";
import { all, start } from "@/lib/overview";
import { db } from "@/lib/supabase";
import { STATE_LABEL, type Order } from "@/lib/types";

// Every order placed in the chosen dates, as a spreadsheet file. Only the signed-in owner's rows come back.
export async function GET(req: NextRequest) {
  const r = periodRange(Object.fromEntries(req.nextUrl.searchParams)), d = await db();
  try {
    const orders = await all<Order>((a, b) => d.from("order_summary").select("*").gte("created_at", start(r.from)).lt("created_at", start(addDays(r.to, 1))).order("order_no").range(a, b));
    return csvFile(`mythic-orders-${r.from}-to-${r.to}`, [
      ["Order", "Placed", "Customer", "Phone", "Address", "Items", "Pairs", "Step", "Payment", "Bill", "Refunded", "Revenue", "Profit"],
      ...orders.map((o) => [orderNo(o.order_no), dayOf(o.created_at), o.customer_name, o.phone, o.address, (o.items ?? []).map((i) => `${i.quantity} x ${i.name}`).join("; "), o.pieces, STATE_LABEL[o.state], o.payment_type === "cod" ? "Cash on delivery" : "Prepaid", o.bill_total, o.refund_amount, o.revenue, o.profit]),
    ]);
  } catch {
    return NextResponse.json({ error: "Could not make the file. Try again." }, { status: 500 });
  }
}
