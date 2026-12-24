"use client";

import { Banknote, Bell, ChevronRight, Download, RefreshCw, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { toast } from "@/components/toaster";
import { useSheetDrag } from "@/lib/sheet-drag";

export type Alert = { id: string; tone: "bad" | "warn" | "info"; title: string; detail: string; href: string; n?: number };
const TONE = { bad: "text-bad", warn: "text-sun-ink", info: "text-brand-ink" };

export function AlertList({ alerts, onPick }: { alerts: Alert[]; onPick?: () => void }) {
  return (
    <ul className="divide-y divide-line">
      {alerts.map((a) => (
        <li key={a.id}>
          <Link href={a.href} onClick={onPick} className="press -mx-2 flex min-h-16 items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-sunken">
            <span className={`figure grid w-9 shrink-0 place-items-center text-[1.625rem] ${TONE[a.tone]}`}>{a.n ?? <Banknote className="size-6" aria-hidden="true" />}</span>
            <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{a.title}</span><span className="block text-sm text-soft">{a.detail}</span></span>
            <ChevronRight className="size-5 shrink-0 text-soft" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const tool = "press inline-flex size-11 items-center justify-center gap-2 rounded-xl border border-line bg-card text-sm font-semibold hover:bg-sunken ";

export function Tools({ alerts, report, updated }: { alerts: Alert[]; report: string; updated: string }) {
  const router = useRouter(), dialog = useRef<HTMLDialogElement>(null);
  const [busy, refresh] = useTransition();
  useSheetDrag(dialog);
  const asked = useRef(false);
  useEffect(() => {
    if (busy) asked.current = true;
    else if (asked.current) { asked.current = false; toast("Numbers are up to date"); }
  }, [busy]);
  const close = () => dialog.current?.close();
  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <form action="/app/orders" role="search" className="relative w-full sm:w-52 xl:w-60">
        <Search className="pointer-events-none absolute left-3.5 top-3 size-5 text-soft" aria-hidden="true" />
        <input type="search" name="q" className="field min-h-11 py-1.5 pl-11 text-sm" placeholder="Find an order" aria-label="Find an order by name, phone or number" />
      </form>
      <p role="status" className="mr-auto text-sm text-soft sm:sr-only">{busy ? "Updating…" : `Updated ${updated}`}</p>
      <button type="button" className={tool} disabled={busy} onClick={() => refresh(() => router.refresh())} aria-label="Refresh" title="Refresh"><RefreshCw className={`size-5 ${busy ? "animate-spin" : ""}`} aria-hidden="true" /></button>
      <a className={tool} href={report} download aria-label="Export report" title="Export report (CSV)"><Download className="size-5" aria-hidden="true" /></a>
      <button type="button" className={tool} onClick={() => (document.getElementById("arrange") as HTMLDialogElement | null)?.showModal()} aria-label="Arrange the dashboard" title="Arrange the dashboard"><SlidersHorizontal className="size-5" aria-hidden="true" /></button>
      <button type="button" className={`${tool} relative`} onClick={() => dialog.current?.showModal()} aria-label={`Notifications, ${alerts.length}`}>
        <Bell className="size-5" aria-hidden="true" />
        {alerts.length > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-sun px-1 text-xs font-bold tabular-nums text-on-sun">{alerts.length}</span>}
      </button>
      <dialog ref={dialog} aria-label="Notifications" onClick={(e) => e.target === dialog.current && close()} className="bg-card p-5 text-ink md:m-auto md:w-[min(28rem,calc(100vw-2rem))] md:rounded-3xl">
        <div className="mb-2 flex items-center justify-between"><h2 className="text-xl">Notifications</h2>
          <button type="button" onClick={close} aria-label="Close" className="press -mr-2 grid size-11 place-items-center rounded-xl text-soft hover:bg-sunken"><X className="size-5" aria-hidden="true" /></button></div>
        {alerts.length ? <AlertList alerts={alerts} onPick={close} /> : <p className="py-6 text-soft">Nothing needs you right now.</p>}
        <Link href="/app/settings" onClick={close} className="link mt-3 inline-flex min-h-11 items-center text-sm">Get new orders as phone notifications</Link>
      </dialog>
    </div>
  );
}
