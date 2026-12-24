import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/store/product";
import { CATEGORY, type ProductCategory } from "@/lib/shop";
import { getCatalog } from "@/lib/store";
import { getT } from "@/lib/lang-server";
import type { Key } from "@/lib/i18n";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ category: string }> };

const TITLE: Partial<Record<ProductCategory, Key>> = { ladies: "ladiesSocks", men: "mensSocks", kids: "kidsSocks" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = (await params).category as ProductCategory;
  const { t } = await getT();
  return { title: TITLE[c] ? t(TITLE[c]!) : "Socks" };
}

export default async function ShopCategory({ params }: Props) {
  const c = (await params).category as ProductCategory;
  if (!(c in CATEGORY) || c === "unisex") notFound();
  const [{ products }, { t }] = await Promise.all([getCatalog(), getT()]);
  // Socks for everyone show in every list
  const list = products.filter((p) => p.category === c || p.category === "unisex");
  return (
    <div className="shop-wrap space-y-5 pt-5 md:pt-8">
      <h1>{t(TITLE[c]!)}</h1>
      {list.length ? <ProductGrid products={list} /> : <p className="rounded-[1.25rem] bg-card p-8 text-center text-soft">{t("soonCategory")}</p>}
    </div>
  );
}
