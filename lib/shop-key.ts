import { createHmac } from "node:crypto";

/**
 * The key that lets this server (and only it) place website orders.
 * Made from VAPID_PRIVATE_KEY, which only the server has, so no extra setting is needed.
 * The database keeps only its SHA-256 fingerprint (businesses.shop_key_hash).
 * If VAPID_PRIVATE_KEY ever changes, update that fingerprint too, or website orders stop.
 */
export function shopKey() {
  const secret = process.env.VAPID_PRIVATE_KEY?.trim();
  return secret ? createHmac("sha256", secret).update("mythic-shop-orders").digest("hex") : null;
}
