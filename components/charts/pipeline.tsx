import Link from "next/link";
import { STATE_ICON } from "@/components/ui";
import { rs } from "@/lib/format";
import { STATE_LABEL, type OrderState } from "@/lib/types";

const OPEN = ["processing", "packed", "delivery_processed", "picked_up", "delivered", "completed"] as const;
const INK = ["var(--p-dark)", "var(--p-dark)", "var(--p-light)", "var(--p-light)", "var(--on-sun)", "var(--on-sun)"];
const NEXT_JOB: Record<(typeof OPEN)[number], string> = {
  processing: "Pack these", packed: "Book delivery", delivery_processed: "Waiting for pickup", picked_up: "On the way", delivered: "Cash on its way", completed: "Ready to withdraw",
};

/** Every open order by step. Each part opens that list. */
export function Pipeline({ counts }: { counts: { state: OrderState; count: number; total: number }[] }) {
  const rows = OPEN.map((state, i) => {
    const c = counts.find((x) => x.state === state);
    return { state, i, count: c?.count ?? 0, total: c?.total ?? 0 };
  });
  const open = rows.reduce((n, r) => n + r.count, 0);
  return (
    <section className="card">
      <div className="flex items-baseline justify-between gap-3"><h2>Orders in progress</h2><p className="figure text-2xl">{open}</p></div>
      {open === 0 ? <p className="mt-2 text-soft">No open orders. New ones appear here step by step.</p> : (
        <>
          <div className="mt-3 flex h-7 gap-0.5" aria-hidden="true">
            {rows.filter((r) => r.count).map((r) => (
              <span key={r.state} className="grow-x flex min-w-6 items-center rounded px-2 text-sm font-bold tabular-nums" style={{ flexGrow: r.count, flexBasis: 0, background: `var(--p${r.i + 1})`, color: INK[r.i] }}>{r.count}</span>
            ))}
          </div>
          <ul className="mt-3">
            {rows.filter((r) => r.count).map((r) => {
              const Icon = STATE_ICON[r.state];
              return (
                <li key={r.state}>
                  <Link href={r.state === "completed" ? "/withdrawals" : `/orders?state=${r.state}`} className="-mx-2 flex min-h-13 items-center gap-3 rounded-xl px-2 transition-colors hover:bg-sunken">
                    <span className="h-8 w-1.5 rounded-full" style={{ background: `var(--p${r.i + 1})` }} /><Icon className="size-5 text-soft" aria-hidden="true" />
                    <span className="min-w-0 flex-1"><span className="block font-semibold leading-tight">{STATE_LABEL[r.state]}</span><span className="text-sm text-soft">{NEXT_JOB[r.state]}</span></span>
                    <span className="text-right"><span className="block font-bold tabular-nums leading-tight">{r.count}</span><span className="money text-sm text-soft">{rs(r.total)}</span></span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
