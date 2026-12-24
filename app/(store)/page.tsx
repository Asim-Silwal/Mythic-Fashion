import Link from "next/link";
import { Banknote, RefreshCw, Truck, PackageCheck } from "lucide-react";
import { Hero } from "@/components/store/hero";
import { ProductGrid } from "@/components/store/product";
import { average, ReviewList, Stars } from "@/components/store/reviews";
import { getT } from "@/lib/lang-server";
import { deva } from "@/lib/i18n";
import { getCatalog } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function ShopHome() {
  const [{ shop, slides, products, reviews }, { lang, t, money }] = await Promise.all([getCatalog(), getT()]);
  const prices = products.map((p) => p.price).filter((n) => n > 0);
  const from = prices.length ? Math.min(...prices) : null;
  const pairs = from ? Math.ceil(shop.free_delivery_min / from) : null;
  const why = [
    { icon: Banknote, title: t("whyCod"), text: t("whyCodText") },
    { icon: Truck, title: t("whyNepal"), text: t("whyNepalText") },
    { icon: RefreshCw, title: t("whyExchange"), text: t("whyExchangeText") },
    { icon: PackageCheck, title: t("whyOrders"), text: t("whyOrdersText") },
  ];
  const avg = average(reviews);
  // The owner's cut-out sock floats over the giant word; until there is one, a product photo stands in, framed
  const standIn = products.find((p) => p.photos[0])?.photos[0] ?? slides[0]?.photo ?? null;
  return (
    <div className="space-y-12 md:space-y-16">
      <Hero cutouts={[shop.hero_image, ...slides.map((s) => s.photo)].filter((x): x is string => !!x)} photo={standIn} headline={lang === "en" ? shop.intro_headline : ""} line={lang === "en" ? shop.intro_line : ""} />
      <div className="shop-wrap space-y-12 md:space-y-16">
      <div className="space-y-4">
        <ul data-snow aria-label={t("why")} className="grid grid-cols-2 gap-px overflow-hidden rounded-[1.25rem] bg-line shadow-[var(--shadow)] md:grid-cols-4">
          {why.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 bg-card p-4">
              <Icon className="mt-0.5 size-5 shrink-0 text-brand-ink" aria-hidden="true" />
              <span><strong className="block leading-snug">{title}</strong><span className="text-sm text-soft">{text}</span></span>
            </li>
          ))}
        </ul>
      </div>

      <section aria-labelledby="socks">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div><h2 id="socks" className="text-[2rem] font-bold tracking-[-0.02em]">{t("winterSocks")}</h2>
            <p className="text-soft">{t("tapHint")}</p></div>
          <Link href="/shop" className="link hidden min-h-11 items-center sm:inline-flex">{t("seeAll")}</Link>
        </div>
        {products.length
          ? <ProductGrid products={products} />
          : <p className="rounded-[1.25rem] bg-card p-8 text-center text-soft">{t("comingSoon")}</p>}
      </section>

      {pairs && (
        <section data-snow className="flex flex-col items-start gap-4 rounded-[1.75rem] bg-sun-soft p-6 md:flex-row md:items-center md:justify-between md:p-9">
          <div><h2 className="text-[1.75rem] font-bold text-on-sun">{t("bannerTitle", { n: pairs })}</h2>
            <p className="mt-1 text-sun-ink">{t("bannerText", { min: money(shop.free_delivery_min) })}</p></div>
          <Link href="/shop" className="btn-main shrink-0 px-6">{t("bannerButton", { n: pairs })}</Link>
        </section>
      )}

      {reviews.length > 0 && (
        <section aria-labelledby="say">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <h2 id="say" className="text-[2rem] font-bold tracking-[-0.02em]">{t("customersSay")}</h2>
            <p className="flex items-center gap-2 text-soft"><Stars n={avg} /><span className="tabular-nums">
              {t("fromReviews", { avg: deva(lang, avg.toFixed(1)), n: reviews.length, reviews: reviews.length === 1 ? t("review") : t("reviewsWord") })}</span></p>
          </div>
          <ReviewList reviews={reviews.slice(0, 6)} lang={lang} />
        </section>
      )}

      <section aria-labelledby="how">
        <h2 id="how" className="mb-5 text-[2rem] font-bold tracking-[-0.02em]">{t("how")}</h2>
        <ol data-snow className="divide-y divide-sunken rounded-[1.25rem] bg-card shadow-[var(--shadow)] md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
          {([[t("how1"), t("how1Text")], [t("how2"), t("how2Text")], [t("how3"), t("how3Text")]] as const).map(([title, d], i) => (
            <li key={title} className="flex gap-4 p-5 md:p-6">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold tabular-nums text-brand-ink">{deva(lang, String(i + 1))}</span>
              <span><span className="block font-semibold">{title}</span><span className="text-sm text-soft">{d}</span></span>
            </li>
          ))}
        </ol>
      </section>
      </div>
    </div>
  );
}
