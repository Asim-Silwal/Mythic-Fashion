"use client";

import { ChartNoAxesCombined, Ellipsis, Landmark, Megaphone, Package, Plus, ReceiptText, Settings, ArrowDownToLine, Footprints, Store, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; icon: LucideIcon };
const HOME: Item = { href: "/app/dashboard", label: "Dashboard", icon: ChartNoAxesCombined };
const ORDERS: Item = { href: "/app/orders", label: "Orders", icon: Package };
const MONEY: Item = { href: "/app/accounts", label: "Accounts", icon: Landmark };
export const MORE: Item[] = [
  { href: "/app/withdrawals", label: "Withdrawals", icon: ArrowDownToLine }, { href: "/app/ads", label: "Ad spend", icon: Megaphone },
  { href: "/app/expenses", label: "Expenses", icon: ReceiptText }, { href: "/app/products", label: "Products", icon: Footprints },
  { href: "/app/store", label: "Store", icon: Store },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function Nav() {
  const path = usePathname();
  const on = (h: string) => path.startsWith(h);
  const side = ({ href, label, icon: Icon }: Item) => (
    <li key={href}>
      <Link href={href} aria-current={on(href) ? "page" : undefined}
        className={`press flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold ${on(href) ? "bg-brand-soft text-brand-ink" : "text-soft hover:bg-sunken hover:text-ink"}`}>
        <Icon className="size-5" strokeWidth={on(href) ? 2.4 : 2} aria-hidden="true" />{label}
      </Link>
    </li>
  );
  // Phone tab bar: a floating glass capsule (Apple's Liquid Glass style), with a lens that slides to the current tab
  const tabs: Item[] = [HOME, ORDERS, MONEY, { href: "/app/more", label: "More", icon: Ellipsis }];
  const current = on("/app/dashboard") ? 0 : on("/app/orders") && !on("/app/orders/new") ? 1 : on("/app/accounts") ? 2
    : on("/app/more") || MORE.some((m) => on(m.href)) ? 3 : -1;
  return (
    <>
      <nav aria-label="Main" className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-card p-4 md:flex print:hidden">
        <p className="mb-5 flex items-center gap-2.5 px-2 pt-1 font-display text-lg font-bold tracking-tight">
          <img src="/brand/mark.png" width={36} height={36} className="size-9 rounded-lg" alt="" />
          Mythic Essentials
        </p>
        <Link href="/app/orders/new" className="btn-sun mb-5"><Plus className="size-5" aria-hidden="true" />New order</Link>
        <ul className="space-y-1">{[HOME, ORDERS, MONEY, ...MORE].map(side)}</ul>
      </nav>
      <nav aria-label="Main" className="tab-dock fixed inset-x-0 bottom-0 z-20 flex items-end gap-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden print:hidden">
        <ul className="liquid-glass relative grid h-16 flex-1 grid-cols-4 rounded-full p-1" style={{ "--tab": current } as React.CSSProperties}>
          {current >= 0 && <li aria-hidden="true" className="tab-lens" />}
          {tabs.map(({ href, label, icon: Icon }, i) => (
            <li key={href} className="relative">
              <Link href={href} aria-current={i === current ? "page" : undefined}
                className={`tab-item flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-[0.6875rem] font-semibold ${i === current ? "text-brand-ink" : "text-ink/75"}`}>
                <Icon className="size-[1.4rem]" strokeWidth={i === current ? 2.4 : 2} aria-hidden="true" />{label}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/app/orders/new" aria-label="New order" className="liquid-glass liquid-sun press grid size-16 shrink-0 place-items-center rounded-full text-on-sun">
          <Plus className="size-7" strokeWidth={2.5} aria-hidden="true" />
        </Link>
      </nav>
    </>
  );
}
