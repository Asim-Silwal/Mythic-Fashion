"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { photoUrl } from "@/lib/shop";
import { useT } from "./lang";

/**
 * The top of the shop: the giant word MOJA in cream on pine, with the owner's cut-out sock
 * floating over its lower half. Until there is a cut-out, a product photo stands in, framed.
 * Below it: one line and the way in on the left, the headline on the right (stacked on phones).
 */
export function Hero({ cutouts, photo, headline, line }: { cutouts: string[]; photo: string | null; headline: string; line: string }) {
  const { t } = useT();
  // The cut-outs take turns, fading one into the next; still for anyone who asks for less motion
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (cutouts.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => { if (!document.hidden) setShown((i) => (i + 1) % cutouts.length); }, 3000);
    return () => clearInterval(id);
  }, [cutouts.length]);
  return (
    <section data-snow aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-hero text-on-hero">
      <div className="shop-wrap relative flex min-h-[min(84svh,48rem)] flex-col items-center pb-10 pt-4 md:pb-10 md:pt-6">
        <p aria-hidden="true" className="font-chunk pointer-events-none relative z-[15] select-none text-[clamp(7rem,24vw,17rem)] leading-[0.82] tracking-[-0.01em]">MOJA</p>
        {cutouts.length
          // The cut-outs, very big: they come down from above the word and stand behind it
          ? <div className="pointer-events-none relative z-10 -mb-[4vw] -mt-[32vw] aspect-square w-[104vw] max-w-none md:absolute md:bottom-[15%] md:left-1/2 md:mb-0 md:mt-0 md:h-full md:w-auto md:-translate-x-1/2">
              {cutouts.map((c, i) => (
                <img key={c} src={photoUrl(c)} alt="" fetchPriority={i === 0 ? "high" : "low"}
                  className={`cutout absolute inset-0 size-full object-contain object-bottom transition-opacity duration-700 ease-out ${i === shown ? "opacity-100" : "opacity-0"}`} />
              ))}
            </div>
          : photo && (
            <div className="relative z-10 -mt-[min(12vw,13.5rem)] w-[min(52vw,20rem)] md:-mt-[min(16vw,13.5rem)] md:w-[min(24vw,19rem)]">
              <img src={photoUrl(photo)} alt="" fetchPriority="high" className="cutout aspect-[4/5] w-full -rotate-[6deg] rounded-[2rem] border-[6px] border-on-hero object-cover" />
            </div>
          )}
        <div className="relative z-20 mt-8 grid w-full gap-6 md:absolute md:inset-x-8 md:bottom-10 md:mt-0 md:w-auto md:grid-cols-[minmax(0,20rem)_1fr_minmax(0,24rem)] md:items-end">
          <div className="md:col-start-3 md:row-start-1 md:text-right">
            <h1 id="hero-title" className="min-w-0 text-[clamp(2.25rem,3.4vw,2.75rem)] leading-[1.02] [overflow-wrap:break-word]">{headline || t("introTitle")}</h1>
          </div>
          <div className="md:col-start-1 md:row-start-1">
            <p className="max-w-xs text-pretty text-hero-soft">{line || t("introLine")}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link href="/shop" className="btn-sun min-h-13 px-7 text-lg">{t("shopAllSocks")}</Link>
              <p className="text-hero-soft">
                {t("heroOrShop")} <Link href="/shop/ladies" className="font-semibold text-on-hero underline decoration-1 underline-offset-4 hover:decoration-2">{t("heroLadies")}</Link>{" "}
                {t("heroOr")} <Link href="/shop/men" className="font-semibold text-on-hero underline decoration-1 underline-offset-4 hover:decoration-2">{t("heroMen")}</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
