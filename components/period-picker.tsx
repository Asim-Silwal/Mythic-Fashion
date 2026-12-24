"use client";

import { CalendarRange } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { PERIODS } from "@/lib/format";
import { savePref } from "@/lib/prefs";
import { useSheetDrag } from "@/lib/sheet-drag";

/** Pulses while the new numbers are on their way */
function Pending({ children }: { children: string }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "animate-pulse" : ""} aria-busy={pending || undefined}>{children}</span>;
}

/** With `saved` (the last choice kept, or "") a new choice is kept for the next visit */
export function PeriodPicker({ base, period, from, to, today, saved }: { base: string; saved?: string; period: string; from: string; to: string; today: string }) {
  const dialog = useRef<HTMLDialogElement>(null), router = useRouter(), [busy, go] = useTransition();
  useSheetDrag(dialog);
  const pick = period === "custom" ? `custom:${from}:${to}` : period;
  useEffect(() => {
    if (saved !== undefined && saved !== pick) savePref("period", pick);
  }, [pick, saved]);
  return (
    <>
      {/* Phones: one compact control */}
      <div className="flex gap-2 md:hidden">
        <select aria-label="Dates" aria-busy={busy || undefined} className={`field min-w-0 flex-1 font-semibold ${busy ? "animate-pulse" : ""}`} value={period}
          onChange={(e) => { const p = e.target.value; if (p === "custom") dialog.current?.showModal(); else go(() => router.push(`${base}?period=${p}`, { scroll: false })); }}>
          {PERIODS.map(([p, label]) => <option key={p} value={p}>{label}</option>)}<option value="custom">Custom dates</option>
        </select>
        {period === "custom" && <button type="button" className="btn-plain size-12 shrink-0 px-0" aria-label="Change the custom dates" onClick={() => dialog.current?.showModal()}><CalendarRange className="size-5" aria-hidden="true" /></button>}
      </div>
      <nav aria-label="Dates" className="hidden md:block"><div className="seg w-max auto-cols-auto">
        {PERIODS.map(([p, label]) => <Link key={p} href={`${base}?period=${p}`} scroll={false} aria-current={p === period ? "page" : undefined} className="whitespace-nowrap"><Pending>{label}</Pending></Link>)}
        <button type="button" className="whitespace-nowrap" aria-current={period === "custom" ? "page" : undefined} onClick={() => dialog.current?.showModal()}><CalendarRange className="size-4" aria-hidden="true" />Custom</button>
      </div></nav>
      <dialog ref={dialog} className="bg-card p-5 text-ink md:m-auto md:w-[min(26rem,calc(100vw-2rem))] md:rounded-3xl">
        <form action={base} className="space-y-4" key={`${from}${to}`}>
          <h2 className="text-xl">Custom dates</h2>
          <input type="hidden" name="period" value="custom" />
          <div className="grid grid-cols-2 gap-3">
            <label className="min-w-0"><span className="label">From</span><input className="field" type="date" name="from" defaultValue={from} max={today} required /></label>
            <label className="min-w-0"><span className="label">To</span><input className="field" type="date" name="to" defaultValue={to} max={today} required /></label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="btn-plain" onClick={() => dialog.current?.close()}>Go back</button>
            <button className="btn-main">Show</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
