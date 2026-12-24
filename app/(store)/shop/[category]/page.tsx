import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductTabs } from "@/components/store/product-tabs";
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
    <div className="shop-wrap pt-12 md:pt-20">
      <h1 className="shop-h2 mb-8 md:mb-12">{t(TITLE[c]!)}</h1>
      {list.length ? <ProductTabs products={list} sortable /> : <p className="rounded-2xl border border-line bg-card p-8 text-center text-soft">{t("soonCategory")}</p>}
    </div>
  );
}
