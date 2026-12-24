import type { Metadata } from "next";
import Link from "next/link";
import { Eye, MessageCircle } from "lucide-react";
import { Snow, SnowToggle } from "@/components/store/snow";
import { CartButton, CartProvider } from "@/components/store/cart";
import { LangProvider, LangSwitch } from "@/components/store/lang";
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
  const [{ shop, products, preview }, { lang, t, money }] = await Promise.all([getCatalog(), getT()]);
  const name = shop.name || "Mythic Essentials";
  const nav = [["/shop", t("shopAll")], ["/shop/ladies", t("ladies")], ["/shop/men", t("men")]] as const;
  return (
    <div data-theme="light" data-shop lang={lang} className="flex min-h-dvh flex-col bg-paper text-ink" style={{ colorScheme: "light" }}>
      <LangProvider lang={lang}>
      <CartProvider products={products} freeMin={shop.free_delivery_min}>
        {preview && (
          <p className="flex items-center justify-center gap-2 bg-sun-soft px-4 py-2 text-center text-sm text-sun-ink">
            <Eye className="size-4 shrink-0" aria-hidden="true" />
            <span><span className="hidden sm:inline">{t("preview")} </span><span className="sm:hidden">{t("previewShort")} </span><Link href="/app/products" className="font-semibold underline underline-offset-2">{t("manageProducts")}</Link></span>
          </p>
        )}
        <p className="bg-sun px-4 py-2 text-center text-sm font-semibold text-on-sun">
          <span className="sm:hidden">{t("topBarShort", { min: money(shop.free_delivery_min) })}</span>
          <span className="hidden sm:inline">{t("topBar", { min: money(shop.free_delivery_min) })} <span aria-hidden="true" className="mx-1.5 text-sun-ink">/</span> {t("topBarCod")}</span>
        </p>
        <header className="sticky top-0 z-30 bg-hero text-on-hero">
          <div className="relative mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 md:h-20 md:gap-6 md:px-8">
            <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label={t("home", { name })}>
              <img src="/brand/mark.png" width={36} height={36} alt="" className="size-9 shrink-0 rounded-lg" />
              <span className="font-mark truncate text-xl font-bold tracking-[-0.02em] text-on-hero">{name}</span>
            </Link>
            <nav aria-label="Shop" className="absolute left-1/2 hidden -translate-x-1/2 gap-1 rounded-full bg-on-hero p-1.5 md:flex">
              {nav.map(([href, label]) => <Link key={href} href={href} className="rounded-full px-5 py-2 font-semibold text-hero transition-colors hover:bg-brand-soft">{label}</Link>)}
            </nav>
            <div className="ml-auto flex items-center gap-2 text-ink"><LangSwitch /><CartButton /></div>
          </div>
          <nav aria-label="Shop" className="chips mx-auto max-w-6xl px-4 pb-2.5 text-ink md:hidden">
            {nav.map(([href, label]) => <Link key={href} href={href} className="chip min-h-10">{label}</Link>)}
          </nav>
        </header>
        {/* Pages centre themselves in .shop-wrap, so the home page photo can run edge to edge */}
        <main className="w-full flex-1 pb-16">{children}</main>
        <footer data-snow className="bg-hero text-hero-soft">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-[2fr_1fr_1fr] md:px-8">
            <div>
              <p className="font-mark text-2xl font-bold text-on-hero">{name}</p>
              <p className="mt-2">{[shop.address, shop.phone].filter(Boolean).join(" · ")}</p>
              {shop.phone && <a href={`tel:${shop.phone}`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-on-hero underline underline-offset-4">{t("call", { phone: shop.phone })}</a>}
            </div>
            <div className="flex flex-col"><p className="mb-1 font-semibold text-on-hero">{t("footerShop")}</p>
              {nav.map(([href, label]) => <Link key={href} href={href} className="inline-flex min-h-11 items-center hover:text-on-hero">{label}</Link>)}</div>
            <div className="flex flex-col"><p className="mb-1 font-semibold text-on-hero">{t("footerHelp")}</p>
              <p className="py-2.5">{t("codAllNepal")}</p>
              <p className="py-2.5">{t("days")}</p>
              {shop.snow_on && <SnowToggle />}</div>
          </div>
        </footer>
        {shop.messenger_url && (
          <a href={shop.messenger_url} target="_blank" rel="noopener noreferrer" aria-label={t("messageUsAria")}
            className="press fixed bottom-5 right-5 z-30 flex size-14 items-center justify-center rounded-full bg-brand text-on-brand shadow-[var(--lg-shadow)] md:bottom-8 md:right-8 md:h-14 md:w-auto md:gap-2 md:px-5 md:font-semibold">
            <MessageCircle className="size-6" aria-hidden="true" /><span className="hidden md:inline">{t("messageUs")}</span>
          </a>
        )}
        <Snow enabled={shop.snow_on} />
      </CartProvider>
      </LangProvider>
    </div>
  );
}
