// Shared bits for products shown on the website.

export const SHOP_BUCKET = "shop";

/** Public address of a photo stored in the shop bucket */
export const photoUrl = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${SHOP_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;

export const CATEGORY = { ladies: "Ladies", men: "Men", kids: "Kids", unisex: "Everyone" } as const;
export type ProductCategory = keyof typeof CATEGORY;

export const TAG = { best_seller: "Best seller", new: "New" } as const;
export type ProductTag = keyof typeof TAG;

export const MAX_PHOTOS = 8;
