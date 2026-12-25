import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Heart } from "lucide-react";
import { ReviewSteps } from "@/components/review-steps";
import { db } from "@/lib/supabase";

// The link the shop sends a few days after delivery. Like the tracking page, it shows nothing private.

type Props = { params: Promise<{ token: string }> };
type Tracked = { shop: string; customer?: string; can_review?: boolean; reviewed?: boolean };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const getOrder = cache(async (token: string) => {
  if (!UUID.test(token)) return null;
  const { data, error } = await (await db()).rpc("track_order", { p_token: token });
  if (error) throw new Error("Could not load this page. Please try again.");
  return (data as Tracked | null) ?? null;
});

export async function generateMetadata(props: Props): Promise<Metadata> {
  const o = await getOrder((await props.params).token);
  const name = o?.customer?.trim();
  const title = name ? `${name}, मोजा कस्तो लाग्यो?` : "मोजा कस्तो लाग्यो?";
  return { title: { absolute: o ? title : "Page not found" }, description: o?.shop, openGraph: o ? { title, description: o.shop, siteName: o.shop } : undefined, robots: { index: false, follow: false } };
}

export default async function ReviewPage(props: Props) {
  const token = (await props.params).token;
  const o = await getOrder(token);
  if (!o) notFound();
  if (o.can_review) return <ReviewSteps token={token} name={o.customer ?? ""} shop={o.shop} />;
  return (
    <main lang="ne" className="mx-auto grid min-h-dvh max-w-md place-items-center px-5 text-center">
      <div className="card">
        <Heart className="mx-auto size-8 text-brand-ink" aria-hidden="true" />
        {o.reviewed
          ? <><p className="mt-3 font-display text-xl font-semibold">समीक्षाका लागि धन्यवाद!</p><p className="mt-1 text-soft" lang="en">Thank you for your review!</p></>
          : <><p className="mt-3 font-display text-xl font-semibold">पार्सल पुगेपछि समीक्षा दिन सक्नुहुन्छ।</p><p className="mt-1 text-soft" lang="en">You can review once your parcel arrives.</p></>}
        <Link href={`/track/${token}`} className="btn-plain mt-5 w-full">अर्डर हेर्नुहोस् · See your order</Link>
      </div>
    </main>
  );
}
