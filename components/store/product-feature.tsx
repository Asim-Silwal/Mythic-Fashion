"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { StoreProduct } from "@/lib/store";
import { useCart } from "./cart";
import { useT } from "./lang";
import { InspectHint, PhotoSlider, SliderNav, useGallery } from "./photo-slider";
import { Swatches } from "./product";

/** One sock on its own stage: only the colour you pick is shown, and the ground takes on a little of that colour */
export function ProductFeature({ p, flip }: { p: StoreProduct; flip?: boolean }) {
  const { t, money } = useT();
  const { add } = useCart();
  const router = useRouter();
  const { slides, index, go, picked, pick } = useGallery(p, undefined, true);
  const canAdd = !!picked && picked.stock > 0;

  return (
    <article className="feature" style={{ "--tint": picked?.hex } as React.CSSProperties}>
      <div data-snow className={`feature-photo reveal ${flip ? "lg:order-2" : ""}`}>
        <PhotoSlider slides={slides} index={index} onIndex={go} onOpen={() => router.push(`/p/${p.slug}`)} name={p.name} />
      </div>
      <div className="flex min-w-0 flex-col justify-center gap-7 px-5 pb-8 pt-1 md:px-10 md:pb-12 lg:py-12 xl:px-16">
        <div className="flex min-h-12 items-center justify-between gap-3">
          <p className="font-semibold text-brand-ink">{p.tag && t(`tag_${p.tag}`)}</p>
          <SliderNav index={index} count={slides.length} onIndex={go} />
        </div>
        <div>
          <h3 className="text-balance text-[clamp(1.875rem,3.6vw,3.25rem)] leading-[1.05] [[lang=ne]_&]:leading-[1.35]">{p.name}</h3>
          <p className="mt-4 leading-none"><span className="figure text-4xl text-brand">{money(p.price)}</span> <span className="text-soft">{t("perPairCod")}</span></p>
        </div>
        {p.colours.length > 0 && (
          <div>
            <p className="mb-3" aria-live="polite">{t("colour")}: <strong>{picked?.name}</strong>
              {picked && picked.stock > 0 && picked.stock <= 5 && <span className="text-sun-ink"> · {t("onlyLeft", { n: picked.stock })}</span>}</p>
            <Swatches p={p} picked={picked} onPick={pick} big />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
          <button type="button" disabled={!canAdd} onClick={() => picked && add(p, picked, 1)} className="btn-main min-h-14 flex-1 px-9 sm:flex-none">{canAdd ? t("addToCart") : t("soldOut")}</button>
          <Link href={`/p/${p.slug}`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand-ink hover:underline">{t("details")}<ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>
        <InspectHint />
      </div>
    </article>
  );
}
