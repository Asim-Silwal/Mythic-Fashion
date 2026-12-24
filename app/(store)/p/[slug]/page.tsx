import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/store/crumbs";
import { ProductDetail, ProductGrid } from "@/components/store/product";
import { average, ReviewList, Stars } from "@/components/store/reviews";
import { rs } from "@/lib/format";
import { ProductFeature } from "@/components/store/product-feature";
import { photoUrl } from "@/lib/shop";
import { getCatalog } from "@/lib/store";
import { getT } from "@/lib/lang-server";
import { deva } from "@/lib/i18n";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function find(slug: string) {
  const c = await getCatalog();
  return { ...c, p: c.products.find((x) => x.slug === slug) };
}

// The link preview in Messenger, Instagram and Viber: product name, price and its photo
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { p, shop } = await find((await params).slug);
  if (!p) return { title: "Not found" };
  const description = `${rs(p.price)} a pair · cash on delivery · ${shop.name}`;
  return {
    title: p.name, description,
    openGraph: { title: `${p.name} · ${rs(p.price)} a pair`, description, images: p.photos[0] ? [photoUrl(p.photos[0])] : [] },
  };
}

export default async function ProductPage({ params }: Props) {
  const [{ p, products, reviews }, { lang, t }] = await Promise.all([find((await params).slug), getT()]);
  if (!p) notFound();
  const mine = reviews.filter((r) => r.products.includes(p.id));
  const more = products.filter((x) => x.id !== p.id).slice(0, 4);
  return (
    <div className="shop-wrap space-y-20 pt-6 md:space-y-32 md:pt-10">
      <div>
        <Crumbs label={t("footerShop")} current={p.name} trail={[{ href: "/shop", name: t("allSocks") },
          ...(p.category === "ladies" || p.category === "men" ? [{ href: `/shop/${p.category}`, name: t(p.category) }] : [])]} />
        <ProductDetail p={p} />
      </div>
      {mine.length > 0 && (
        <section aria-labelledby="reviews">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 id="reviews" className="shop-h2">{t("reviewsTitle")}</h2>
            <p className="flex items-center gap-2 text-soft"><Stars n={average(mine)} /><span className="tabular-nums">{t("fromReviews", { avg: deva(lang, average(mine).toFixed(1)), n: mine.length, reviews: mine.length === 1 ? t("review") : t("reviewsWord") })}</span></p>
          </div>
          <ReviewList reviews={mine} lang={lang} />
        </section>
      )}
      {more.length > 0 && (
        <section aria-labelledby="more">
          <h2 id="more" className="shop-h2 mb-6">{t("alsoLike")}</h2>
          {more.length < 3 ? <div className="space-y-20">{more.map((x) => <ProductFeature key={x.id} p={x} />)}</div> : <ProductGrid products={more} />}
        </section>
      )}
    </div>
  );
}
