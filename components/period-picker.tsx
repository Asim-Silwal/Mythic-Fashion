"use client";

import { CalendarRange } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { PERIODS } from "@/lib/format";
import { useSheetDrag } from "@/lib/sheet-drag";

export function PeriodPicker({ base, period, from, to, today }: { base: string; period: string; from: string; to: string; today: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useSheetDrag(dialog);
  return (
    <>
      <nav aria-label="Period" className="chips">
        {PERIODS.map(([p, label]) => <Link key={p} href={`${base}?period=${p}`} scroll={false} aria-current={p === period ? "page" : undefined} className="chip">{label}</Link>)}
        <button type="button" className="chip" aria-current={period === "custom" ? "page" : undefined} onClick={() => dialog.current?.showModal()}><CalendarRange className="size-4" aria-hidden="true" />Custom dates</button>
      </nav>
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
