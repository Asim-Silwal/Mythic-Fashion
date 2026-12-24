import { ProductTabs } from "@/components/store/product-tabs";
import { getCatalog } from "@/lib/store";
import { getT } from "@/lib/lang-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "All socks" };

export default async function ShopAll() {
  const [{ products }, { t }] = await Promise.all([getCatalog(), getT()]);
  return (
    <div className="shop-wrap pt-12 md:pt-20">
      <h1 className="shop-h2 mb-8 md:mb-12">{t("allSocks")}</h1>
      {products.length ? <ProductTabs products={products} sortable /> : <p className="rounded-2xl border border-line bg-card p-8 text-center text-soft">{t("soonCategory")}</p>}
    </div>
  );
}
