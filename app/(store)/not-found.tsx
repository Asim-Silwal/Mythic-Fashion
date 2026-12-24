import Link from "next/link";
import { LostPage } from "@/components/store/figures";
import { getT } from "@/lib/lang-server";

export default async function ShopNotFound() {
  const { t } = await getT();
  return (
    <div className="shop-wrap flex flex-col items-center pt-10 text-center md:pt-16">
      <div className="figure-line w-56" aria-hidden="true"><LostPage tabIndex={-1} /></div>
      <h1>{t("lostTitle")}</h1>
      <p className="mt-2 max-w-sm text-soft">{t("lostText")}</p>
      <Link href="/shop" className="btn-main mt-6">{t("shopSocks")}</Link>
    </div>
  );
}
