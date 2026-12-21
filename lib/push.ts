import webpush from "web-push";

// Phone notifications (web push). Keys: NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY.
export type PushSub = { endpoint: string; p256dh: string; auth: string };
export type Notice = { title: string; body: string; url: string; tag?: string };

export function pushReady() {
  return !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim());
}

/** Sends to every phone. Calls gone() for phones that no longer accept notifications. Returns how many got it. */
export async function sendPush(subs: PushSub[], notice: Notice, gone?: (endpoint: string) => PromiseLike<unknown>) {
  if (!pushReady() || !subs.length) return 0;
  webpush.setVapidDetails("https://mythic-fashion.vercel.app", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!.trim(), process.env.VAPID_PRIVATE_KEY!.trim());
  const results = await Promise.allSettled(subs.map((s) =>
    webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(notice), { TTL: 24 * 3600, urgency: "high" })));
  let sent = 0;
  await Promise.all(results.map(async (r, i) => {
    if (r.status === "fulfilled") { sent++; return; }
    const code = (r.reason as { statusCode?: number })?.statusCode;
    if ((code === 404 || code === 410) && gone) await Promise.resolve(gone(subs[i].endpoint)).catch(() => {});
    else console.error("Push failed", code ?? r.reason);
  }));
  return sent;
}
