"use client";

import { ChartNoAxesCombined, Ellipsis, Landmark, Megaphone, Package, Plus, ReceiptText, Settings, ArrowDownToLine, Footprints, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; icon: LucideIcon };
const HOME: Item = { href: "/dashboard", label: "Dashboard", icon: ChartNoAxesCombined };
const ORDERS: Item = { href: "/orders", label: "Orders", icon: Package };
const MONEY: Item = { href: "/accounts", label: "Accounts", icon: Landmark };
export const MORE: Item[] = [
  { href: "/withdrawals", label: "Withdrawals", icon: ArrowDownToLine }, { href: "/ads", label: "Ad spend", icon: Megaphone },
  { href: "/expenses", label: "Expenses", icon: ReceiptText }, { href: "/products", label: "Products", icon: Footprints },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Nav() {
  const path = usePathname();
  const on = (h: string) => path.startsWith(h);
  const side = ({ href, label, icon: Icon }: Item) => (
    <li key={href}>
      <Link href={href} aria-current={on(href) ? "page" : undefined}
        className={`flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold transition-colors ${on(href) ? "bg-brand-soft text-brand-ink" : "text-soft hover:bg-sunken hover:text-ink"}`}>
        <Icon className="size-5" strokeWidth={on(href) ? 2.4 : 2} aria-hidden="true" />{label}
      </Link>
    </li>
  );
  const tab = ({ href, label, icon: Icon }: Item, active: boolean) => (
    <li key={href}>
      <Link href={href} aria-current={active ? "page" : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${active ? "text-brand-ink" : "text-soft"}`}>
        <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${active ? "bg-brand-soft" : ""}`}><Icon className="size-[1.35rem]" strokeWidth={active ? 2.4 : 2} aria-hidden="true" /></span>{label}
      </Link>
    </li>
  );
  return (
    <>
      <nav aria-label="Main" className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-card p-4 md:flex print:hidden">
        <p className="mb-5 flex items-center gap-2.5 px-2 pt-1 font-display text-lg font-bold tracking-tight">
          <img src="/brand/mark.png" width={36} height={36} className="size-9 rounded-lg" alt="" />
          Mythic Essentials
        </p>
        <Link href="/orders/new" className="btn-sun mb-5"><Plus className="size-5" aria-hidden="true" />New order</Link>
        <ul className="space-y-1">{[HOME, ORDERS, MONEY, ...MORE].map(side)}</ul>
      </nav>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {tab(HOME, on("/dashboard"))}
          {tab(ORDERS, on("/orders") && !on("/orders/new"))}
          <li className="grid place-items-center">
            <Link href="/orders/new" aria-label="New order" className="grid size-14 place-items-center rounded-2xl bg-sun text-on-sun transition-transform active:scale-95"><Plus className="size-7" strokeWidth={2.5} aria-hidden="true" /></Link>
          </li>
          {tab(MONEY, on("/accounts"))}
          {tab({ href: "/more", label: "More", icon: Ellipsis }, on("/more") || MORE.some((m) => on(m.href)))}
        </ul>
      </nav>
    </>
  );
}
