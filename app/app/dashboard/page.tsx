import { cookies } from "next/headers";
import { Performance } from "@/components/charts/trend";
import { Notifications, type Alert } from "@/components/dash/header";
import { Inventory, Metrics, OrderSteps, RecentActivity, RecentOrders } from "@/components/dash/sections";
import { PeriodPicker } from "@/components/period-picker";
import { TitleBar } from "@/components/title-bar";
import { periodRange, rs, showDay, today } from "@/lib/format";
import { loadOverview, LOW_STOCK, OPEN, type Overview } from "@/lib/overview";
import { prefCookie } from "@/lib/prefs";
import { STATE_LABEL } from "@/lib/types";

export const metadata = { title: "Dashboard" };

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const list = (names: string[]) => names.slice(0, 3).join(", ") + (names.length > 3 ? ` and ${names.length - 3} more` : "");

/** Everything that wants a decision, most urgent first. Each one opens the place to deal with it. */
function alertsFor(o: Overview): Alert[] {
  const out: Alert[] = [];
  for (const s of OPEN) {
    const late = o.waiting.filter((w) => w.state === s && w.todo);
    if (late.length) out.push({ id: s, tone: "warn", n: late.length, title: `${late.length === 1 ? "order" : "orders"} stuck in ${STATE_LABEL[s]}`, detail: `${late[0].todo}. The longest has waited ${many(Math.max(...late.map((w) => w.days)), "day")}.`, href: late.length === 1 ? `/app/orders/${late[0].id}` : `/app/orders?state=${s}` });
  }
  for (const g of o.goods) {
    const gone = g.colours.filter((c) => c.stock === 0), few = g.colours.filter((c) => c.stock > 0 && c.stock <= LOW_STOCK), href = `/app/products?product=${g.id}#p-${g.id}`;
    if (gone.length) out.push({ id: `out-${g.id}`, tone: "bad", n: gone.length, title: `${gone.length === 1 ? "colour" : "colours"} sold out`, detail: `${g.name}: ${list(gone.map((c) => c.name))}`, href });
    if (few.length) out.push({ id: `low-${g.id}`, tone: "warn", n: few.length, title: `${few.length === 1 ? "colour" : "colours"} running low`, detail: `${g.name}: ${list(few.map((c) => `${c.name} (${c.stock} left)`))}`, href });
  }
  if (o.ready < 0) out.push({ id: "owe", tone: "bad", title: `You owe Pick & Drop ${rs(-o.ready)}`, detail: "Delivery charges were more than the cash collected.", href: "/app/accounts?account=pd_available" });
  if (o.ready > 0) out.push({ id: "cash", tone: "info", title: `${rs(o.ready)} ready to withdraw`, detail: "Collected by Pick & Drop from delivered orders.", href: "/app/withdrawals" });
  if (o.reviews) out.push({ id: "reviews", tone: "info", n: o.reviews, title: `${o.reviews === 1 ? "review" : "reviews"} to approve`, detail: "Customers' words show on the website only after you approve them.", href: "/app/store" });
  return out.sort((a, b) => ["bad", "warn", "info"].indexOf(a.tone) - ["bad", "warn", "info"].indexOf(b.tone));
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const [sp, jar] = await Promise.all([searchParams, cookies()]);
  const saved = jar.get(prefCookie("period"))?.value ?? "", [period, from, to] = saved.split(":");
  const r = periodRange(sp.period ? sp : { period, from, to }), span = (a: string, b: string) => (a === b ? showDay(a) : `${showDay(a)} to ${showDay(b)}`);
  const o = await loadOverview(r);

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1"><h1>Dashboard</h1></div>
          <div className="order-3 w-full lg:order-none lg:w-auto"><PeriodPicker base="/app/dashboard" period={r.period} from={r.from} to={r.to} today={today()} saved={saved} /></div>
          <Notifications alerts={alertsFor(o)} />
        </header>
        <TitleBar title="Dashboard" />
      </div>
      <Metrics o={o} versus={r.versus} />
      <OrderSteps o={o} from={r.from} to={r.to} />
      <Performance key={`${r.from}${r.to}`} daily={o.daily} before={o.before} versus={r.versus} dates={span(r.chartFrom, r.to)} />
      <div className="grid gap-4 md:gap-6 xl:grid-cols-3 xl:items-start">
        <div className="contents xl:order-2 xl:block xl:space-y-6">
          <div className="min-w-0"><Inventory goods={o.goods} /></div>
          <div className="order-3 min-w-0"><RecentActivity list={o.activity} /></div>
        </div>
        <div className="order-2 min-w-0 xl:order-1 xl:col-span-2"><RecentOrders o={o} /></div>
      </div>
    </div>
  );
}
