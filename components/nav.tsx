"use client";

import { ChartNoAxesCombined, ChevronsUpDown, CircleUserRound, Ellipsis, Globe, Landmark, LogOut, Megaphone, Package, PanelLeft, Plus, ReceiptText, Settings, ArrowDownToLine, Footprints, Store, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { signOut } from "@/app/actions";
import { ThemePicker } from "./theme";

type Item = { href: string; label: string; icon: LucideIcon };
const HOME: Item = { href: "/app/dashboard", label: "Dashboard", icon: ChartNoAxesCombined };
const ORDERS: Item = { href: "/app/orders", label: "Orders", icon: Package };
const MONEY: Item = { href: "/app/accounts", label: "Accounts", icon: Landmark };
const PRODUCTS: Item = { href: "/app/products", label: "Products", icon: Footprints };
/** On phones: everything without its own tab */
export const MORE: Item[] = [
  MONEY,
  { href: "/app/withdrawals", label: "Withdrawals", icon: ArrowDownToLine }, { href: "/app/ads", label: "Ad spend", icon: Megaphone },
  { href: "/app/expenses", label: "Expenses", icon: ReceiptText },
  { href: "/app/store", label: "Store", icon: Store },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

const GROUPS: [string, Item[]][] = [["", [HOME, ORDERS]], ["Money", MORE.slice(0, 4)], ["Shop", [PRODUCTS, ...MORE.slice(4)]]];
export type Shop = { name: string; email: string };

export function Nav({ shop, small, onFold }: { shop: Shop; small: boolean; onFold: () => void }) {
  const path = usePathname();
  const menu = useRef<HTMLDivElement>(null);
  const on = (h: string) => path.startsWith(h);
  const text = small ? "sr-only" : "truncate";
  const side = ({ href, label, icon: Icon }: Item) => (
    <li key={href}>
      <Link href={href} aria-current={on(href) ? "page" : undefined} title={small ? label : undefined}
        className={`press flex min-h-11 items-center gap-3 rounded-xl font-semibold ${small ? "justify-center" : "px-3"} ${on(href) ? "bg-hero text-on-hero" : "text-soft hover:bg-sunken hover:text-ink"}`}>
        <Icon className={`size-5 shrink-0 ${on(href) ? "text-sun" : ""}`} strokeWidth={on(href) ? 2.4 : 2} aria-hidden="true" /><span className={text}>{label}</span>
      </Link>
    </li>
  );
  // Phone tab bar: a floating glass capsule (Apple's Liquid Glass style), with a lens that slides to the current tab
  const tabs: Item[] = [HOME, ORDERS, PRODUCTS, { href: "/app/more", label: "More", icon: Ellipsis }];
  const current = on("/app/dashboard") ? 0 : on("/app/orders") && !on("/app/orders/new") ? 1 : on(PRODUCTS.href) ? 2
    : on("/app/more") || MORE.some((m) => on(m.href)) ? 3 : -1;
  return (
    <>
      <nav aria-label="Main" data-theme="dark" className={`side-menu fixed inset-y-0 left-0 z-20 hidden flex-col transition-[width] duration-300 ease-out md:flex print:hidden ${small ? "w-20" : "w-64"}`}>
        <div className={`flex items-center gap-2.5 p-4 ${small ? "flex-col" : ""}`}>
          <img src="/brand/mark.png" width={40} height={40} className="size-10 shrink-0 rounded-lg" alt="" />
          <p className={`min-w-0 flex-1 font-display text-lg font-bold leading-tight tracking-tight ${small ? "sr-only" : ""}`}>{shop.name}</p>
          <button type="button" onClick={onFold} aria-expanded={!small} aria-label={small ? "Open the menu" : "Fold the menu"} title={small ? "Open the menu" : "Fold the menu"}
            className="press grid size-11 shrink-0 place-items-center rounded-xl text-soft hover:bg-sunken hover:text-ink"><PanelLeft className="size-5" aria-hidden="true" /></button>
        </div>
        <div className="px-4 pb-4"><Link href="/app/orders/new" title={small ? "New order" : undefined} className={`btn-sun w-full ${small ? "px-0" : ""}`}><Plus className="size-5 shrink-0" aria-hidden="true" /><span className={text}>New order</span></Link></div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4" style={{ scrollbarWidth: "thin" }}>
          {GROUPS.map(([name, items]) => (
            <div key={name} className={name ? `mt-3 border-t border-line pt-3` : ""}>
              {name && !small && <p className="px-3 pb-1 text-sm text-soft">{name}</p>}
              <ul className="space-y-1" aria-label={name || undefined}>{items.map(side)}</ul>
            </div>
          ))}
        </div>
        <div className="border-t border-line p-3">
          <button type="button" popoverTarget="account-menu" title={small ? "Account" : undefined} className={`press flex min-h-13 w-full items-center gap-3 rounded-xl text-left hover:bg-sunken ${small ? "justify-center" : "px-2"}`}>
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-ink"><CircleUserRound className="size-5" aria-hidden="true" /></span>
            <span className={small ? "sr-only" : "min-w-0 flex-1"}><span className="block text-sm font-semibold">Account</span><span className="block truncate text-sm text-soft">{shop.email}</span></span>
            {!small && <ChevronsUpDown className="size-4 shrink-0 text-soft" aria-hidden="true" />}
          </button>
        </div>
      </nav>
      {/* Phones: the shop's name, and the account */}
      <header className="flex items-center gap-2.5 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden print:hidden">
        <img src="/brand/mark.png" width={32} height={32} className="size-8 shrink-0 rounded-lg" alt="" />
        <p className="min-w-0 flex-1 truncate font-display font-bold">{shop.name}</p>
        <button type="button" popoverTarget="account-menu" aria-label="Account and settings" className="press -mr-2 grid size-11 shrink-0 place-items-center rounded-xl text-soft"><CircleUserRound className="size-6" aria-hidden="true" /></button>
      </header>
      {/* Beside the menu, not inside it: it opens above everything and closes on a click outside or Escape */}
      <div ref={menu} id="account-menu" popover="auto" className="inset-auto right-3 top-14 m-0 w-64 rounded-2xl md:bottom-20 md:left-3 md:right-auto md:top-auto border border-line bg-card p-2 text-ink" style={{ boxShadow: "var(--sheet-shadow)" }}>
        <ul onClick={() => menu.current?.hidePopover()}>
          {[{ href: "/app/settings", label: "Settings", icon: Settings }, { href: "/", label: "See the website", icon: Globe }].map(({ href, label, icon: Icon }) => (
            <li key={href}><Link href={href} className="press flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold hover:bg-sunken"><Icon className="size-5 text-soft" aria-hidden="true" />{label}</Link></li>
          ))}
        </ul>
        <div className="my-2 border-t border-line pt-2"><ThemePicker /></div>
        <form action={signOut}><button className="press flex min-h-11 w-full items-center gap-3 rounded-xl px-3 font-semibold hover:bg-sunken"><LogOut className="size-5 text-soft" aria-hidden="true" />Sign out</button></form>
      </div>
      <nav aria-label="Main" className="tab-dock fixed inset-x-0 bottom-0 z-20 flex items-end gap-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden print:hidden">
        <ul className="liquid-glass relative grid h-16 flex-1 grid-cols-4 rounded-full p-1" style={{ "--tab": current } as React.CSSProperties}>
          {current >= 0 && <li aria-hidden="true" className="tab-lens" />}
          {tabs.map(({ href, label, icon: Icon }, i) => (
            <li key={href} className="relative">
              <Link href={href} aria-current={i === current ? "page" : undefined}
                className={`tab-item flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold ${i === current ? "text-brand-ink" : "text-ink/75"}`}>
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
