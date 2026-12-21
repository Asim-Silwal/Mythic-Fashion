"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/supabase";
import { orderNo } from "@/lib/format";
import { pushReady, sendPush } from "@/lib/push";
import { findArea, pndCancel, pndConfig, pndCreate, pndDetails, PndError, pndPhone } from "@/lib/pnd";

export type Result = { error?: string; ok?: number };

class Invalid extends Error {}
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function whole(f: FormData, k: string, label: string) {
  const v = text(f, k).replace(/,/g, "");
  if (!/^\d{1,9}$/.test(v)) throw new Invalid(`${label}: enter whole rupees, for example 150`);
  return Number(v);
}

type Db = Awaited<ReturnType<typeof db>>;
type Reply = { error: { code?: string; message: string } | null };

/** Runs one change, turns failures into a message for the form, refreshes every page on success */
async function save(work: (d: Db) => PromiseLike<Reply>): Promise<Result> {
  try {
    const { error } = await work(await db());
    if (error) {
      // P0001 = messages written for you inside the database functions
      if (error.code === "P0001") return { error: error.message };
      console.error(error);
      return { error: "Could not save. Check the values and your connection, then try again." };
    }
  } catch (e) {
    if (e instanceof Invalid) return { error: e.message };
    console.error(e);
    return { error: "Could not save. Check your connection, then try again." };
  }
  revalidatePath("/", "layout");
  return { ok: Date.now() };
}

export async function signIn(_: Result, f: FormData): Promise<Result> {
  const { error } = await (await db()).auth.signInWithPassword({ email: text(f, "email"), password: String(f.get("password") ?? "") });
  if (error) return { error: error.status === 400 ? "Email or password is wrong." : "Could not sign in. Check your connection, then try again." };
  redirect("/orders");
}

export async function signOut() {
  await (await db()).auth.signOut();
  redirect("/login");
}

export async function createOrder(_: Result, f: FormData): Promise<Result> {
  const id = text(f, "id");
  const r = await save((d) => {
    if (!text(f, "customer_name")) throw new Invalid("Enter the customer's name");
    return d.rpc("create_order", {
      p_id: id, p_customer_name: text(f, "customer_name"), p_phone: text(f, "phone"), p_address: text(f, "address"),
      p_delivery_charge: whole(f, "delivery_charge", "Delivery charge"), p_delivery_payer: text(f, "delivery_payer"),
      p_payment_type: text(f, "payment_type"), p_packaging_cost: whole(f, "packaging_cost", "Packaging cost"),
      p_notes: text(f, "notes"), p_items: JSON.parse(text(f, "items") || "[]"),
      p_discount: text(f, "discount") ? whole(f, "discount", "Discount") : 0,
    });
  });
  if (r.error) return r;
  // Remember the Pick & Drop area, so sending the parcel later needs no retyping
  if (text(f, "area")) {
    const area = await findArea(text(f, "area")).catch(() => null);
    if (area) await (await db()).from("orders").update({ pnd_branch: area.branch, pnd_area: area.area }).eq("id", id);
  }
  redirect(`/orders/${id}`);
}

export async function advanceOrder(_: Result, f: FormData) {
  return save((d) => d.rpc("advance_order", { p_order: text(f, "order"), p_from: text(f, "from") }));
}

export async function undoStep(_: Result, f: FormData) {
  return save((d) => d.rpc("undo_last_step", { p_order: text(f, "order"), p_from: text(f, "from") }));
}

export async function closeOrder(_: Result, f: FormData) {
  // A parcel already sent to Pick & Drop is cancelled there first
  if (text(f, "to") === "cancelled") {
    const { data: parcel } = await (await db()).from("pnd_shipments").select("pnd_order_id, reference").eq("order_id", text(f, "order")).maybeSingle();
    if (parcel) {
      try {
        await pndCancel(parcel.pnd_order_id);
      } catch (e) {
        const now = await pndDetails(parcel.reference).catch(() => null);
        if (!/cancel/i.test(now?.status ?? "")) {
          return { error: `${e instanceof PndError ? e.message : "Pick & Drop did not cancel the parcel."} Cancel ${parcel.pnd_order_id} in your Pick & Drop dashboard, then try again.` };
        }
      }
    }
  }
  return save((d) => d.rpc("close_order", {
    p_order: text(f, "order"), p_to: text(f, "to"), p_refund: f.has("refund") ? whole(f, "refund", "Refund") : 0,
  }));
}

export async function editContact(_: Result, f: FormData) {
  return save((d) => {
    if (!text(f, "customer_name")) throw new Invalid("Enter the customer's name");
    return d.from("orders").update({
      customer_name: text(f, "customer_name"), phone: text(f, "phone"), address: text(f, "address"), notes: text(f, "notes"),
    }).eq("id", text(f, "order"));
  });
}

export async function createWithdrawal(_: Result, f: FormData) {
  return save((d) => d.rpc("create_withdrawal", {
    p_id: text(f, "id"), p_amount: whole(f, "amount", "Amount"), p_fee: whole(f, "fee", "Fee"),
    p_date: text(f, "date"), p_note: text(f, "note"), p_orders: f.getAll("orders").map(String),
  }));
}

export async function voidWithdrawal(_: Result, f: FormData) {
  return save((d) => d.rpc("void_withdrawal", { p_id: text(f, "withdrawal") }));
}

export async function createExpense(_: Result, f: FormData) {
  return save((d) => {
    const amount = whole(f, "amount", "Amount");
    if (!amount) throw new Invalid("Enter an amount above 0");
    return d.rpc("create_expense", { p_id: text(f, "id"), p_date: text(f, "date"), p_category: text(f, "category"), p_amount: amount, p_note: text(f, "note") });
  });
}

export async function voidExpense(_: Result, f: FormData) {
  return save((d) => d.rpc("void_expense", { p_id: text(f, "expense") }));
}

export async function saveProduct(_: Result, f: FormData) {
  return save((d) => {
    const row = {
      name: text(f, "name"),
      cost_per_piece: whole(f, "cost_per_piece", "Cost price per piece"), price_per_piece: whole(f, "price_per_piece", "Selling price per piece"),
      active: f.get("active") === "on",
    };
    if (!row.name) throw new Invalid("Enter a product name");
    const id = text(f, "product");
    return id ? d.from("products").update(row).eq("id", id) : d.from("products").insert(row);
  });
}

export async function saveShop(_: Result, f: FormData) {
  return save((d) => {
    if (!text(f, "name")) throw new Invalid("Enter your shop name");
    return d.from("businesses").update({ name: text(f, "name"), phone: text(f, "phone"), address: text(f, "address") }).eq("id", text(f, "business"));
  });
}

export async function setBalance(_: Result, f: FormData) {
  return save((d) => d.rpc("set_balance", { p_account: text(f, "account"), p_balance: whole(f, "balance", "Balance"), p_note: text(f, "note") }));
}

function decimal(f: FormData, k: string, label: string, example: string) {
  const v = text(f, k).replace(/,/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(v) || Number(v) <= 0) throw new Invalid(`${label}: enter a number like ${example}`);
  return Number(v);
}

export async function logTopup(_: Result, f: FormData) {
  return save((d) => d.rpc("log_ad_topup", {
    p_id: text(f, "id"), p_date: text(f, "date"), p_platform: text(f, "platform"),
    p_usd_cents: Math.round(decimal(f, "usd", "Dollars loaded", "10") * 100), p_rate: decimal(f, "rate", "Exchange rate", "147.90"),
    p_extra: text(f, "extra") ? whole(f, "extra", "Bank charge") : 0, p_note: text(f, "note"),
  }));
}

/** Books the parcel in Pick & Drop, then saves its code on the order */
export async function sendToPnd(_: Result, f: FormData): Promise<Result> {
  const c = pndConfig();
  if (!c) return { error: "Pick & Drop is not set up yet." };
  const id = text(f, "order");
  const { data: o } = await (await db()).from("orders")
    .select("id, order_no, customer_name, phone, payment_type, bill_total, state").eq("id", id).maybeSingle();
  if (!o) return { error: "Order not found" };
  if (!["processing", "packed", "delivery_processed"].includes(o.state)) return { error: "Only an order that has not been picked up can be sent." };
  const phone = pndPhone(o.phone);
  if (!phone) return { error: "Pick & Drop needs a 10-digit phone number, like 98XXXXXXXX. Fix it in Edit contact details first." };
  const area = await findArea(text(f, "area")).catch(() => null);
  if (!area) return { error: "Pick a delivery area from the list." };
  const weight = Number(text(f, "weight"));
  if (!(weight > 0 && weight <= 50)) return { error: "Weight: enter kilograms, for example 0.5" };
  const description = text(f, "description");
  if (!description) return { error: "Describe what is in the parcel." };

  // The shared test server is used by other shops too, so test references get a short suffix
  const reference = orderNo(o.order_no) + (c.test ? `-${o.id.slice(0, 4)}` : "");
  const cod = o.payment_type === "cod" ? o.bill_total : 0;
  let sent;
  try {
    sent = await pndCreate({
      reference, customerName: o.customer_name, phone, branch: area.branch, area: area.area,
      landmark: text(f, "landmark"), cod, description, weight, instruction: text(f, "instruction"),
    });
  } catch (e) {
    if (e instanceof PndError) return { error: e.message };
    console.error(e);
    return { error: "Could not send to Pick & Drop. Try again." };
  }
  return save((d) => d.rpc("record_pnd_shipment", {
    p_order: o.id, p_pnd_order_id: sent.orderId, p_reference: reference, p_tracking_url: sent.trackingUrl,
    p_branch: area.branch, p_area: area.area, p_cod_amount: cod, p_test: c.test,
  }));
}

/** Drops a parcel booked on the test server, so the order can be sent to the live Pick & Drop */
export async function forgetTestParcel(_: Result, f: FormData): Promise<Result> {
  const c = pndConfig();
  if (!c || c.test) return { error: "Pick & Drop is still on the test server. Add your live API key first, then try again." };
  return save((d) => d.rpc("forget_test_shipment", { p_order: text(f, "order") }));
}

/** Deletes an order for good, with its money entries. From the order page it then goes back to the list. */
export async function deleteOrder(_: Result, f: FormData): Promise<Result> {
  const r = await save((d) => d.rpc("delete_order", { p_order: text(f, "order") }));
  if (r.ok && f.get("back")) redirect("/orders");
  return r;
}

/** Saves this phone for notifications */
export async function savePush(sub: { endpoint: string; p256dh: string; auth: string }): Promise<Result> {
  return save((d) => d.rpc("save_push_subscription", { p_endpoint: sub.endpoint, p_p256dh: sub.p256dh, p_auth: sub.auth }));
}

/** Stops notifications on this phone */
export async function removePush(endpoint: string): Promise<Result> {
  return save((d) => d.from("push_subscriptions").delete().eq("endpoint", endpoint));
}

/** Sends a test notification to every phone you turned them on for */
export async function testPush(): Promise<Result> {
  const d = await db();
  const { data: subs } = await d.from("push_subscriptions").select("endpoint, p256dh, auth");
  if (!pushReady()) return { error: "Notifications are not set up yet: add the two VAPID keys in Vercel." };
  const sent = await sendPush(subs ?? [], { title: "Notifications are on", body: "You'll get a message here when Pick & Drop delivers an order.", url: "/dashboard", tag: "test" },
    (endpoint) => d.from("push_subscriptions").delete().eq("endpoint", endpoint).then());
  return sent ? { ok: Date.now() } : { error: "No phone received it. Turn notifications on again on this phone." };
}
