import { Star } from "lucide-react";
import { photoUrl } from "@/lib/shop";
import type { ShopReview } from "@/lib/store";
import { translate, type Lang } from "@/lib/i18n";

export function Stars({ n, size = "size-4" }: { n: number; size?: string }) {
  return (
    <span className="inline-flex text-[var(--viz-ads)]" role="img" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={size} fill={i <= Math.round(n) ? "currentColor" : "none"} aria-hidden="true" />)}
    </span>
  );
}

const when = (at: string, lang: Lang) => new Date(at).toLocaleDateString(lang === "ne" ? "ne-NP" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" });

/** Real reviews from delivered orders, approved by the shop */
export function ReviewList({ reviews, lang = "en" }: { reviews: ShopReview[]; lang?: Lang }) {
  return (
    <ul className="columns-[19rem] gap-12">
      {reviews.map((r) => (
        <li key={r.id} className="mb-10 flex break-inside-avoid flex-col gap-3 border-t border-line pt-5">
          <Stars n={r.rating} />
          {r.body && <p className="figure whitespace-pre-line text-xl leading-snug">{r.body}</p>}
          {r.photo && <img src={photoUrl(r.photo)} alt={translate(lang, "photoFrom", { name: r.name })} loading="lazy" className="aspect-[4/3] w-full rounded-sm object-cover" />}
          <p className="text-sm text-soft"><span className="font-semibold text-ink">{r.name}</span>{r.area && ` · ${r.area}`} · {when(r.at, lang)}</p>
        </li>
      ))}
    </ul>
  );
}

export const average = (list: ShopReview[]) => list.reduce((n, r) => n + r.rating, 0) / Math.max(1, list.length);
