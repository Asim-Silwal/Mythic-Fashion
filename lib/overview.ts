import type { Day } from "@/components/charts/trend";
import { addDays, dayOf, type periodRange, today } from "./format";
import { db, load } from "./supabase";
import type { Account, Colour, Order, OrderState, Product, StateCount, Totals } from "./types";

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
type Placed = { created_at: string; items_total: number; discount: number; state: OrderState; phone: string; customer_name: string };
type Item = { product_id: string; colour_id: string | null; quantity: number; price_per_piece: number; cost_per_piece: number; orders: { delivered_at: string } };
type Customer = { match_key: string; name: string; orders: number; first_order_at: string; last_order_at: string };
export type OpenOrder = Order & { days: number; todo: string | null };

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
/** The same customer rule as customer_key() in the database */
const customerKey = (phone: string, name: string) => phone.replace(/\D/g, "").slice(-10) || `name:${name.trim().toLowerCase()}`;
const days = (since: string) => Math.max(0, Math.floor((Date.now() - Date.parse(since)) / 864e5));

export async function loadOverview(r: Range) {
  const d = await db(), t = today();
  const placedFrom = [r.prevFrom, r.chartFrom].sort()[0], soldFrom = [r.prevFrom, addDays(t, -PACE_DAYS)].sort()[0];
  const opened = start(addDays(r.prevTo, 1));
  const [x, balances, counts, placed, items, products, open, steps, customers, bought, refunds, reviews, openBefore] = await Promise.all([
    load<{ now: Totals; prev: Totals; daily: Day[]; usd_cents: number }>(d.rpc("dashboard", { p_from: r.from, p_to: r.to, p_prev_from: r.prevFrom, p_prev_to: r.prevTo, p_chart_from: placedFrom })),
    load<{ account: Account; balance: number }[]>(d.from("account_balances").select("*")),
    load<StateCount[]>(d.from("state_counts").select("*")),
    all<Placed>((a, b) => d.from("orders").select("created_at, items_total, discount, state, phone, customer_name").gte("created_at", start(placedFrom)).lt("created_at", start(addDays(r.to, 1))).order("id").range(a, b)),
    all<Item>((a, b) => d.from("order_items").select("product_id, colour_id, quantity, price_per_piece, cost_per_piece, orders!inner(delivered_at)").in("orders.state", SOLD).gte("orders.delivered_at", start(soldFrom)).order("id").range(a, b)),
    load<(Product & { created_at: string; product_colours: Colour[] })[]>(d.from("products").select("*, product_colours(*)").order("sort").order("created_at")),
    all<Order>((a, b) => d.from("order_summary").select("*").in("state", [...OPEN]).order("order_no").range(a, b)),
    all<{ id: string; order_state_history: { changed_at: string; undone_at: string | null }[] }>((a, b) => d.from("orders").select("id, order_state_history(changed_at, undone_at)").in("state", [...OPEN]).order("order_no").range(a, b)),
    all<Customer>((a, b) => d.from("customers").select("match_key, name, orders, first_order_at, last_order_at").order("last_order_at", { ascending: false }).order("id").range(a, b)),
    load<{ amount: number }[]>(d.from("expenses").select("amount").in("category", ["packaging", "stock_purchase"]).is("voided_at", null).gte("spent_on", r.from).lte("spent_on", r.to)),
    load<{ refund_amount: number }[]>(d.from("orders").select("refund_amount").gt("refund_amount", 0).gte("closed_at", start(r.from)).lt("closed_at", start(addDays(r.to, 1)))),
    count(d.from("reviews").select("id", { count: "exact", head: true }).eq("status", "pending")),
    // Orders that were still open when the day after the earlier period began
    count(d.from("orders").select("id", { count: "exact", head: true }).lt("created_at", opened).or(`delivered_at.is.null,delivered_at.gte.${opened}`).or(`closed_at.is.null,closed_at.gte.${opened}`)),
  ]);

  const within = (day: string, from: string, to: string) => day >= from && day <= to;
  const dated = placed.map((o) => ({ ...o, day: dayOf(o.created_at) }));
  const received = (from: string, to: string) => {
    const list = dated.filter((o) => within(o.day, from, to)), kept = list.filter((o) => o.state !== "cancelled");
    return { orders: list.length, average: kept.length ? Math.round(kept.reduce((n, o) => n + o.items_total - o.discount, 0) / kept.length) : 0 };
  };
  const perDay = new Map<string, number>();
  for (const o of dated) perDay.set(o.day, (perDay.get(o.day) ?? 0) + 1);

  const perDayRows = x.daily.map((day) => ({ ...day, placed: perDay.get(day.day) ?? 0 }));

  // What each product sold: these dates, the dates before, and lately (for the pace)
  const sold = items.map((i) => ({ ...i, day: dayOf(i.orders.delivered_at) }));
  const recent = sold.filter((i) => i.day > addDays(t, -PACE_DAYS));
  const paceDays = Math.min(PACE_DAYS, Math.max(14, ...recent.map((i) => days(i.orders.delivered_at) + 1)));
  const sum = (list: typeof sold, f: (i: Item) => number) => list.reduce((n, i) => n + f(i), 0);
  const goods = products.map((p) => {
    const mine = sold.filter((i) => i.product_id === p.id), now = mine.filter((i) => within(i.day, r.from, r.to));
    const colours = [...p.product_colours].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
    const stock = colours.reduce((n, c) => n + c.stock, 0), lately = sum(recent.filter((i) => i.product_id === p.id), (i) => i.quantity);
    return {
      id: p.id, name: p.name, photo: p.photos[0] ?? colours.find((c) => c.photo)?.photo ?? null, active: p.active || p.on_website, cost: p.cost_per_piece, price: p.price_per_piece,
      colours: colours.map(({ id, name, hex, stock }) => ({ id, name, hex, stock })), stock, lately,
      /** Days the stock lasts at the recent pace; null when too little has sold to say */
      lasts: lately >= 5 ? Math.round(stock / (lately / paceDays)) : null,
      slow: stock > 0 && lately === 0 && days(p.created_at) >= 30,
      pieces: sum(now, (i) => i.quantity), before: sum(mine.filter((i) => within(i.day, r.prevFrom, r.prevTo)), (i) => i.quantity),
      revenue: sum(now, (i) => i.quantity * i.price_per_piece),
    };
  });

  const since = new Map(steps.map((o) => [o.id, o.order_state_history.filter((h) => !h.undone_at).map((h) => h.changed_at).sort().at(-1)]));
  const waiting: OpenOrder[] = open.map((o) => {
    const n = days(since.get(o.id) ?? o.created_at), [limit, todo] = WAIT[o.state as (typeof OPEN)[number]];
    return { ...o, days: n, todo: n >= limit ? todo : null };
  });

  const buyers = new Set(dated.filter((o) => within(o.day, r.from, r.to)).map((o) => customerKey(o.phone, o.customer_name)));
  const fresh = customers.filter((c) => within(dayOf(c.first_order_at), r.from, r.to)).length;
  const bal = (a: Account) => balances.find((b) => b.account === a)?.balance ?? 0;
  return {
    ...x, counts, reviews, openBefore, waiting,
    daily: perDayRows.filter((d) => d.day >= r.chartFrom),
    // The earlier dates, to draw behind these. A short period shows two weeks instead, so there is nothing to line up.
    before: r.chartFrom === r.from ? perDayRows.filter((d) => within(d.day, r.prevFrom, r.prevTo)) : [],
    received: received(r.from, r.to), receivedBefore: received(r.prevFrom, r.prevTo),
    goods,
    money: {
      bank: bal("my_bank"), ready: bal("pd_available"), collecting: bal("pd_pending"),
      expected: open.reduce((n, o) => n + o.profit, 0), bought: bought.reduce((n, e) => n + e.amount, 0), refunded: refunds.reduce((n, o) => n + o.refund_amount, 0),
    },
    customers: {
      total: customers.length, fresh, returning: customers.filter((c) => buyers.has(c.match_key) && dayOf(c.first_order_at) < r.from).length,
      repeat: customers.filter((c) => c.orders > 1).length, recent: customers.slice(0, 6),
    },
  };
}
export type Overview = Awaited<ReturnType<typeof loadOverview>>;
