"use client";

import { Banknote, Bell, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSheetDrag } from "@/lib/sheet-drag";

export type Alert = { id: string; tone: "bad" | "warn" | "info"; title: string; detail: string; href: string; n?: number };
const TONE = { bad: "text-bad", warn: "text-sun-ink", info: "text-brand-ink" };

// Read notifications are remembered on this device. One that changes (a new count, a new name) counts as new again.
const READ_KEY = "dash-read";
const sign = (a: Alert) => `${a.id}|${a.title}|${a.detail}`;

function AlertList({ alerts, read, onPick }: { alerts: Alert[]; read: Set<string>; onPick?: () => void }) {
  return (
    <ul className="divide-y divide-line">
      {alerts.map((a) => (
        <li key={a.id} className={read.has(sign(a)) ? "opacity-55" : ""}>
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

export function Notifications({ alerts }: { alerts: Alert[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useSheetDrag(dialog);
  const close = () => dialog.current?.close();
  const [read, setRead] = useState<Set<string>>(new Set());
  useEffect(() => {
    try { setRead(new Set(JSON.parse(localStorage.getItem(READ_KEY) ?? "[]") as string[])); } catch {}
  }, []);
  const unread = alerts.filter((a) => !read.has(sign(a))).length;
  function markAllRead() {
    const all = new Set(alerts.map(sign)); // only what is on the list now, so the store stays small
    setRead(all);
    try { localStorage.setItem(READ_KEY, JSON.stringify([...all])); } catch {}
  }
  return (
    <>
      <button type="button" className="press relative inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-card hover:bg-sunken" onClick={() => dialog.current?.showModal()} aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}>
        <Bell className="size-5" aria-hidden="true" />
        {unread > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-sun px-1 text-xs font-bold tabular-nums text-on-sun">{unread}</span>}
      </button>
      <dialog ref={dialog} aria-label="Notifications" onClick={(e) => e.target === dialog.current && close()} className="bg-card p-5 text-ink md:m-auto md:w-[min(28rem,calc(100vw-2rem))] md:rounded-3xl">
        <div className="mb-2 flex items-center justify-between gap-2"><h2 className="flex-1 text-xl">Notifications</h2>
          {unread > 0 && <button type="button" onClick={markAllRead} className="press min-h-11 rounded-xl px-3 text-sm font-semibold text-brand-ink hover:bg-sunken">Mark all as read</button>}
          <button type="button" onClick={close} aria-label="Close" className="press -mr-2 grid size-11 place-items-center rounded-xl text-soft hover:bg-sunken"><X className="size-5" aria-hidden="true" /></button></div>
        {alerts.length ? <AlertList alerts={alerts} read={read} onPick={close} /> : <p className="py-6 text-soft">Nothing needs you right now.</p>}
        <Link href="/app/settings/account" onClick={close} className="link mt-3 inline-flex min-h-11 items-center text-sm">Get new orders as phone notifications</Link>
      </dialog>
    </>
  );
}
