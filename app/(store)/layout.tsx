import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Snow, SnowToggle } from "@/components/store/snow";
import { CartButton, CartProvider } from "@/components/store/cart";
import { LangProvider, LangSwitch } from "@/components/store/lang";
import { ShopNav } from "@/components/store/shop-nav";
import { getT } from "@/lib/lang-server";
import { getCatalog } from "@/lib/store";

export async function generateMetadata(): Promise<Metadata> {
  const { shop } = await getCatalog();
  const name = shop.name || "Mythic Essentials";
  return {
    title: { absolute: `${name} · Winter socks, cash on delivery in Nepal`, template: `%s · ${name}` },
    description: "Soft winter socks in many colours. Order online, pay cash on delivery anywhere in Nepal.",
    robots: { index: true, follow: true },
  };
}

// The shop always uses the light look, whatever the owner chose for the app
export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [{ shop, products }, { lang, t, money }] = await Promise.all([getCatalog(), getT()]);
  const name = shop.name || "Mythic Essentials";
  const nav = [{ href: "/shop", label: t("shopAll") }, { href: "/shop/ladies", label: t("ladies") }, { href: "/shop/men", label: t("men") }];
  return (
    <div data-theme="light" data-shop lang={lang} className="flex min-h-dvh flex-col bg-paper text-ink" style={{ colorScheme: "light" }}>
      <LangProvider lang={lang}>
      <CartProvider products={products} freeMin={shop.free_delivery_min}>
        <header className="sticky top-0 z-30 bg-paper text-ink">
          <div className="shop-wrap grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 md:h-20 md:grid-cols-[1fr_auto_1fr]">
            <ShopNav links={nav} className="hidden gap-8 md:flex" />
            <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label={t("home", { name })}>
              <img src="/brand/mark.png" width={36} height={36} alt="" className="size-9 shrink-0 rounded-lg" />
              <span className="font-mark truncate text-lg font-bold tracking-[-0.02em] md:text-[1.375rem]">{name}</span>
            </Link>
            <div className="flex items-center justify-end gap-2"><LangSwitch /><CartButton /></div>
          </div>
          <ShopNav links={nav} className="shop-wrap flex gap-7 pb-1 md:hidden" />
        </header>
        {/* Pages centre themselves in .shop-wrap, so the home page photo can run edge to edge */}
        <main className="w-full flex-1 overflow-x-clip">{children}</main>
        <footer data-snow className="mt-24 bg-hero text-hero-soft md:mt-36">
          <div className="shop-wrap grid grid-cols-2 gap-x-6 gap-y-10 pb-24 pt-14 md:gap-x-10 md:pb-20 md:pt-20 lg:grid-cols-[1.6fr_1fr_1.4fr_1fr]">
            <div className="col-span-2 lg:col-span-1">
              <p className="font-mark text-2xl font-bold tracking-[-0.02em] text-on-hero">{name}</p>
              <p className="mt-3 max-w-xs">{t("topBar", { min: money(shop.free_delivery_min) })}</p>
            </div>
            <nav aria-label={t("footerShop")} className="flex flex-col">
              <h2 className="mb-1 text-base text-on-hero">{t("footerShop")}</h2>
              {nav.map(({ href, label }) => <Link key={href} href={href} className="inline-flex min-h-11 items-center self-start hover:text-on-hero">{label}</Link>)}</nav>
            <div className="flex flex-col">
              <h2 className="mb-1 text-base text-on-hero">{t("footerHelp")}</h2>
              <p className="py-2.5">{t("codAllNepal")}</p>
              <p className="py-2.5">{t("days")}</p>
              {shop.snow_on && <SnowToggle />}</div>
            <div className="flex flex-col">
              <h2 className="mb-1 text-base text-on-hero">{t("footerContact")}</h2>
              {shop.address && <p className="py-2.5">{shop.address}</p>}
              {shop.phone && <a href={`tel:${shop.phone}`} className="inline-flex min-h-11 items-center self-start hover:text-on-hero">{t("call", { phone: shop.phone })}</a>}
              {shop.messenger_url && <a href={shop.messenger_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center self-start hover:text-on-hero">{t("messageUs")}</a>}</div>
          </div>
        </footer>
        {shop.messenger_url && (
          <a href={shop.messenger_url} target="_blank" rel="noopener noreferrer" aria-label={t("messageUsAria")}
            className="press fixed bottom-5 right-5 z-30 flex size-14 items-center justify-center rounded-full border-2 border-on-hero bg-brand text-on-brand shadow-[var(--lg-shadow)] md:bottom-8 md:right-8 md:h-14 md:w-auto md:gap-2 md:px-5 md:font-semibold">
            <MessageCircle className="size-6" aria-hidden="true" /><span className="hidden md:inline">{t("messageUs")}</span>
          </a>
        )}
        <Snow enabled={shop.snow_on} />
      </CartProvider>
      </LangProvider>
    </div>
  );
}
