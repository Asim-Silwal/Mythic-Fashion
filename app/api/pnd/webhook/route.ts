import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { orderNo, rs } from "@/lib/format";
import { sendPush, type PushSub } from "@/lib/push";

// Pick & Drop calls this address whenever a parcel's status changes, e.g.
// {"orderID":"XYZ-123","status":"delivered","timestamp":"08-18-2025 13:13:15",...}.
// The ?key= in the address (shown in Settings) proves the call is for your shop.
// The database moves the order forward only: Picked Up, Delivered (cash ready) or Returned.

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") ?? "";
  if (!UUID.test(key)) return NextResponse.json({ error: "Missing or wrong key" }, { status: 401 });

  const raw = await req.text();
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(raw); } catch { body = Object.fromEntries(new URLSearchParams(raw)); }
  // Some senders wrap the event, e.g. {"data": {...}}
  const ev = (typeof body.data === "object" && body.data ? body.data : body) as Record<string, unknown>;
  const orderId = String(ev.orderID ?? ev.order_id ?? ev.orderId ?? "").trim();
  const status = String(ev.status ?? "").trim();
  if (!orderId || !status) return NextResponse.json({ error: "orderID and status are needed" }, { status: 400 });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.rpc("pnd_webhook", { p_key: key, p_pnd_order_id: orderId, p_status: status });
  if (error) {
    if (/unknown webhook key/i.test(error.message)) return NextResponse.json({ error: "Wrong key" }, { status: 401 });
    console.error("Pick & Drop webhook", error);
    return NextResponse.json({ error: "Could not save" }, { status: 500 }); // they may retry
  }

  // Delivered: tell your phone once, e.g. "ME-0004 delivered · Rs 549 ready at Pick & Drop"
  if (data === "delivered" || data === "settled") {
    const { data: n } = await db.rpc("pnd_claim_notice", { p_key: key, p_pnd_order_id: orderId });
    if (n) {
      const notice = n as { order_id: string; order_no: number; customer: string; cod: boolean; cash: number; subs: PushSub[] };
      await sendPush(notice.subs, {
        title: `${orderNo(notice.order_no)} delivered`,
        body: notice.cod
          ? `${notice.customer} got the parcel. ${rs(notice.cash)} is ready to withdraw at Pick & Drop.`
          : `${notice.customer} got the parcel.`,
        url: `/app/orders/${notice.order_id}`, tag: `delivered-${notice.order_id}`,
      }, (endpoint) => db.rpc("pnd_forget_push", { p_key: key, p_endpoint: endpoint }));
    }
  }
  return NextResponse.json({ ok: true, order: orderId, state: data });
}

// Lets you open the address in a browser to see it is reachable
export function GET() {
  return NextResponse.json({ ok: true, hint: "Pick & Drop sends status updates here with POST." });
}
