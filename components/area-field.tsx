"use client";

import { ChevronDown, MapPin, Search, X } from "lucide-react";
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

type Props = {
  label?: string; required?: boolean; defaultValue?: string; defaultQuery?: string;
  /** Called with "AREA · BRANCH" once one is picked, or null when cleared */
  onPick?: (area: string | null) => void;
  /** Shown under the box in place of the usual hint, e.g. the delivery charge */
  status?: ReactNode;
  /** Where the branch list comes from: the app's signed-in route, or the shop's public one */
  source?: string;
};
type Branch = { n: string; m: string; d: string; a: string[] };

const loaded = new Map<string, Promise<Branch[]>>();
function loadBranches(source: string) {
  let p = loaded.get(source);
  if (!p) {
    p = fetch(source).then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not load Pick & Drop branches");
      return j.branches as Branch[];
    });
    loaded.set(source, p);
    p.catch(() => loaded.delete(source)); // try again next time
  }
  return p;
}

const SHOW = 40;   // branches listed at once
const CHIPS = 10;  // areas shown per branch before "more"

/**
 * Pick & Drop's destination picker, as in their dashboard: search a branch, area, district or
 * municipality, then tap an area under its branch. Sends "AREA · BRANCH" as the form field "area".
 */
export function AreaField({ label = "Delivery area", required = true, defaultValue = "", defaultQuery = "", onPick, status, source = "/api/pnd/branches" }: Props) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [q, setQ] = useState("");
  const [branches, setBranches] = useState<Branch[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const term = useDeferredValue(q);
  const [area, branch] = value ? value.split(" · ") : ["", ""];

  useEffect(() => { if (defaultValue) onPick?.(defaultValue); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  function prefetch() {
    if (branches) return;
    loadBranches(source).then(setBranches, (e: Error) => setError(e.message));
  }

  function show() {
    prefetch();
    if (!value && !q && defaultQuery) setQ(defaultQuery);
    dialog.current?.showModal();
    requestAnimationFrame(() => search.current?.select());
  }

  function pick(a: string, b: string) {
    const v = `${a} · ${b}`;
    setValue(v);
    onPick?.(v);
    navigator.vibrate?.(8);
    dialog.current?.close();
  }

  function clear() {
    setValue("");
    onPick?.(null);
    dialog.current?.close();
  }

  // Every word must appear somewhere; branches whose name or an area starts with the first word come first
  const results = useMemo(() => {
    if (!branches) return [];
    const words = term.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return branches.slice(0, SHOW).map((b) => ({ b, hits: [] as string[] }));
    const out: { b: Branch; hits: string[]; rank: number }[] = [];
    for (const b of branches) {
      const areas = b.a.length ? b.a : [b.n];
      // "lakeside" also finds "LAKE SIDE": spaces are ignored when matching
      const has = (text: string, w: string) => { const t = text.toLowerCase(); return t.includes(w) || t.replace(/\s+/g, "").includes(w); };
      const hay = `${b.n} ${b.m} ${b.d} ${areas.join(" ")}`;
      if (!words.every((w) => has(hay, w))) continue;
      const hits = areas.filter((a) => words.some((w) => has(a, w)));
      const name = b.n.toLowerCase(), w0 = words[0];
      const rank = name.startsWith(w0) ? 0 : hits.some((a) => a.toLowerCase().startsWith(w0)) ? 1 : name.includes(w0) ? 2 : hits.length ? 3 : 4;
      out.push({ b, hits, rank });
    }
    return out.sort((x, y) => x.rank - y.rank || x.b.n.localeCompare(y.b.n));
  }, [branches, term]);

  function enter(e: React.KeyboardEvent) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const first = results[0];
    if (first) pick(first.hits[0] ?? (first.b.a[0] ?? first.b.n), first.b.n);
  }

  return (
    <div className="min-w-0">
      <span className="label" id={`${id}-label`}>{label}</span>
      <input type="hidden" name="area" value={value} />
      <button type="button" className="field flex items-center gap-2 text-left" aria-labelledby={`${id}-label`} aria-haspopup="dialog"
        aria-describedby={`${id}-hint`} onClick={show} onPointerEnter={prefetch} onFocus={prefetch}>
        <MapPin className="size-5 shrink-0 text-soft" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">
          {value ? <><span className="font-semibold">{area}</span><span className="text-soft"> · {branch}</span></> : <span className="text-soft">Choose branch and area</span>}
        </span>
        <ChevronDown className="size-5 shrink-0 text-soft" aria-hidden="true" />
      </button>
      <span id={`${id}-hint`} className="mt-1.5 block text-sm text-soft" aria-live="polite">
        {status || (required ? "Search like Pick & Drop: a branch, area, district or municipality." : "Optional. Picking one fills in Pick & Drop’s delivery charge.")}
      </span>

      <dialog ref={dialog} aria-label="Choose delivery branch and area"
        className="area-picker bg-card p-0 text-ink md:m-auto md:w-[min(34rem,calc(100vw-2rem))] md:rounded-3xl">
        <div className="flex h-full flex-col">
          <div className="space-y-3 border-b border-line p-4 pb-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl">Destination branch</h2>
              <button type="button" className="grid size-10 place-items-center rounded-full bg-sunken" aria-label="Close" onClick={() => dialog.current?.close()}>
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <label className="relative block">
              <span className="sr-only">Search</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-soft" aria-hidden="true" />
              <input ref={search} type="search" className="field pl-11" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={enter}
                placeholder="Search branch, area, district or municipality" autoComplete="off" enterKeyHint="done" />
            </label>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2" aria-live="polite">
            {error ? <p className="p-3 text-bad">{error}</p>
              : !branches ? <p className="p-3 text-soft">Loading branches…</p>
              : !results.length ? <p className="p-3 text-soft">No branch or area matches “{term}”. Try a shorter word or the district.</p>
              : (
                <ul className="space-y-1">
                  {results.slice(0, SHOW).map(({ b, hits }, i) => {
                    const areas = b.a.length ? b.a : [b.n];
                    const ordered = [...hits, ...areas.filter((a) => !hits.includes(a))];
                    const all = open[b.n] || ordered.length <= CHIPS + 2;
                    const chosenHere = branch === b.n;
                    return (
                      <li key={b.n} className={`rounded-2xl p-3 ${chosenHere ? "bg-brand-soft" : i === 0 && term ? "bg-sunken" : ""}`}>
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="font-semibold">{b.n}</p>
                          {i === 0 && term && <span className="text-sm text-soft max-md:hidden">Enter</span>}
                        </div>
                        {(b.m || b.d) && <p className="truncate text-sm text-soft">{[b.m, b.d].filter(Boolean).join(", ")}</p>}
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(all ? ordered : ordered.slice(0, CHIPS)).map((a) => {
                            const on = chosenHere && area === a, hit = hits.includes(a);
                            return (
                              <button key={a} type="button" onClick={() => pick(a, b.n)} aria-pressed={on}
                                className={`press min-h-9 rounded-full px-3 text-sm font-semibold uppercase tracking-[0.02em] ${on ? "bg-brand-ink text-white" : hit ? "bg-sun-soft text-sun-ink" : "bg-sunken text-ink/80"}`}>
                                {a}
                              </button>
                            );
                          })}
                          {!all && (
                            <button type="button" className="min-h-9 rounded-full px-3 text-sm font-semibold text-brand-ink" onClick={() => setOpen((o) => ({ ...o, [b.n]: true }))}>
                              {ordered.length - CHIPS} more
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                  {results.length > SHOW && <li className="p-3 text-sm text-soft">{results.length - SHOW} more branches. Type to narrow the list.</li>}
                </ul>
              )}
          </div>

          {value && !required && (
            <div className="border-t border-line p-3">
              <button type="button" className="btn-plain w-full" onClick={clear}>Clear delivery area</button>
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
