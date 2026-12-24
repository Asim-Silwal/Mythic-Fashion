import { ProductGrid } from "@/components/store/product";
import { getCatalog } from "@/lib/store";
import { getT } from "@/lib/lang-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "All socks" };

export default async function ShopAll() {
  const [{ products }, { t }] = await Promise.all([getCatalog(), getT()]);
  return (
    <div className="shop-wrap space-y-5 pt-5 md:pt-8">
      <h1>{t("allSocks")}</h1>
      {products.length ? <ProductGrid products={products} /> : <p className="rounded-[1.25rem] bg-card p-8 text-center text-soft">{t("soonCategory")}</p>}
    </div>
  );
}
