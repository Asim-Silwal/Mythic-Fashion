import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ProductDetail, ProductGrid } from "@/components/store/product";
import { average, ReviewList, Stars } from "@/components/store/reviews";
import { rs } from "@/lib/format";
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
    <div className="shop-wrap space-y-12 pt-5 md:pt-8">
      <div>
        <Link href="/shop" className="-ml-1 mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-soft hover:text-ink"><ChevronLeft className="size-5" aria-hidden="true" />{t("allSocks")}</Link>
        <ProductDetail p={p} />
      </div>
      {mine.length > 0 && (
        <section aria-labelledby="reviews">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 id="reviews" className="text-[1.75rem] font-bold">{t("reviewsTitle")}</h2>
            <p className="flex items-center gap-2 text-soft"><Stars n={average(mine)} /><span className="tabular-nums">{t("fromReviews", { avg: deva(lang, average(mine).toFixed(1)), n: mine.length, reviews: mine.length === 1 ? t("review") : t("reviewsWord") })}</span></p>
          </div>
          <ReviewList reviews={mine} lang={lang} />
        </section>
      )}
      {more.length > 0 && (
        <section aria-labelledby="more">
          <h2 id="more" className="mb-4 text-[1.75rem] font-bold">{t("alsoLike")}</h2>
          <ProductGrid products={more} />
        </section>
      )}
    </div>
  );
}
