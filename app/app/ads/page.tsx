import { Megaphone } from "lucide-react";
import { voidExpense } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { AdsChart } from "@/components/charts/ads";
import type { Day } from "@/components/charts/trend";
import { TopupForm } from "@/components/topup-form";
import { SectionHead } from "@/components/section-tabs";
import { Empty } from "@/components/ui";
import { addDays, periodRange, rs, showDay, today, usd } from "@/lib/format";
import { db, load } from "@/lib/supabase";
import type { Totals } from "@/lib/types";

export const metadata = { title: "Advertising" };

type Topup = { id: string; spent_on: string; amount: number; note: string; platform: string; usd_cents: number | null; exchange_rate: number | string | null; extra_charge: number };

export default async function Ads() {
  const t = today(), d = await db();
  const month = periodRange({ period: "month" });
  const start = addDays(t, -new Date(`${t}T00:00:00Z`).getUTCDay() - 49); // Sunday, 8 weeks including this one
  const [list, x] = await Promise.all([
    load<Topup[]>(d.from("expenses").select("*").eq("category", "ads").is("voided_at", null).order("spent_on", { ascending: false }).order("created_at", { ascending: false }).limit(100)),
    load<{ now: Totals; daily: Day[]; usd_cents: number }>(d.rpc("dashboard", { p_from: month.from, p_to: t, p_prev_from: month.prevFrom, p_prev_to: month.prevTo, p_chart_from: start })),
  ]);
  const weeks = Array.from({ length: 8 }, (_, i) => x.daily.slice(i * 7, i * 7 + 7)).map((w) => ({
    from: w[0].day, to: w[w.length - 1].day, ads: w.reduce((n, r) => n + r.ads, 0), revenue: w.reduce((n, r) => n + r.revenue, 0), delivered: w.reduce((n, r) => n + r.delivered, 0),
  }));
  const dollars = list.filter((e) => e.usd_cents), thisMonth = dollars.filter((e) => e.spent_on >= month.from);
  const cents = thisMonth.reduce((n, e) => n + e.usd_cents!, 0);
  const avg = cents ? thisMonth.reduce((n, e) => n + e.usd_cents! * Number(e.exchange_rate), 0) / cents : 0;
  const facts = [["Dollars loaded", usd(x.usd_cents)], ["Average rate", avg ? avg.toFixed(2) : "None yet"], ["Sales per Rs 1", x.now.ads ? `Rs ${(x.now.revenue / x.now.ads).toFixed(1)}` : "None yet"]];

  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Finances" current="/app/ads" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-start">
        <section className="card"><TopupForm today={t} lastRate={dollars[0] ? Number(dollars[0].exchange_rate).toFixed(2) : ""} /></section>
        <div className="min-w-0 space-y-4">
          <section className="rounded-2xl bg-hero p-5 text-on-hero md:p-6">
            <h2 className="text-base font-medium text-hero-soft">Spent this month</h2>
            <p className="figure mt-2 text-4xl">{rs(x.now.ads)}</p>
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-hero-line pt-4">
              {facts.map(([k, v]) => <div key={k}><dt className="text-sm text-hero-soft">{k}</dt><dd className="mt-0.5 text-lg font-bold">{v}</dd></div>)}
            </dl>
          </section>
          <AdsChart weeks={weeks} />
        </div>
      </div>
      <h2 className="pt-2">Top-ups</h2>
      {list.length === 0 ? <Empty icon={Megaphone}>No ad spend yet. Enter the dollars you loaded and that day&rsquo;s rate.</Empty> : (
        <ul className="card divide-y divide-line py-1 md:py-1">
          {list.map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sun-soft text-sun-ink"><Megaphone className="size-5" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{e.usd_cents ? `${usd(e.usd_cents)} on ${e.platform}` : "Paid in rupees"}</p>
                <p className="text-sm text-soft">{showDay(e.spent_on)}{e.usd_cents && ` at ${Number(e.exchange_rate).toFixed(2)}`}{e.extra_charge > 0 && `, ${rs(e.extra_charge)} charge`}{e.note && `, ${e.note}`}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end">
                <span className="money font-bold">{rs(e.amount)}</span>
                <ActionForm action={voidExpense} hidden={{ expense: e.id }} submit="Remove" submitClass="min-h-11 pl-3 text-sm font-semibold text-bad" className=""
                  confirm={{ title: "Remove this ad spend?", body: `${rs(e.amount)} goes back to My Bank.`, yes: "Remove" }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
