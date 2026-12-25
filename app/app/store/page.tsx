import Link from "next/link";
import { ChevronDown, ExternalLink, MessageCircle, Snowflake, Star, Trash2 } from "lucide-react";
import { addCode, decideReview, heroPhoto, removeCode, removeSlide, saveExtras, saveIntro, addSlide, showCode, toggleCode } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { PhotoButton } from "@/components/photo-button";
import { SectionHead } from "@/components/section-tabs";
import { Field, Rupees } from "@/components/ui";
import { rs } from "@/lib/format";
import { photoUrl } from "@/lib/shop";
import type { Slide } from "@/lib/store";
import { db, load } from "@/lib/supabase";

export const metadata = { title: "Website" };

type Row = Slide & { sort: number };
type Code = { id: string; code: string; kind: "amount" | "percent"; value: number; min_order: number; max_uses: number | null; uses: number; ends_on: string | null; active: boolean; on_website: boolean };
type Review = { id: string; first_name: string; area: string; rating: number; body: string; photo: string | null; status: "pending" | "approved" | "hidden"; created_at: string; order_id: string };

const codeText = (c: Code) => `${c.kind === "amount" ? `${rs(c.value)} off` : `${c.value}% off`}${c.min_order ? ` orders of ${rs(c.min_order)}+` : ""}`;

function Stars({ n }: { n: number }) {
  return <span className="inline-flex text-[var(--viz-ads)]" aria-label={`${n} out of 5 stars`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} className="size-4" fill={i <= n ? "currentColor" : "none"} aria-hidden="true" />)}</span>;
}

export default async function Store() {
  const d = await db();
  const [slides, shop, codes, reviews] = await Promise.all([
    load<Row[]>(d.from("hero_slides").select("*").order("sort").order("created_at")),
    load<{ id: string; snow_on: boolean; messenger_url: string; intro_headline: string; intro_line: string; hero_image: string | null }>(d.from("businesses").select("id, snow_on, messenger_url, intro_headline, intro_line, hero_image").single()),
    load<Code[]>(d.from("discount_codes").select("*").order("active", { ascending: false }).order("created_at", { ascending: false })),
    load<Review[]>(d.from("reviews").select("*").order("created_at", { ascending: false }).limit(100)),
  ]);
  const waiting = reviews.filter((r) => r.status === "pending"), decided = reviews.filter((r) => r.status !== "pending");

  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Settings" current="/app/store"><Link href="/" target="_blank" className="btn-plain"><ExternalLink className="size-5" aria-hidden="true" />Open website</Link></SectionHead>

      <div className="grid gap-4 md:gap-6 xl:grid-cols-2 xl:items-start">
      <section className="card space-y-4">
        <div><h2>Shop intro</h2>
          <p className="text-sm text-soft">The top of the website: the giant word MOJA on pine green, with your hero photo floating over it, your headline and the shop buttons.</p></div>
        <div className="space-y-3">
          <h3 className="font-semibold">Hero photo</h3>
          {shop.hero_image
            ? <img src={photoUrl(shop.hero_image)} alt="Your hero photo" className="mx-auto max-h-72 w-auto rounded-2xl bg-hero object-contain p-4" />
            : <p className="rounded-xl bg-sunken px-3.5 py-3 text-sm text-soft">No hero photo yet, so the website shows one of your product photos in a frame for now.</p>}
          <PhotoButton action={heroPhoto} fields={{ business: shop.id }} max={1600} className="btn-main w-full">{shop.hero_image ? "Change hero photo" : "Add your hero photo"}</PhotoButton>
          <p className="text-sm text-soft">Best: a cut-out PNG of one sock or a pair with a see-through background (no box around it), taller than it is wide, at least 1200 px tall.</p>
          {shop.hero_image && <ActionForm action={heroPhoto} hidden={{ business: shop.id, do: "remove" }} className="" submitClass="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-1 text-sm font-semibold text-bad"
            submit={<><Trash2 className="size-4" aria-hidden="true" />Remove hero photo</>}
            confirm={{ title: "Remove the hero photo?", body: "The website goes back to one of your product photos until you add another.", yes: "Remove" }} />}
        </div>
        <ActionForm action={saveIntro} hidden={{ business: shop.id }} submit="Save intro" key={`${shop.intro_headline}-${shop.intro_line}`}>
          <Field label="Headline" name="intro_headline" defaultValue={shop.intro_headline} maxLength={80} placeholder="Warm socks for every winter day"
            hint="Leave empty to use the one shown here. When a visitor picks नेपाली, the Nepali headline shows instead." />
          <label className="block"><span className="label">Line under it</span>
            <textarea name="intro_line" defaultValue={shop.intro_line} rows={2} maxLength={160} className="field py-3"
              placeholder="Ladies and men’s socks in many colours, sold by the pair. Delivered all over Nepal, and you pay cash when they arrive." /></label>
        </ActionForm>
        <div className="space-y-3 border-t border-line pt-4">
          <div><h3 className="font-semibold">Extra photos</h3>
            <p className="text-sm text-soft">More cut-out PNGs (see-through background) that take turns with the hero photo, fading one into the next every 3 seconds.</p></div>
          {slides.length > 0 && (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {slides.map((s) => (
                <li key={s.id} className="space-y-2">
                  <img src={photoUrl(s.photo)} alt="" className="aspect-[3/4] w-full rounded-xl object-cover" />
                  <ActionForm action={removeSlide} hidden={{ slide: s.id }} className="" submitClass="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-1 text-sm font-semibold text-bad"
                    submit={<><Trash2 className="size-4" aria-hidden="true" />Remove</>}
                    confirm={{ title: "Remove this photo?", body: "It is deleted from the shop.", yes: "Remove" }} />
                </li>
              ))}
            </ul>
          )}
          {slides.length < 4 && <PhotoButton action={addSlide} max={1600} className="btn-plain w-full">Add a photo</PhotoButton>}
        </div>
      </section>

      <div className="min-w-0 space-y-4 md:space-y-6">
      <section id="reviews" className="card space-y-4">
        <div><h2>Reviews</h2><p className="text-sm text-soft">Customers can rate their order on their tracking page once it is delivered. Nothing shows on the website until you choose Show.</p></div>
        {waiting.length === 0 && <p className="rounded-xl bg-sunken px-3.5 py-3 text-sm text-soft">No new reviews to check.</p>}
        {waiting.length > 0 && <ul className="space-y-3">{waiting.map((r) => (
          <li key={r.id} className="space-y-3 rounded-2xl border border-line p-3">
            <div className="flex gap-3">
              {r.photo && <img src={photoUrl(r.photo)} alt="" className="size-20 shrink-0 rounded-xl object-cover" />}
              <div className="min-w-0"><Stars n={r.rating} /><p className="mt-1">{r.body || <span className="text-soft">No words, just stars</span>}</p>
                <p className="mt-1 text-sm text-soft">{r.first_name}{r.area && ` · ${r.area}`} · <Link className="link" href={`/app/orders/${r.order_id}`}>See order</Link></p></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <ActionForm action={decideReview} hidden={{ review: r.id, status: "approved" }} className="" submit="Show on website" submitClass="btn-main w-full" />
              <ActionForm action={decideReview} hidden={{ review: r.id, status: "hidden" }} className="" submit="Keep hidden" submitClass="btn-plain w-full" />
            </div>
          </li>))}</ul>}
        {decided.length > 0 && (
          <details className="group">
            <summary className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-ink">Reviews you have checked ({decided.length})<ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
            <ul className="mt-2 divide-y divide-line">{decided.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1"><Stars n={r.rating} /><p className="truncate text-sm">{r.body || "Stars only"} <span className="text-soft">· {r.first_name}</span></p>
                  <p className={`text-xs font-semibold ${r.status === "approved" ? "text-good" : "text-soft"}`}>{r.status === "approved" ? "On the website" : "Hidden"}</p></div>
                <ActionForm action={decideReview} hidden={{ review: r.id, status: r.status === "approved" ? "hidden" : "approved" }} className="" submit={r.status === "approved" ? "Hide" : "Show"} submitClass="btn-plain min-h-11 px-3" />
                <ActionForm action={decideReview} hidden={{ review: r.id, status: "delete" }} className="" submit={<Trash2 className="size-4" aria-label="Delete review" />} submitClass="grid size-11 place-items-center rounded-xl text-bad"
                  confirm={{ title: "Delete this review?", body: "It is removed for good, with its photo.", yes: "Delete" }} />
              </li>))}</ul>
          </details>
        )}
      </section>

      <section className="card space-y-4">
        <div><h2>Discount codes</h2><p className="text-sm text-soft">Customers type a code at checkout. One code per order. Codes you show on the website appear as deals on the home page.</p></div>
        {codes.length > 0 && <ul className="divide-y divide-line">{codes.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
            <div className="min-w-0 flex-1 basis-56">
              <p className="font-mono font-semibold tracking-wide">{c.code} <span className={`ml-1 rounded-full px-2 py-0.5 font-sans text-xs ${c.active ? "bg-good-soft text-good" : "bg-sunken text-soft"}`}>{c.active ? "On" : "Off"}</span>{c.on_website && <span className="ml-1 rounded-full bg-brand-soft px-2 py-0.5 font-sans text-xs text-brand-ink">On the website</span>}</p>
              <p className="text-sm text-soft">{codeText(c)} · used {c.uses}{c.max_uses ? ` of ${c.max_uses}` : ""}{c.ends_on ? ` · until ${c.ends_on}` : ""}</p>
            </div>
            <ActionForm action={showCode} hidden={{ code: c.id, show: c.on_website ? "0" : "1" }} className="" submit={c.on_website ? "Hide from website" : "Show on website"} submitClass="btn-plain min-h-11 px-3" />
            <ActionForm action={toggleCode} hidden={{ code: c.id, active: c.active ? "0" : "1" }} className="" submit={c.active ? "Turn off" : "Turn on"} submitClass="btn-plain min-h-11 px-3" />
            <ActionForm action={removeCode} hidden={{ code: c.id }} className="" submit={<Trash2 className="size-4" aria-label={`Delete ${c.code}`} />} submitClass="grid size-11 place-items-center rounded-xl text-bad"
              confirm={{ title: `Delete ${c.code}?`, body: "Customers can no longer use it. Orders that used it keep their discount.", yes: "Delete" }} />
          </li>))}</ul>}
        <details className="group rounded-2xl bg-sunken p-3" open={codes.length === 0}>
          <summary className="flex min-h-11 items-center gap-2 font-semibold text-brand-ink">Add a code</summary>
          <ActionForm action={addCode} submit="Add code" done="Added." closeOnDone className="mt-2 space-y-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_9rem_8rem]">
              <Field label="Code" name="code" required maxLength={20} placeholder="WINTER50" autoCapitalize="characters" />
              <label className="block"><span className="label">Takes off</span>
                <select name="kind" className="field"><option value="amount">Rupees</option><option value="percent">Percent</option></select></label>
              <Field label="How much" name="value" inputMode="numeric" pattern="[0-9]*" required placeholder="50" />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Rupees label="Minimum order (optional)" name="min_order" />
              <Field label="Times it can be used (optional)" name="max_uses" inputMode="numeric" pattern="[0-9]*" />
              <Field label="Last day (optional)" name="ends_on" type="date" />
            </div>
          </ActionForm>
        </details>
      </section>

      <section className="card space-y-3">
        <h2>Website extras</h2>
        <ActionForm action={saveExtras} hidden={{ business: shop.id }} submit="Save" key={`${shop.messenger_url}-${shop.snow_on}`}>
          <Field label="Message us link" name="messenger_url" defaultValue={shop.messenger_url} placeholder="https://m.me/yourpage" inputMode="url"
            hint={<span className="inline-flex items-center gap-1.5"><MessageCircle className="size-4" aria-hidden="true" />The round &ldquo;Message us&rdquo; button on the website opens this. Leave empty to hide the button.</span>} />
          <label className="flex min-h-12 items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 font-semibold"><Snowflake className="size-5 text-brand-ink" aria-hidden="true" />Snow on the website</span>
            <input type="checkbox" name="snow_on" defaultChecked={shop.snow_on} className="size-6 accent-[var(--viz-profit)]" />
          </label>
        </ActionForm>
      </section>
      </div>
      </div>
    </div>
  );
}
