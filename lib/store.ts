import { cache } from "react";
import { db } from "@/lib/supabase";
import type { ProductCategory, ProductTag } from "@/lib/shop";

export type StoreColour = { id: string; name: string; hex: string; stock: number; photo: string | null };
export type StoreProduct = {
  id: string; slug: string; name: string; price: number; description: string;
  category: ProductCategory; tag: ProductTag | null; photos: string[]; on_website: boolean; colours: StoreColour[];
};
export type ShopReview = { id: string; name: string; area: string; rating: number; body: string; photo: string | null; products: string[]; at: string };
export type Deal = { code: string; kind: "amount" | "percent"; value: number; min_order: number };
export type Slide = { id: string; photo: string; headline: string; line: string; button: string; link: string };
export type Catalog = {
  /** True when the signed-in owner is looking: products not on the website yet are included */
  preview: boolean;
  shop: { name: string; phone: string; address: string; free_delivery_min: number; snow_on: boolean; messenger_url: string; intro_headline: string; intro_line: string; hero_image: string | null };
  slides: Slide[];
  products: StoreProduct[];
  /** Approved reviews, newest first */
  reviews: ShopReview[];
  /** Discount codes the owner shows on the home page, smallest minimum first */
  deals: Deal[];
};

/** Everything the shop pages show, read once per request */
export const getCatalog = cache(async (): Promise<Catalog> => {
  const { data, error } = await (await db()).rpc("shop_catalog", { p_preview: false });
  if (error || !data) throw new Error("The shop could not load. Please try again.");
  return { ...(data as Catalog), deals: (data as Catalog).deals ?? [] };
});

export const inStock = (p: StoreProduct) => p.colours.some((c) => c.stock > 0);
