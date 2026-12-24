"use server";

import { db } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const TYPES: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };

/** A customer's review of a delivered order: stars, a few words and an optional photo. Shown only once the shop approves it. */
export async function submitReview(_: { error?: string; ok?: boolean }, f: FormData): Promise<{ error?: string; ok?: boolean }> {
  const token = String(f.get("token") ?? "");
  const rating = Number(f.get("rating"));
  const body = String(f.get("body") ?? "").trim().slice(0, 600);
  if (!UUID.test(token)) return { error: "This link isn't right. Please open it again from your message." };
  if (!(rating >= 1 && rating <= 5)) return { error: "Tap a star to rate your order" };
  const d = await db();
  let photo: string | null = null;
  const file = f.get("photo");
  if (file instanceof File && file.size) {
    const ext = TYPES[file.type];
    if (!ext) return { error: "Use a JPG, PNG or WebP photo" };
    if (file.size > 5 * 1024 * 1024) return { error: "That photo is too large. Try another one" };
    photo = `reviews/${token}/${crypto.randomUUID()}.${ext}`;
    const up = await d.storage.from("shop").upload(photo, file, { contentType: file.type, cacheControl: "31536000" });
    if (up.error) { console.error(up.error); return { error: "The photo didn't upload. Try again, or send the review without it." }; }
  }
  const { error } = await d.rpc("submit_review", { p_token: token, p_rating: rating, p_body: body, p_photo: photo });
  if (error) {
    if (photo) await d.storage.from("shop").remove([photo]).catch(() => {});
    return { error: error.code === "P0001" ? error.message : "Could not send your review. Please try again." };
  }
  return { ok: true };
}
