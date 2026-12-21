"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useEarlyInput } from "@/lib/early-input";

type Props = {
  label?: string; required?: boolean; defaultValue?: string; defaultQuery?: string;
  /** Called with "AREA · BRANCH" once one is picked, or null when the box no longer holds a picked area */
  onPick?: (area: string | null) => void;
  /** Shown under the box in place of the usual hint, e.g. the delivery charge */
  status?: ReactNode;
};

/** Type part of an area or town; suggestions come from Pick & Drop's branch list */
export function AreaField({ label = "Delivery area", required = true, defaultValue = "", defaultQuery = "", onPick, status }: Props) {
  const list = useId();
  const [q, setQ] = useState(defaultValue);
  const [areas, setAreas] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const picked = useRef<string | null>(null);
  useEarlyInput({ area: setQ });

  useEffect(() => {
    // A full "AREA · BRANCH" value means one was picked from the list
    const isPick = /\S · \S/.test(q);
    const now = isPick ? q : null;
    if (now !== picked.current) { picked.current = now; onPick?.(now); }

    clearTimeout(timer.current);
    const term = isPick ? "" : q.trim();
    if (term.length < 2) { setAreas([]); setNote(""); return; }
    const ctl = new AbortController();
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`/api/pnd/areas?q=${encodeURIComponent(term)}`, { signal: ctl.signal });
        const j = await r.json();
        setAreas(j.areas ?? []);
        setNote(j.error ?? (j.areas?.length ? "" : "No area found. Try a shorter word, or the town name."));
      } catch (e) {
        if ((e as Error).name !== "AbortError") setNote("Could not load areas. Check your connection.");
      }
    }, 250);
    return () => { clearTimeout(timer.current); ctl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <label className="block min-w-0">
      <span className="label">{label}</span>
      <input className="field" name="area" list={list} required={required} autoComplete="off" defaultValue={defaultValue}
        placeholder={defaultQuery ? `For example ${defaultQuery}` : "Type the area or town, e.g. Lakeside"}
        onChange={(e) => setQ(e.target.value)} aria-describedby={`${list}-hint`} />
      <datalist id={list}>{areas.map((a) => <option key={a} value={a} />)}</datalist>
      <span id={`${list}-hint`} className="mt-1.5 block text-sm text-soft" aria-live="polite">
        {note || status || "Type at least two letters, then pick from the list. It shows the area, then its Pick & Drop branch."}
      </span>
    </label>
  );
}
