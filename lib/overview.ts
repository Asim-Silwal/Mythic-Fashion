import type { Day } from "@/components/charts/trend";
import { addDays, dayOf, orderNo, type periodRange, rs, today } from "./format";
import { db, load } from "./supabase";
import { WITH_LINES } from "./group-items";
import { CATEGORY_LABEL, type Account, type Category, type Colour, type Order, type OrderState, type Product, type Totals } from "./types";

/** The website says "only N left" from here too */
export const LOW_STOCK = 5;
export const OPEN = ["processing", "packed", "delivery_processed", "picked_up"] as const satisfies OrderState[];
/** Days an order may wait in a step before it needs you, and what to do then */
export const WAIT: Record<(typeof OPEN)[number], [number, string]> = {
  processing: [1, "Pack it"], packed: [1, "Book the delivery"], delivery_processed: [2, "Ask about the pickup"], picked_up: [5, "Check where the parcel is"],
};
const SOLD = ["delivered", "completed", "settled"];
const PACE_DAYS = 60;

type Range = ReturnType<typeof periodRange>;
type Reply = { data: unknown; error: { message: string } | null };
type Item = { product_id: string; quantity: number; price_per_piece: number; orders: { delivered_at: string } };
type Step = { changed_at: string; undone_at: string | null };
type Stocked = Pick<Product, "id" | "name" | "photos" | "active" | "on_website" | "price_per_piece" | "cost_per_piece"> & { created_at: string; product_colours: Colour[] };
export type Activity = { id: string; at: string; title: string; detail: string; href: string; state?: OrderState };

/** Midnight in Nepal, where a day starts */
export const start = (day: string) => `${day}T00:00:00+05:45`;

/** Every row: the database hands out at most 1,000 at a time */
export async function all<T>(page: (from: number, to: number) => PromiseLike<Reply>): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const rows = await load<T[]>(page(out.length, out.length + 999));
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}
async function count(query: PromiseLike<{ count: number | null; error: { message: string } | null }>) {
  const { count: n, error } = await query;
  if (error) throw new Error(error.message);
  return n ?? 0;
}
const days = (since: string) => Math.max(0, Math.floor((Date.now() - Date.parse(since)) / 864e5));
const within = (day: string, from: string, to: string) => day >= from && day <= to;
const byColour = (list: Colour[]) => [...list].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));

/** The dashboard: four numbers, one chart, orders, stock that needs you, and what happened lately */
export async function loadOverview(r: Range) {
  const d = await db(), t = today();
  const placedFrom = [r.prevFrom, r.chartFrom].sort()[0], opened = start(addDays(r.prevTo, 1));
  const [x, balances, placed, products, open, reviews, openBefore, recent, steps, expenses, withdrawals] = await Promise.all([
    load<{ now: Totals; prev: Totals; daily: Day[] }>(d.rpc("dashboard", { p_from: r.from, p_to: r.to, p_prev_from: r.prevFrom, p_prev_to: r.prevTo, p_chart_from: placedFrom })),
    load<{ account: Account; balance: number }[]>(d.from("account_balances").select("*")),
    all<{ created_at: string }>((a, b) => d.from("orders").select("created_at").gte("created_at", start(placedFrom)).lt("created_at", start(addDays(r.to, 1))).order("id").range(a, b)),
    load<Stocked[]>(d.from("products").select("id, name, photos, active, on_website, price_per_piece, cost_per_piece, created_at, product_colours(*)").order("sort").order("created_at")),
    all<{ id: string; state: OrderState; created_at: string; order_state_history: Step[] }>((a, b) => d.from("orders").select("id, state, created_at, order_state_history(changed_at, undone_at)").in("state", [...OPEN]).order("order_no").range(a, b)),
    count(d.from("reviews").select("id", { count: "exact", head: true }).eq("status", "pending")),
    // Orders that were still open when the day after the earlier period began
    count(d.from("orders").select("id", { count: "exact", head: true }).lt("created_at", opened).or(`delivered_at.is.null,delivered_at.gte.${opened}`).or(`closed_at.is.null,closed_at.gte.${opened}`)),
    load<Order[]>(d.from("order_summary").select(WITH_LINES).order("order_no", { ascending: false }).limit(5)),
    load<{ id: number; from_state: OrderState | null; to_state: OrderState; changed_at: string; order_id: string; orders: { order_no: number; customer_name: string } }[]>(
      d.from("order_state_history").select("id, from_state, to_state, changed_at, order_id, orders(order_no, customer_name)").is("undone_at", null)
        // One withdrawal settles many orders: that is one event, listed as the withdrawal
        .or("to_state.neq.settled,from_state.eq.picked_up").order("id", { ascending: false }).limit(6)),
    load<{ id: string; category: Category; amount: number; note: string; created_at: string }[]>(d.from("expenses").select("id, category, amount, note, created_at").is("voided_at", null).order("created_at", { ascending: false }).limit(6)),
    load<{ id: string; amount: number; created_at: string }[]>(d.from("withdrawals").select("id, amount, created_at").is("voided_at", null).order("created_at", { ascending: false }).limit(6)),
  ]);

  const perDay = new Map<string, number>();
  for (const o of placed) { const day = dayOf(o.created_at); perDay.set(day, (perDay.get(day) ?? 0) + 1); }
  const received = (from: string, to: string) => [...perDay].reduce((n, [day, k]) => n + (within(day, from, to) ? k : 0), 0);
  const rows = x.daily.map((day) => ({ ...day, placed: perDay.get(day.day) ?? 0 }));

  const waiting = open.map((o) => {
    const n = days(o.order_state_history.filter((h) => !h.undone_at).map((h) => h.changed_at).sort().at(-1) ?? o.created_at), [limit, todo] = WAIT[o.state as (typeof OPEN)[number]];
    return { id: o.id, state: o.state, days: n, todo: n >= limit ? todo : null, today: dayOf(o.created_at) === t };
  });

  // A product is out when every colour is, and low when any colour is nearly or fully gone. Without colours its stock is not counted.
  const goods = products.filter((p) => p.active || p.on_website).map((p) => {
    const colours = byColour(p.product_colours).map(({ id, name, hex, stock }) => ({ id, name, hex, stock }));
    const status = !colours.length ? "uncounted" : colours.every((c) => !c.stock) ? "out" : colours.some((c) => c.stock <= LOW_STOCK) ? "low" : "ok";
    return { id: p.id, name: p.name, photo: p.photos[0] ?? p.product_colours.find((c) => c.photo)?.photo ?? null, colours, status };
  });

  const VERB: Partial<Record<OrderState, string>> = { processing: "New order", packed: "Order packed", delivery_processed: "Delivery booked", picked_up: "Parcel picked up", delivered: "Order delivered", completed: "Order delivered", settled: "Order delivered", cancelled: "Order cancelled", returned: "Order returned" };
  const activity: Activity[] = [
    ...steps.map((h) => ({ id: `s${h.id}`, at: h.changed_at, title: VERB[h.to_state]!, detail: `${orderNo(h.orders.order_no)}, ${h.orders.customer_name}`, href: `/app/orders/${h.order_id}`, state: h.to_state })),
    ...expenses.map((e) => ({ id: e.id, at: e.created_at, title: e.category === "ads" ? "Ad money loaded" : "Expense recorded", detail: `${rs(e.amount)}, ${e.note || CATEGORY_LABEL[e.category]}`, href: e.category === "ads" ? "/app/ads" : "/app/expenses" })),
    ...withdrawals.map((w) => ({ id: w.id, at: w.created_at, title: "Cash withdrawn", detail: `${rs(w.amount)} from Pick & Drop`, href: "/app/withdrawals" })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 6);

  return {
    now: x.now, prev: x.prev, reviews, openBefore, waiting, goods, recent, activity,
    ready: balances.find((b) => b.account === "pd_available")?.balance ?? 0,
    daily: rows.filter((d) => d.day >= r.chartFrom),
    // The earlier dates, to draw behind these. A short period shows two weeks instead, so there is nothing to line up.
    before: r.chartFrom === r.from ? rows.filter((d) => within(d.day, r.prevFrom, r.prevTo)) : [],
    received: received(r.from, r.to), receivedBefore: received(r.prevFrom, r.prevTo),
  };
}
export type Overview = Awaited<ReturnType<typeof loadOverview>>;

/** Accounts: what was earned in these dates, and where the cash is now */
export async function loadMoney(r: Range) {
  const d = await db();
  const [x, balances, open, bought, refunds] = await Promise.all([
    load<{ now: Totals }>(d.rpc("dashboard", { p_from: r.from, p_to: r.to, p_prev_from: r.prevFrom, p_prev_to: r.prevTo, p_chart_from: r.from })),
    load<{ account: Account; balance: number }[]>(d.from("account_balances").select("*")),
    all<{ profit: number }>((a, b) => d.from("order_summary").select("profit").in("state", [...OPEN]).order("order_no").range(a, b)),
    all<{ amount: number }>((a, b) => d.from("expenses").select("amount").in("category", ["packaging", "stock_purchase"]).is("voided_at", null).gte("spent_on", r.from).lte("spent_on", r.to).order("id").range(a, b)),
    all<{ refund_amount: number }>((a, b) => d.from("orders").select("refund_amount").gt("refund_amount", 0).gte("closed_at", start(r.from)).lt("closed_at", start(addDays(r.to, 1))).order("id").range(a, b)),
  ]);
  const bal = (a: Account) => balances.find((b) => b.account === a)?.balance ?? 0;
  return {
    totals: x.now, open: open.length, bank: bal("my_bank"), ready: bal("pd_available"), collecting: bal("pd_pending"),
    expected: open.reduce((n, o) => n + o.profit, 0), bought: bought.reduce((n, e) => n + e.amount, 0), refunded: refunds.reduce((n, o) => n + o.refund_amount, 0),
  };
}
export type Money = Awaited<ReturnType<typeof loadMoney>>;

/** Products: what each one sold in these dates and the dates before, and how long its stock lasts at the recent pace */
export async function loadGoods(r: Range, products: Stocked[]) {
  const d = await db(), t = today(), soldFrom = [r.prevFrom, addDays(t, -PACE_DAYS)].sort()[0];
  const items = await all<Item>((a, b) => d.from("order_items").select("product_id, quantity, price_per_piece, orders!inner(delivered_at)").in("orders.state", SOLD).gte("orders.delivered_at", start(soldFrom)).order("id").range(a, b));
  const sold = items.map((i) => ({ ...i, day: dayOf(i.orders.delivered_at) }));
  const recent = sold.filter((i) => i.day > addDays(t, -PACE_DAYS));
  const paceDays = Math.min(PACE_DAYS, Math.max(14, ...recent.map((i) => days(i.orders.delivered_at) + 1)));
  const sum = (list: typeof sold, f: (i: Item) => number) => list.reduce((n, i) => n + f(i), 0);
  return products.map((p) => {
    const mine = sold.filter((i) => i.product_id === p.id), now = mine.filter((i) => within(i.day, r.from, r.to));
    const colours = byColour(p.product_colours);
    const stock = colours.reduce((n, c) => n + c.stock, 0), lately = sum(recent.filter((i) => i.product_id === p.id), (i) => i.quantity);
    return {
      id: p.id, name: p.name, photo: p.photos[0] ?? colours.find((c) => c.photo)?.photo ?? null, active: p.active || p.on_website, cost: p.cost_per_piece, price: p.price_per_piece,
      colours: colours.map(({ id, name, hex, stock }) => ({ id, name, hex, stock })), stock,
      /** Days the stock lasts at the recent pace; null when too little has sold to say */
      lasts: lately >= 5 ? Math.round(stock / (lately / paceDays)) : null,
      slow: stock > 0 && lately === 0 && days(p.created_at) >= 30,
      pieces: sum(now, (i) => i.quantity), before: sum(mine.filter((i) => within(i.day, r.prevFrom, r.prevTo)), (i) => i.quantity),
      revenue: sum(now, (i) => i.quantity * i.price_per_piece),
    };
  });
}
export type Good = Awaited<ReturnType<typeof loadGoods>>[number];
