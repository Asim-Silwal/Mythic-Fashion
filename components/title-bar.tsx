"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * iOS-style title: the big title scrolls with the page, and once it has gone
 * a small glass bar with the same title fades in at the top (phones only).
 * Put it straight after the large title.
 */
export function TitleBar({ title, back }: { title: string; back?: { href: string; label: string } }) {
  const probe = useRef<HTMLSpanElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = probe.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <span ref={probe} aria-hidden="true" className="-mb-px block h-px" />
      <div aria-hidden="true" inert={!show}
        className={`title-bar glass fixed inset-x-0 top-0 z-30 border-b pt-[env(safe-area-inset-top)] md:hidden print:hidden ${show ? "is-shown" : ""}`}>
        <div className="relative flex h-11 items-center justify-center px-24">
          {back && (
            <Link href={back.href} tabIndex={-1} className="press absolute left-1 inline-flex min-h-11 items-center gap-0.5 rounded-lg pr-2 text-[1.0625rem] text-brand-ink">
              <ChevronLeft className="size-6" aria-hidden="true" />{back.label}
            </Link>
          )}
          <p className="truncate text-[1.0625rem] font-semibold tracking-[-0.01em]">{title}</p>
        </div>
      </div>
    </>
  );
}
