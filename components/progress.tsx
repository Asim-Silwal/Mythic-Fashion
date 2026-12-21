import { Check } from "lucide-react";
import { STATE_LABEL, type OrderState } from "@/lib/types";
import { STATE_ICON } from "./ui";

// Delivered: the parcel reached the customer (COD cash is then ready at Pick & Drop). Settled: the money is yours.
const steps = (_cod: boolean): OrderState[] => ["processing", "packed", "delivery_processed", "picked_up", "delivered", "settled"];

/** Small bar on each order in the list */
export function MiniProgress({ state, cod }: { state: OrderState; cod: boolean }) {
  const s = steps(cod), at = s.indexOf(state);
  if (at < 0) return null;
  return <span className="flex gap-1" aria-hidden="true">{s.map((x, i) => <span key={x} className={`h-1.5 flex-1 rounded-full ${i <= at ? (state === "settled" ? "bg-[var(--viz-profit)]" : "bg-brand-ink") : "bg-line"}`} />)}</span>;
}

/** Full tracker on the order page */
export function Tracker({ state, cod, times }: { state: OrderState; cod: boolean; times: Partial<Record<OrderState, string>> }) {
  const s = steps(cod), at = s.indexOf(state);
  return (
    <ol className="md:flex">
      {s.map((x, i) => {
        const Icon = STATE_ICON[x], done = i < at || state === "settled", now = i === at && !done;
        return (
          <li key={x} aria-current={now ? "step" : undefined} className="relative flex gap-3 pb-4 last:pb-0 md:flex-1 md:flex-col md:items-center md:gap-2 md:pb-0 md:text-center">
            {i < s.length - 1 && <span aria-hidden="true" className={`absolute left-[1.1875rem] top-10 bottom-0 w-0.5 md:bottom-auto md:left-[calc(50%+1.5rem)] md:top-[1.1875rem] md:h-0.5 md:w-[calc(100%-3rem)] ${i < at ? "bg-[var(--viz-profit)]" : "bg-line"}`} />}
            <span className={`grid size-10 shrink-0 place-items-center rounded-full ${done ? "bg-good-soft text-good" : now ? "bg-sun text-on-sun" : "bg-sunken text-soft"}`}>{done ? <Check className="size-5" strokeWidth={2.6} aria-hidden="true" /> : <Icon className="size-5" aria-hidden="true" />}</span>
            <span className="min-w-0 pt-1 md:pt-0"><span className={`block text-sm leading-tight ${now || done ? "font-semibold" : "text-soft"}`}>{STATE_LABEL[x]}</span>{times[x] && i <= at && <span className="block text-sm text-soft">{times[x]}</span>}</span>
          </li>
        );
      })}
    </ol>
  );
}
