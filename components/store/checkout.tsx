"use client";

import { Banknote, Loader2, ShoppingBag, Tag, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { checkCode, placeOrder } from "@/app/(store)/checkout/actions";
import { AreaField } from "@/components/area-field";
import { uuid } from "@/lib/format";
import { photoUrl } from "@/lib/shop";
import { freeGap, useCart } from "./cart";
import { useT } from "./lang";

type Delivery = { state: "none" } | { state: "loading" } | { state: "error"; message: string }
  | { state: "ok"; valley: boolean; rate: number | null; area: string; branch: string };

const field = "field";

export function Checkout({ phone }: { phone: string }) {
  const { lines, pairs, subtotal, freeMin, clear, ready } = useCart();
  const { t, money, num } = useT();
  const router = useRouter();
  const [area, setArea] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<Delivery>({ state: "none" });
  const [error, setError] = useState("");
  const [sending, start] = useTransition();
  const [code, setCode] = useState<{ code: string; discount: number } | null>(null);
  const [codeText, setCodeText] = useState("");
  const [codeMsg, setCodeMsg] = useState("");
  const [checking, startCheck] = useTransition();

  function applyCode() {
    setCodeMsg("");
    startCheck(async () => {
      const r = await checkCode(codeText, subtotal);
      if (r.message) { setCode(null); setCodeMsg(r.message); } else { setCode({ code: r.code, discount: r.discount }); setCodeText(""); }
    });
  }
  // One id per attempt, kept until it succeeds, so a double tap or a retry never orders twice
  const id = useRef("");

  async function pickArea(v: string | null) {
    setArea(v);
    if (!v) return setDelivery({ state: "none" });
    setDelivery({ state: "loading" });
    try {
      const r = await fetch(`/api/shop/delivery?area=${encodeURIComponent(v)}`);
      const j = await r.json();
      setDelivery(r.ok ? { state: "ok", ...j } : { state: "error", message: j.error ?? "Could not check delivery" });
    } catch { setDelivery({ state: "error", message: "Could not check delivery. Check your connection." }); }
  }

  // A code is checked again against the current cart; if the cart changed below its minimum, it is dropped at order time
  const off = code ? Math.min(code.discount, subtotal) : 0;
  const free = delivery.state === "ok" && delivery.valley && subtotal - off >= freeMin;
  const charge = delivery.state === "ok" && !free ? delivery.rate : null;
  const total = subtotal - off + (charge ?? 0);
  const canPlace = delivery.state === "ok" && (free || charge !== null) && lines.length > 0;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    if (!area) return setError(t("chooseAreaError"));
    const f = new FormData(e.currentTarget);
    id.current ||= uuid();
    setError("");
    start(async () => {
      const r = await placeOrder({
        id: id.current, name: String(f.get("name") ?? ""), phone: String(f.get("phone") ?? ""), area,
        address: String(f.get("address") ?? ""), note: String(f.get("note") ?? ""),
        lines: lines.map((l) => ({ p: l.product.id, c: l.colour.id, q: l.qty })), code: code?.code ?? "",
      });
      if (r.error || !r.token) { setError(r.error ?? "Could not place the order. Please try again."); return; }
      clear();
      router.replace(`/track/${r.token}?placed=1`);
    });
  }

  if (!ready) return <div className="h-96 rounded-[1.25rem] bg-card" aria-label={t("loadingCart")} />;
  if (!lines.length) return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-[1.25rem] bg-card px-6 py-12 text-center shadow-[var(--shadow)]">
      <span className="grid size-14 place-items-center rounded-full bg-brand-soft text-brand-ink"><ShoppingBag className="size-7" aria-hidden="true" /></span>
      <p className="text-soft">{t("emptyCheckout")}</p>
      <Link href="/shop" className="btn-main">{t("shopSocks")}</Link>
    </div>
  );

  const gap = freeGap(subtotal - off, freeMin);
  const deliveryText = delivery.state === "none" ? <span className="text-soft">{t("chooseArea")}</span>
    : delivery.state === "loading" ? <span className="text-soft">{t("checking")}</span>
    : delivery.state === "error" ? <span className="text-bad">{t("notAvailable")}</span>
    : free ? <span className="font-semibold text-good">{t("free")}</span>
    : charge === null ? <span className="text-bad">{t("notAvailable")}</span> : money(charge);

  return (
    <form onSubmit={submit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8">
      <section aria-labelledby="who" className="space-y-5 rounded-[1.25rem] bg-card p-5 shadow-[var(--shadow)] md:p-6">
        <h2 id="who" className="text-xl">{t("where")}</h2>
        <label className="block"><span className="label">{t("yourName")}</span>
          <input name="name" className={field} autoComplete="name" required minLength={2} maxLength={80} /></label>
        <label className="block"><span className="label">{t("mobile")}</span>
          <input name="phone" className={field} type="tel" inputMode="numeric" autoComplete="tel" required placeholder="98XXXXXXXX" maxLength={16} />
          <span className="mt-1.5 block text-sm text-soft">{t("riderCalls")}</span></label>
        <AreaField label={t("area")} source="/api/shop/branches" onPick={pickArea}
          status={delivery.state === "error" ? <span className="text-bad">{delivery.message}</span>
            : delivery.state === "ok" ? (delivery.valley ? t("inValley") : t("outValley"))
            : t("areaHint")} />
        <label className="block"><span className="label">{t("house")}</span>
          <input name="address" className={field} autoComplete="street-address" required minLength={3} maxLength={200} placeholder={t("housePh")} /></label>
        <details className="group">
          <summary className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-ink">{t("addNote")}</summary>
          <textarea name="note" rows={2} maxLength={300} className={`${field} mt-1 py-3`} placeholder={t("notePh")} />
        </details>
      </section>

      <section aria-labelledby="summary" className="space-y-4 rounded-[1.25rem] bg-card p-5 shadow-[var(--shadow)] md:p-6 lg:sticky lg:top-24">
        <h2 id="summary" className="text-xl">{t("yourOrder")}</h2>
        <ul className="space-y-3">
          {lines.map((l) => {
            const photo = l.colour.photo ?? l.product.photos[0];
            return (
              <li key={l.key} className="flex items-center gap-3">
                {photo && <img src={photoUrl(photo)} alt="" className="size-12 shrink-0 rounded-xl object-cover" />}
                <span className="min-w-0 flex-1 text-sm"><span className="block font-semibold leading-snug">{l.product.name}</span>
                  <span className="text-soft">{l.colour.name} · {num(l.qty)} × {money(l.product.price)}</span></span>
                <span className="money text-sm font-semibold">{money(l.qty * l.product.price)}</span>
              </li>
            );
          })}
        </ul>
        <dl className="space-y-1.5 border-t border-line pt-3 text-[0.9375rem]">
          <div className="flex justify-between"><dt className="text-soft">{num(pairs)} {pairs === 1 ? t("pair") : t("pairs")}</dt><dd className="money">{money(subtotal)}</dd></div>
          {code && <div className="flex justify-between text-good"><dt className="flex items-center gap-1.5"><Tag className="size-4" aria-hidden="true" />{code.code}
            <button type="button" onClick={() => setCode(null)} aria-label={t("removeCode", { code: code.code })} className="grid size-8 place-items-center rounded-full text-soft hover:bg-sunken"><X className="size-4" aria-hidden="true" /></button></dt>
            <dd className="money font-semibold">−{money(off)}</dd></div>}
          <div className="flex justify-between"><dt className="text-soft">{t("deliveryTitle")}</dt><dd className="money">{deliveryText}</dd></div>
          <div className="flex items-end justify-between border-t border-line pt-3"><dt className="font-semibold">{t("payOnDelivery")}</dt>
            <dd className="figure text-[2rem]">{delivery.state === "ok" && (free || charge !== null) ? money(total) : money(subtotal - off)}</dd></div>
        </dl>
        {!code && (
          <details className="group" open={!!codeMsg}>
            <summary className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-ink"><Tag className="size-4" aria-hidden="true" />{t("haveCode")}</summary>
            <div className="mt-1 flex gap-2">
              <label className="min-w-0 flex-1"><span className="sr-only">{t("codeLabel")}</span>
                <input value={codeText} onChange={(e) => setCodeText(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCode(); } }}
                  className="field font-mono uppercase tracking-wide" placeholder="WINTER50" autoCapitalize="characters" autoComplete="off" maxLength={20} /></label>
              <button type="button" onClick={applyCode} disabled={checking || !codeText.trim()} className="btn-plain shrink-0 px-4">{checking ? t("applying") : t("apply")}</button>
            </div>
            {codeMsg && <p role="alert" className="mt-2 text-sm font-medium text-bad">{codeMsg}</p>}
          </details>
        )}
        {gap !== null && (delivery.state !== "ok" || delivery.valley) && (
          <p className="rounded-xl bg-brand-soft px-3.5 py-3 text-sm font-semibold text-brand-ink">{t("addForFree", { gap: money(gap) })} <Link href="/shop" className="underline underline-offset-2">{t("addSocks")}</Link></p>
        )}
        <p className="flex items-center gap-2 text-sm text-soft"><Banknote className="size-5 shrink-0 text-brand-ink" aria-hidden="true" />{t("codNote")}</p>
        {error && <p role="alert" className="rounded-xl bg-bad-soft px-3.5 py-3 text-sm font-medium text-bad">{error}</p>}
        <button className="btn-sun min-h-14 w-full text-lg" disabled={sending || !canPlace}>
          {sending ? <><Loader2 className="size-5 animate-spin" aria-hidden="true" />{t("placing")}</> : t("placeOrder")}
        </button>
        {!canPlace && delivery.state !== "loading" && <p className="text-center text-sm text-soft">{delivery.state === "ok" ? t("notOnline") : t("chooseToSee")}</p>}
        {delivery.state === "ok" && charge === null && !free && phone && <a href={`tel:${phone}`} className="btn-plain w-full">{t("callToOrder", { phone })}</a>}
      </section>
    </form>
  );
}
