import { cookies } from "next/headers";
import { Board } from "@/components/dash/board";
import { CustomersPanel } from "@/components/dash/customers";
import { AlertList, Tools, type Alert } from "@/components/dash/header";
import { MoneyPanel } from "@/components/dash/money";
import { OrdersPanel } from "@/components/dash/orders";
import { Performance } from "@/components/charts/trend";
import { ProductsPanel } from "@/components/dash/products";
import { PeriodPicker } from "@/components/period-picker";
import { TitleBar } from "@/components/title-bar";
import { periodRange, rs, showDay, today } from "@/lib/format";
import { loadOverview, LOW_STOCK, OPEN, type Overview } from "@/lib/overview";
import { prefCookie } from "@/lib/prefs";
import { STATE_LABEL } from "@/lib/types";

export const metadata = { title: "Dashboard" };

const nepal = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", ...o }).format(new Date());
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const list = (names: string[]) => names.slice(0, 3).join(", ") + (names.length > 3 ? ` and ${names.length - 3} more` : "");

/** Everything that wants a decision, most urgent first. Each one opens the place to deal with it. */
function alertsFor(o: Overview): Alert[] {
  const out: Alert[] = [];
  for (const s of OPEN) {
    const late = o.waiting.filter((w) => w.state === s && w.todo);
    if (late.length) out.push({ id: s, tone: "warn", n: late.length, title: `${late.length === 1 ? "order" : "orders"} stuck in ${STATE_LABEL[s]}`, detail: `${late[0].todo}. The longest has waited ${many(Math.max(...late.map((w) => w.days)), "day")}.`, href: late.length === 1 ? `/app/orders/${late[0].id}` : `/app/orders?state=${s}` });
  }
  for (const g of o.goods.filter((g) => g.active && g.colours.length)) {
    const gone = g.colours.filter((c) => c.stock === 0), few = g.colours.filter((c) => c.stock > 0 && c.stock <= LOW_STOCK), href = `/app/products?product=${g.id}#p-${g.id}`;
    if (gone.length) out.push({ id: `out-${g.id}`, tone: "bad", n: gone.length, title: `${gone.length === 1 ? "colour" : "colours"} sold out`, detail: `${g.name}: ${list(gone.map((c) => c.name))}`, href });
    if (few.length) out.push({ id: `low-${g.id}`, tone: "warn", n: few.length, title: `${few.length === 1 ? "colour" : "colours"} running low`, detail: `${g.name}: ${list(few.map((c) => `${c.name} (${c.stock} left)`))}`, href });
  }
  if (o.money.ready < 0) out.push({ id: "owe", tone: "bad", title: `You owe Pick & Drop ${rs(-o.money.ready)}`, detail: "Delivery charges were more than the cash collected.", href: "/app/accounts?account=pd_available" });
  if (o.money.ready > 0) out.push({ id: "cash", tone: "info", title: `${rs(o.money.ready)} ready to withdraw`, detail: "Collected by Pick & Drop from delivered orders.", href: "/app/withdrawals" });
  if (o.reviews) out.push({ id: "reviews", tone: "info", n: o.reviews, title: `${o.reviews === 1 ? "review" : "reviews"} to approve`, detail: "Customers' words show on the website only after you approve them.", href: "/app/store" });
  return out.sort((a, b) => ["bad", "warn", "info"].indexOf(a.tone) - ["bad", "warn", "info"].indexOf(b.tone));
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const [sp, jar] = await Promise.all([searchParams, cookies()]);
  const saved = jar.get(prefCookie("period"))?.value ?? "", [period, from, to] = saved.split(":");
  const r = periodRange(sp.period ? sp : { period, from, to }), dates = r.from === r.to ? showDay(r.from) : `${showDay(r.from)} to ${showDay(r.to)}`;
  const o = await loadOverview(r);
  const alerts = alertsFor(o), more = o.waiting.length - o.openBefore;
  const hour = Number(nepal({ hour: "numeric", hourCycle: "h23" })), hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const query = new URLSearchParams(r.period === "custom" ? { period: "custom", from: r.from, to: r.to } : { period: r.period });

  const parts = [
    { id: "orders", title: "Orders", short: "Orders", node: <OrdersPanel counts={o.counts} waiting={o.waiting} today={today()} exportHref={`/api/orders?${query}`} /> },
    { id: "products", title: "Products and stock", short: "Products", node: <ProductsPanel goods={o.goods.filter((g) => g.active || g.pieces > 0)} low={LOW_STOCK} /> },
    { id: "money", title: "Money", short: "Money", node: <MoneyPanel t={o.now} open={o.waiting.length} m={o.money} dates={dates} /> },
    { id: "customers", title: "Customers", short: "Customers", node: <CustomersPanel c={o.customers} average={o.received.average} /> },
  ];

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div><h1>{hello}</h1><p className="mt-1 text-soft">{nepal({ weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p></div>
        <Tools alerts={alerts} report={`/api/report?${query}`} updated={nepal({ hour: "numeric", minute: "2-digit", hour12: true })} />
      </header>
      <TitleBar title="Dashboard" />
      <Board parts={parts} saved={jar.get(prefCookie("board"))?.value ?? ""} dates={<PeriodPicker base="/app/dashboard" period={r.period} from={r.from} to={r.to} today={today()} saved={saved} />}>
        <div className="grid gap-x-8 gap-y-8 pb-6 md:pb-8 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <Performance key={`${r.from}${r.to}`} now={o.now} prev={o.prev} received={o.received} receivedBefore={o.receivedBefore} daily={o.daily} before={o.before} versus={r.versus} />
          <section aria-label="Needs you">
            <h2 className="text-xl">Needs you</h2>
            <p className="mt-1 text-sm text-soft"><a href="#orders" className="link">{many(o.waiting.length, "order")} pending</a>, {more === 0 ? "the same as" : `${Math.abs(more)} ${more > 0 ? "more" : "fewer"} than`} on {showDay(r.prevTo)}</p>
            {alerts.length ? <div className="mt-3 border-t border-line pt-1"><AlertList alerts={alerts.slice(0, 6)} /></div> : <p className="mt-3 border-t border-line pt-4 text-soft">Nothing is waiting for you. Well done.</p>}
            {alerts.length > 6 && <p className="mt-2 text-sm text-soft">{alerts.length - 6} more under the bell at the top</p>}
          </section>
        </div>
      </Board>
    </div>
  );
}
