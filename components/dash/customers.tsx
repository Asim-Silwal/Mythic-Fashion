import { Download } from "lucide-react";
import Link from "next/link";
import { dayOf, rs, showDay } from "@/lib/format";
import type { Overview } from "@/lib/overview";
import { SectionHead } from "./table";

export function CustomersPanel({ c, average }: { c: Overview["customers"]; average: number }) {
  const facts = [["New", c.fresh, "First order in these dates"], ["Returning", c.returning, "Bought before, and again in these dates"], ["Repeat rate", c.total ? `${Math.round((c.repeat / c.total) * 100)}%` : "None yet", "Of everyone, those with two or more orders"], ["Average order", average ? rs(average) : "None yet", "In these dates, without cancelled orders"]] as const;
  return (
    <>
      <SectionHead title="Customers" about={c.total ? `${c.total.toLocaleString("en-IN")} ${c.total === 1 ? "person has" : "people have"} ordered from you` : "Customers appear here after their first order"}>
        {c.total > 0 && <a href="/api/customers" download className="btn-plain min-h-11 px-4 text-sm"><Download className="size-4" aria-hidden="true" />Export customers</a>}
      </SectionHead>
      <div className="mt-5 grid gap-x-12 gap-y-8 xl:grid-cols-[1.45fr_1fr]">
        <dl className="grid grid-cols-2 content-start gap-x-5 sm:gap-x-8">
          {facts.map(([k, v, note]) => <div key={k} className="border-t border-line py-4"><dt className="font-semibold">{k}</dt><dd className="figure mt-2 text-3xl">{v}</dd><dd className="mt-2 text-sm text-soft">{note}</dd></div>)}
        </dl>
        {c.recent.length > 0 && (
          <div><h3 className="font-semibold">Latest to order</h3>
            <ul className="mt-2 divide-y divide-line">{c.recent.map((x) => <li key={x.match_key}><Link href={`/app/orders?q=${encodeURIComponent(x.name)}`} className="press flex min-h-13 items-center justify-between gap-3 hover:underline"><span className="min-w-0 truncate font-semibold">{x.name}</span><span className="shrink-0 text-sm text-soft">{x.orders === 1 ? "First order" : `${x.orders} orders`}, {showDay(dayOf(x.last_order_at))}</span></Link></li>)}</ul></div>
        )}
      </div>
    </>
  );
}
