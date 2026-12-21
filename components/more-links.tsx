"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { MORE } from "./nav";

export function MoreLinks({ chevron }: { chevron: ReactNode }) {
  return (
    <ul className="card divide-y divide-line py-1 md:py-1">
      {MORE.map(({ href, label, icon: Icon }) => (
        <li key={href}><Link href={href} className="press -mx-2 flex min-h-16 items-center gap-4 rounded-xl px-2 font-semibold">
          <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-ink"><Icon className="size-5" aria-hidden="true" /></span>
          <span className="flex-1">{label}</span>{chevron}
        </Link></li>
      ))}
    </ul>
  );
}
