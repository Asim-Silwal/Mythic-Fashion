"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { TitleBar } from "./title-bar";

const SECTIONS = {
  Products: [["/app/products", "All products"], ["/app/products/sales", "Sales"]],
  Finances: [["/app/finances", "Overview"], ["/app/expenses", "Expenses"], ["/app/ads", "Advertising"], ["/app/withdrawals", "Withdrawals"], ["/app/accounts", "Accounts"]],
  Settings: [["/app/settings", "Store"], ["/app/store", "Website"], ["/app/settings/reviews", "Reviews"], ["/app/settings/delivery", "Delivery"], ["/app/settings/account", "Account"]],
} as const;
type Section = keyof typeof SECTIONS;

export type Tab = { href: string; label: string; n?: number; on: boolean };

/** One row of tabs, with a line under the current one. On a phone it scrolls sideways inside itself. */
export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  const row = useRef<HTMLElement>(null), current = tabs.findIndex((t) => t.on);
  // Bring the current tab into view when the row is wider than the screen
  useEffect(() => {
    const el = row.current, tab = el?.children[current] as HTMLElement | undefined;
    if (el && tab) el.scrollLeft = tab.offsetLeft - el.offsetLeft - (el.clientWidth - tab.offsetWidth) / 2;
  }, [current]);
  return (
    <nav ref={row} aria-label={label} className="tabs">
      {tabs.map((t) => <Link key={t.label} href={t.href} scroll={false} aria-current={t.on ? "page" : undefined}>{t.label}{t.n !== undefined && <span className="tabs-count">{t.n}</span>}</Link>)}
    </nav>
  );
}

/** The top of every page in a section: its name, the page's main action, then the section's tabs */
export function SectionHead({ section, current, children }: { section: Section; current: string; children?: ReactNode }) {
  return (
    <>
      <header className="page-head"><h1>{section}</h1>{children}</header>
      <TitleBar title={section} />
      <Tabs label={section} tabs={SECTIONS[section].map(([href, label]) => ({ href, label, on: href === current }))} />
    </>
  );
}
