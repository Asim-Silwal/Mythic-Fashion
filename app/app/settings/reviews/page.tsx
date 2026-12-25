import Link from "next/link";
import { MessageSquareHeart, Phone, Star, Trash2 } from "lucide-react";
import { decideReview } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { AskReview } from "@/components/ask-review";
import { SectionHead } from "@/components/section-tabs";
import { dayOf, orderNo, showDay, showTime } from "@/lib/format";
import { photoUrl } from "@/lib/shop";
import { db, load } from "@/lib/supabase";

export const metadata = { title: "Reviews" };

type Review = {
  id: string; rating: number; body: string; photos: string[]; picks: string[]; other: string; recommend: "" | "yes" | "maybe" | "no";
  status: "pending" | "approved" | "hidden"; created_at: string;
  orders: { id: string; order_no: number; customer_name: string; phone: string } | null;
};
type Ready = { id: string; order_no: number; customer_name: string; phone: string; delivered_at: string; track_token: string };

const PICK: Record<string, string> = { quality: "Quality", comfort: "Comfort", fit: "Size and fit", delivery: "Delivery service", price: "Price" };
const REC = { yes: "Would recommend us", maybe: "Might recommend us", no: "Would not recommend us" };
const STATUS = { pending: "Waiting for you", approved: "On the website", hidden: "Hidden" };

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${n} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`size-4 ${i <= n ? "text-[var(--viz-ads)]" : "text-line"}`} fill={i <= n ? "currentColor" : "none"} aria-hidden="true" />)}
    </span>
  );
}

export default async function Reviews() {
  const d = await db();
  // Delivered at least 2 days ago, within the last 60 days
  const until = new Date(Date.now() - 2 * 864e5).toISOString(), since = new Date(Date.now() - 60 * 864e5).toISOString();
  const [reviews, delivered, shop] = await Promise.all([
    load<Review[]>(d.from("reviews").select("id, rating, body, photos, picks, other, recommend, status, created_at, orders(id, order_no, customer_name, phone)").order("created_at", { ascending: false }).limit(200)),
    load<Ready[]>(d.from("orders").select("id, order_no, customer_name, phone, delivered_at, track_token").in("state", ["delivered", "completed", "settled"])
      .lte("delivered_at", until).gte("delivered_at", since).order("delivered_at", { ascending: false }).limit(80)),
    load<{ name: string }>(d.from("businesses").select("name").single()),
  ]);
  const reviewed = new Set(reviews.map((r) => r.orders?.id));
  const ready = delivered.filter((o) => !reviewed.has(o.id) && o.track_token);
  const waiting = reviews.filter((r) => r.status === "pending").length;
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Settings" current="/app/settings/reviews" />
      <div className="grid gap-4 md:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-start">
        <section className="card space-y-3" aria-labelledby="ask">
          <div>
            <h2 id="ask">Ask for a review</h2>
            <p className="text-sm text-soft">Orders delivered at least 2 days ago with no review yet. Copy the message and paste it in WhatsApp or Messenger.</p>
          </div>
          {ready.length === 0
            ? <p className="rounded-2xl bg-sunken p-4 text-soft">Nobody to ask right now. Orders show up here 2 days after delivery.</p>
            : <ul className="divide-y divide-line">{ready.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <div className="min-w-0 flex-1 basis-40">
                  <Link href={`/app/orders/${o.id}`} className="font-semibold hover:underline">{o.customer_name}</Link>
                  <p className="text-sm text-soft">{orderNo(o.order_no)} · delivered {showDay(dayOf(o.delivered_at))}{o.phone && <> · <a href={`tel:${o.phone}`} className="tabular-nums">{o.phone}</a></>}</p>
                </div>
                <AskReview token={o.track_token} customer={o.customer_name} shop={shop.name} compact />
              </li>))}</ul>}
        </section>

        <section className="card space-y-4" aria-labelledby="all">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="all">Customer reviews</h2>
              <p className="text-sm text-soft">Only you see names and phone numbers. A review shows on the website once you tap Show.</p>
            </div>
            {reviews.length > 0 && <p className="flex items-center gap-2 text-sm text-soft"><Stars n={Math.round(avg)} /><span className="tabular-nums">{avg.toFixed(1)} from {reviews.length}{waiting ? ` · ${waiting} waiting` : ""}</span></p>}
          </div>
          {reviews.length === 0
            ? <p className="flex items-center gap-3 rounded-2xl bg-sunken p-4 text-soft"><MessageSquareHeart className="size-6 shrink-0" aria-hidden="true" />No reviews yet. Ask your first customers from the list.</p>
            : <ul className="divide-y divide-line">{reviews.map((r) => {
              const happy = r.rating >= 4;
              return (
                <li key={r.id} className="space-y-2.5 py-4 first:pt-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1"><Stars n={r.rating} />
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.status === "approved" ? "bg-good-soft text-good" : r.status === "pending" ? "bg-sun-soft text-sun-ink" : "bg-sunken text-soft"}`}>{STATUS[r.status]}</span></p>
                      <p className="mt-1 font-semibold">{r.orders ? <Link href={`/app/orders/${r.orders.id}`} className="hover:underline">{r.orders.customer_name}</Link> : "Deleted order"}</p>
                      <p className="text-sm text-soft">
                        {r.orders && <>{orderNo(r.orders.order_no)} · </>}{showTime(r.created_at)}
                        {r.orders?.phone && <> · <a href={`tel:${r.orders.phone}`} className="inline-flex items-center gap-1 font-semibold text-brand-ink tabular-nums"><Phone className="size-3.5" aria-hidden="true" />{r.orders.phone}</a></>}
                      </p>
                    </div>
                  </div>
                  {r.picks.length > 0 && (
                    <p className="flex flex-wrap items-center gap-1.5 text-sm"><span className="text-soft">{happy ? "Liked:" : "Could be better:"}</span>
                      {r.picks.map((p) => <span key={p} className={`rounded-full px-2.5 py-0.5 font-medium ${happy ? "bg-good-soft text-good" : "bg-bad-soft text-bad"}`}>{PICK[p] ?? p}</span>)}</p>
                  )}
                  {r.recommend && <p className="text-sm text-soft">{REC[r.recommend]}</p>}
                  {r.other && <p className="rounded-xl bg-sunken px-3 py-2 text-sm"><span className="text-soft">In their words: </span>{r.other}</p>}
                  {r.body && <blockquote className="border-l-2 border-line pl-3">{r.body}</blockquote>}
                  {r.photos.length > 0 && <div className="flex gap-2">{r.photos.map((p) => (
                    <a key={p} href={photoUrl(p)} target="_blank" rel="noreferrer"><img src={photoUrl(p)} alt={`Photo from ${r.orders?.customer_name ?? "a customer"}`} loading="lazy" className="size-20 rounded-xl object-cover" /></a>))}</div>}
                  <div className="flex flex-wrap gap-2">
                    <ActionForm action={decideReview} hidden={{ review: r.id, status: r.status === "approved" ? "hidden" : "approved" }} className="" submit={r.status === "approved" ? "Hide from website" : "Show on website"} submitClass={r.status === "approved" ? "btn-plain min-h-11 px-3 text-sm" : "btn-main min-h-11 px-4 text-sm"} />
                    <ActionForm action={decideReview} hidden={{ review: r.id, status: "delete" }} className="" submit={<Trash2 className="size-4" aria-label="Delete review" />} submitClass="grid size-11 place-items-center rounded-xl text-bad"
                      confirm={{ title: "Delete this review?", body: "It is removed for good, with its photos.", yes: "Delete" }} />
                  </div>
                </li>
              );
            })}</ul>}
        </section>
      </div>
    </div>
  );
}
