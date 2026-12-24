import { Checkout } from "@/components/store/checkout";
import { getCatalog } from "@/lib/store";
import { getT } from "@/lib/lang-server";

export const metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const [{ shop }, { t }] = await Promise.all([getCatalog(), getT()]);
  return (
    <div className="shop-wrap space-y-5 pt-8 md:pt-12">
      <h1 className="shop-h2">{t("checkout")}</h1>
      <Checkout phone={shop.phone} />
    </div>
  );
}
