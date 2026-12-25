"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useT } from "@/components/store/lang";
import type { Deal } from "@/lib/store";

/** The discount codes the owner shows on the website, each with a tag that copies its code */
export function Deals({ deals }: { deals: Deal[] }) {
  const { t, money, num } = useT();
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(code: string) {
    try { await navigator.clipboard.writeText(code); } catch { return; }
    setCopied(code);
    setTimeout(() => setCopied((c) => (c === code ? null : c)), 2000);
  }

  return (
    <section aria-labelledby="deals" className="shop-wrap shop-gap grid gap-10 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-center lg:gap-20">
      <div>
        <h2 id="deals" className="shop-h2">{t("dealsTitle")}</h2>
        <p className="mt-3 text-soft">{t("dealsLine")}</p>
      </div>
      <ul className={`grid gap-x-6 gap-y-12 pt-5 sm:grid-cols-2 ${deals.length > 2 ? "xl:grid-cols-3" : ""}`}>
        {deals.map((d) => {
          const done = copied === d.code;
          return (
            <li key={d.code} className="relative rounded-sm border border-line bg-card px-6 pb-8 pt-12 text-center">
              <button type="button" onClick={() => copy(d.code)} aria-label={t("dealCopy", { code: d.code })}
                className="press absolute left-1/2 top-0 inline-flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-sm bg-brand px-4 text-on-brand">
                <span className="text-sm">{done ? t("dealCopied") : t("dealCode")}</span>
                <strong className="font-mono text-base tracking-wide">{d.code}</strong>
                {done ? <Check className="size-4 text-sun" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              </button>
              <p className="text-lg">{t("dealExtra")}</p>
              <p className="figure mt-2 text-5xl text-brand-ink md:text-6xl">
                {t("dealOff", { v: d.kind === "percent" ? `${num(d.value)}%` : money(d.value) })}
              </p>
              <p className="mt-4 text-soft">{d.min_order > 0 ? t("dealMin", { min: money(d.min_order) }) : t("dealAny")}</p>
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="sr-only">{copied ? t("dealCopied") : ""}</p>
    </section>
  );
}
