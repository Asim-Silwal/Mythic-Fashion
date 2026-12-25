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

const PICKS = ["quality", "comfort", "fit", "delivery", "price"];

/** The step-by-step review: stars, picks, a note, recommend, up to 3 photos and the written review the customer confirmed */
export async function submitReviewSteps(f: FormData): Promise<{ error?: string; ok?: boolean }> {
  const token = String(f.get("token") ?? "");
  const rating = Number(f.get("rating"));
  const body = String(f.get("body") ?? "").trim().slice(0, 600);
  const other = String(f.get("other") ?? "").trim().slice(0, 300);
  const recommend = String(f.get("recommend") ?? "");
  const picks = f.getAll("picks").map(String).filter((p) => PICKS.includes(p));
  if (!UUID.test(token)) return { error: "This link isn't right. Please open it again from your message." };
  if (!(rating >= 1 && rating <= 5)) return { error: "Tap a star to rate your order" };
  if (!["", "yes", "maybe", "no"].includes(recommend)) return { error: "Pick an answer" };
  const files = f.getAll("photos").filter((x): x is File => x instanceof File && x.size > 0).slice(0, 3);
  for (const file of files) {
    if (!TYPES[file.type]) return { error: "Use a JPG, PNG or WebP photo" };
    if (file.size > 5 * 1024 * 1024) return { error: "A photo is too large. Try another one" };
  }
  const d = await db();
  const photos: string[] = [];
  const drop = () => (photos.length ? d.storage.from("shop").remove(photos).catch(() => {}) : Promise.resolve());
  for (const file of files) {
    const path = `reviews/${token}/${crypto.randomUUID()}.${TYPES[file.type]}`;
    const up = await d.storage.from("shop").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
    if (up.error) { console.error(up.error); await drop(); return { error: "A photo didn't upload. Try again, or send the review without photos." }; }
    photos.push(path);
  }
  const { error } = await d.rpc("submit_review_steps", { p_token: token, p_rating: rating, p_body: body, p_picks: picks, p_other: other, p_recommend: recommend, p_photos: photos });
  if (error) { await drop(); return { error: error.code === "P0001" ? error.message : "Could not send your review. Please try again." }; }
  return { ok: true };
}
