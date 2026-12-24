"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** The shop's links, with a marigold line under the page you are on */
export function ShopNav({ links, className }: { links: { href: string; label: string }[]; className: string }) {
  const path = usePathname();
  return (
    <nav aria-label="Shop" className={className}>
      {links.map(({ href, label }) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="nav-link">{label}</Link>)}
    </nav>
  );
}
