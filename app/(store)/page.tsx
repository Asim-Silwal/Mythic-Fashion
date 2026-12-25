import Link from "next/link";
import { ArrowRight, Banknote, PackageCheck, RefreshCw, Truck } from "lucide-react";
import { Deals } from "@/components/store/deals";
import { Faq } from "@/components/store/faq";
import { Hero } from "@/components/store/hero";
import { PairBuilder } from "@/components/store/pair-builder";
import { ProductFeature } from "@/components/store/product-feature";
import { ProductTabs } from "@/components/store/product-tabs";
import { average, ReviewList, Stars } from "@/components/store/reviews";
import { getT } from "@/lib/lang-server";
import { deva } from "@/lib/i18n";
import { photoUrl } from "@/lib/shop";
import { getCatalog, inStock } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function ShopHome() {
  const [{ shop, slides, products, reviews, deals }, { lang, t, money }] = await Promise.all([getCatalog(), getT()]);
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
  const faq = [
    [t("faqPay"), t("faqPayText")], [t("faqTime"), t("faqTimeText")],
    [t("faqCost"), t("faqCostText", { min: money(shop.free_delivery_min) })], [t("faqSwap"), t("faqSwapText")],
  ] as const;
  // One door per category, wearing the photo of its first product
  const doors = ([["ladies", t("shopLadies")], ["men", t("shopMen")]] as const)
    .flatMap(([c, label]) => { const photo = products.find((p) => p.category === c && p.photos[0])?.photos[0]; return photo ? [{ c, label, photo }] : []; });
  // A few socks each get a whole band; a bigger shop gets the grid with filters
  const featured = products.length > 0 && products.length <= 4;
  const buildable = products.filter(inStock);
  // Enough of the cheapest sock to earn free delivery, so any mix of this many pairs does too
  const size = pairs && pairs >= 2 && pairs <= 12 ? pairs : null;
  return (
    <>
      <Hero cutouts={[shop.hero_image, ...slides.map((s) => s.photo)].filter((x): x is string => !!x)} photo={standIn} headline={lang === "en" ? shop.intro_headline : ""} line={lang === "en" ? shop.intro_line : ""}
        from={from} freeMin={shop.free_delivery_min} categories={{ ladies: products.some((p) => p.category === "ladies"), men: products.some((p) => p.category === "men") }} />

      <div className="over-stage">
      {deals.length > 0 && <Deals deals={deals} />}

      <section aria-labelledby="socks" className="shop-wrap shop-gap">
        <div className="mb-10 flex items-end justify-between gap-6 md:mb-16">
          <div><h2 id="socks" className="shop-h2">{t("winterSocks")}</h2><p className="mt-3 text-soft">{t("tapHint")}</p></div>
          <Link href="/shop" className="link hidden min-h-11 shrink-0 items-center sm:inline-flex">{t("seeAll")}</Link>
        </div>
        {featured
          ? <div className="space-y-6 md:space-y-10">{products.map((p, i) => <ProductFeature key={p.id} p={p} flip={i % 2 === 1} />)}</div>
          : products.length ? <ProductTabs products={products} /> : <p className="py-10 text-center text-lg text-soft">{t("comingSoon")}</p>}
      </section>

      {size && buildable.length > 0 && <PairBuilder products={buildable} size={size} />}

      {doors.length === 2 && (
        <nav aria-label={t("footerShop")} className="shop-wrap shop-gap grid gap-10 sm:grid-cols-[1.45fr_1fr] sm:items-end sm:gap-6 md:gap-10">
          {doors.map(({ c, label, photo }, i) => (
            <Link key={c} href={`/shop/${c}`} className="group block">
              <span className={`block overflow-hidden rounded-sm bg-sunken ${i ? "aspect-[4/5]" : "aspect-[5/4]"}`}><img src={photoUrl(photo)} alt="" loading="lazy" className="settle size-full object-cover" /></span>
              <span className="figure mt-4 inline-flex items-center gap-3 text-2xl group-hover:underline group-hover:underline-offset-4 md:text-4xl">{label}<ArrowRight className="size-6" aria-hidden="true" /></span>
            </Link>
          ))}
        </nav>
      )}

      {reviews.length > 0 && (
        <section aria-labelledby="say" className="shop-wrap shop-gap grid gap-10 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-20">
          <div>
            <h2 id="say" className="shop-h2">{t("customersSay")}</h2>
            <p className="figure mt-6 text-6xl text-brand">{deva(lang, avg.toFixed(1))}</p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-soft"><Stars n={avg} /><span className="tabular-nums">
              {t("fromReviews", { avg: deva(lang, avg.toFixed(1)), n: reviews.length, reviews: reviews.length === 1 ? t("review") : t("reviewsWord") })}</span></p>
            <p className="mt-3 text-sm text-soft">{t("reviewsReal")}</p>
          </div>
          <ReviewList reviews={reviews.slice(0, 6)} lang={lang} />
        </section>
      )}

      <section aria-labelledby="how" className="shop-wrap shop-gap grid gap-12 lg:grid-cols-2 lg:gap-24">
        <div>
          <h2 id="how" className="shop-h2">{t("how")}</h2>
          <ol className="mt-8 md:mt-10">
            {([[t("how1"), t("how1Text")], [t("how2"), t("how2Text")], [t("how3"), t("how3Text")]] as const).map(([title, d], i) => (
              <li key={title} className="flex gap-6 border-t border-line py-6 md:gap-10">
                <span className="figure w-8 shrink-0 text-4xl leading-none text-brand">{deva(lang, String(i + 1))}</span>
                <span><strong className="block text-lg">{title}</strong><span className="mt-0.5 block text-soft">{d}</span></span>
              </li>
            ))}
          </ol>
        </div>
        <ul data-snow aria-label={t("why")} className="grid grid-cols-2 content-center gap-x-8 gap-y-10 self-stretch rounded-sm bg-brand-soft p-6 py-10 md:gap-y-14 md:p-12">
          {why.map(({ icon: Icon, title, text }) => (
            <li key={title}><Icon className="size-7 text-brand-ink" aria-hidden="true" /><strong className="figure mt-4 block whitespace-normal text-xl leading-tight md:text-2xl">{title}</strong><span className="mt-1.5 block text-soft">{text}</span></li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="faq" className="shop-wrap shop-gap grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-20">
        <h2 id="faq" className="shop-h2">{t("faq")}</h2>
        <Faq items={faq} />
      </section>
      </div>
    </>
  );
}
