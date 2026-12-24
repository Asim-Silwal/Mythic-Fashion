"use server";

import { after } from "next/server";
import { db } from "@/lib/supabase";
import { orderNo, rs } from "@/lib/format";
import { findDelivery, pndRateCached } from "@/lib/pnd";
import { sendPush, type PushSub } from "@/lib/push";
import { shopKey } from "@/lib/shop-key";
import { getCatalog } from "@/lib/store";

export type Placed = { error?: string; token?: string; orderNo?: string };
export type CodeCheck = { code: string; discount: number; message: string | null };

/** What a discount code takes off this many rupees of socks, or why it can't be used */
export async function checkCode(code: string, items: number): Promise<CodeCheck> {
  const c = String(code ?? "").trim().slice(0, 30);
  if (!c) return { code: "", discount: 0, message: "Enter a code" };
  const { data, error } = await (await db()).rpc("check_code", { p_code: c, p_items: Math.max(0, Math.round(Number(items) || 0)) });
  if (error || !data) return { code: c.toUpperCase(), discount: 0, message: "Could not check the code. Try again." };
  return data as CodeCheck;
}
type Line = { p: string; c: string; q: number };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Places a cash-on-delivery order from the shop. Prices, stock and free delivery are checked again in the database. */
export async function placeOrder(input: { id: string; name: string; phone: string; area: string; address: string; note: string; lines: Line[]; code?: string }): Promise<Placed> {
  const key = shopKey();
  if (!key) return { error: "Online orders are closed right now. Please call us to order." };
  if (!UUID.test(input.id)) return { error: "Please refresh the page and try again." };
  const lines = (Array.isArray(input.lines) ? input.lines : []).slice(0, 30)
    .filter((l) => UUID.test(l?.p) && UUID.test(l?.c) && Number.isInteger(l?.q) && l.q > 0);
  if (!lines.length) return { error: "Your cart is empty." };

  // Where it goes, and what Pick & Drop charges to get it there
  const d = await findDelivery(String(input.area ?? "")).catch(() => null);
  if (!d) return { error: "Choose your area from the list." };
  const { products, shop } = await getCatalog();
  const subtotal = lines.reduce((n, l) => n + (products.find((p) => p.id === l.p)?.price ?? 0) * l.q, 0);
  const code = String(input.code ?? "").trim().slice(0, 30);
  const off = code ? (await checkCode(code, subtotal)).discount : 0;
  const free = d.valley && subtotal - off >= shop.free_delivery_min;
  let rate = await pndRateCached(d.branch, d.area).catch(() => null);
  if (rate === null) {
    if (!free) return { error: "Could not get the delivery charge for your area right now. Please try again in a minute, or call us." };
    rate = 0; // free for the customer anyway; the shop's cost is filled in when the parcel is sent
  }

  const { data, error } = await (await db()).rpc("place_web_order", {
    p_key: key, p_id: input.id, p_name: String(input.name ?? "").slice(0, 100), p_phone: String(input.phone ?? "").slice(0, 30),
    p_branch: d.branch, p_area: d.area, p_address: String(input.address ?? "").slice(0, 250), p_note: String(input.note ?? "").slice(0, 400),
    p_items: lines.map((l) => ({ product_id: l.p, colour_id: l.c, quantity: l.q })), p_rate: rate, p_valley: d.valley, p_code: code,
  });
  if (error) {
    // Messages written for the customer inside the database come through as they are
    if (error.code === "P0001") return { error: error.message };
    console.error(error);
    return { error: "Could not place the order. Check your connection, then try again." };
  }
  const r = data as { order_no: number; token: string; bill_total: number; subs: PushSub[] };

  // Tell the owner's phone, after the customer already has their answer, so they never wait for it
  after(() => sendPush(r.subs ?? [], {
    title: `New website order ${orderNo(r.order_no)}`,
    body: `${String(input.name).trim()} · ${rs(r.bill_total)} cash on delivery · ${d.area}`,
    url: `/app/orders/${input.id}`, tag: `order-${input.id}`,
  }).catch((e) => console.error(e)));

  return { token: r.token, orderNo: orderNo(r.order_no) };
}
