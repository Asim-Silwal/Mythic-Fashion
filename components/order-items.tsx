import { ChevronDown } from "lucide-react";
import { rs } from "@/lib/format";
import { groupItems, pairs, type Group, type Line } from "@/lib/group-items";

const Dot = ({ hex }: { hex?: string }) => <span className="size-4 shrink-0 rounded-full border border-line" style={{ background: hex ?? "var(--sunken)" }} aria-hidden="true" />;
const priceNote = (g: Group) => (g.price === null ? "Prices differ by colour" : `${rs(g.price)} a pair`);

/** What was ordered: one entry per product, its colours folded under it. `prices` off is for the customer's own page. */
export function ItemGroups({ lines, prices = true }: { lines: Line[]; prices?: boolean }) {
  const groups = groupItems(lines);
  return (
    <div>
      <div className="divide-y divide-line">
        {groups.map((g) => {
          const coloured = g.lines.some((l) => l.colour);
          const title = (
            <>
              <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{g.quantity} × {g.name}</span>{prices && <span className="block text-sm text-soft">{priceNote(g)}</span>}</span>
              {prices && <span className="money font-semibold">{rs(g.total)}</span>}
            </>
          );
          if (!coloured) return <div key={g.key} className="flex min-h-11 items-center gap-3 py-2.5">{title}</div>;
          return (
            <details key={g.key} open className="group/i py-2.5">
              <summary className="flex min-h-11 items-center gap-3">{title}<ChevronDown className="size-5 shrink-0 text-soft transition-transform group-open/i:rotate-180" aria-hidden="true" /></summary>
              <ul className="grid gap-x-8 pb-1 pt-1 sm:grid-cols-2" aria-label={`Colours of ${g.name}`}>
                {g.lines.map((l, i) => (
                  <li key={i} className="flex min-h-9 items-center gap-2.5"><Dot hex={l.hex} /><span className="min-w-0 flex-1">{l.colour || "No colour recorded"} <span className="tabular-nums text-soft">× {l.quantity}</span></span>
                    {prices && <span className="money text-sm text-soft">{rs(l.total)}</span>}</li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
      <p className="flex justify-between gap-4 border-t border-line py-2.5 text-sm text-soft"><span>Total quantity</span><span className="font-semibold tabular-nums text-ink">{pairs(groups.reduce((n, g) => n + g.quantity, 0))}</span></p>
    </div>
  );
}

/** The same, small enough for a list: only text, so it can sit inside a link */
export function ItemsBrief({ lines }: { lines: Line[] }) {
  return (
    <span className="block space-y-1.5">
      {groupItems(lines).map((g) => (
        <span key={g.key} className="block"><span className="block font-semibold leading-snug">{g.quantity} × {g.name}</span>
          {g.lines.some((l) => l.colour) && <span className="block text-sm text-soft">{g.lines.map((l, i) => <span key={i}>{i > 0 && ", "}<span className="whitespace-nowrap">{l.colour || "No colour"} × {l.quantity}</span></span>)}</span>}</span>
      ))}
    </span>
  );
}
