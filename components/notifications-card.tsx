"use client";

import { Bell, BellOff } from "lucide-react";
import { useEffect, useState } from "react";
import { removePush, savePush, testPush } from "@/app/actions";

type Status = "loading" | "unsupported" | "ios-install" | "blocked" | "off" | "on";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? "";

function keyBytes(base64: string) {
  const b = atob((base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

async function registration() {
  return navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);
}

/** Turns phone notifications on or off for this device */
export function NotificationsCard() {
  const [status, setStatus] = useState<Status>("loading");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const installed = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return setStatus(ios && !installed ? "ios-install" : "unsupported");
      }
      if (Notification.permission === "denied") return setStatus("blocked");
      const reg = await registration();
      setStatus((await reg.pushManager.getSubscription()) ? "on" : "off");
    })().catch(() => setStatus("unsupported"));
  }, []);

  async function turnOn() {
    setBusy(true); setMsg(null);
    try {
      if ((await Notification.requestPermission()) !== "granted") { setStatus("blocked"); return; }
      const reg = await registration();
      const sub = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) });
      const j = sub.toJSON();
      const r = await savePush({ endpoint: sub.endpoint, p256dh: j.keys?.p256dh ?? "", auth: j.keys?.auth ?? "" });
      if (r.error) throw new Error(r.error);
      setStatus("on");
      const t = await testPush();
      setMsg(t.error ? { ok: false, text: t.error } : { ok: true, text: "Done. A test notification is on its way." });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message || "Could not turn notifications on." });
    } finally { setBusy(false); }
  }

  async function turnOff() {
    setBusy(true); setMsg(null);
    try {
      const sub = await (await registration()).pushManager.getSubscription();
      if (sub) { await removePush(sub.endpoint); await sub.unsubscribe(); }
      setStatus("off");
    } finally { setBusy(false); }
  }

  async function test() {
    setBusy(true); setMsg(null);
    const t = await testPush();
    setMsg(t.error ? { ok: false, text: t.error } : { ok: true, text: "Sent. It should appear in a few seconds." });
    setBusy(false);
  }

  return (
    <section className="card space-y-3" aria-labelledby="notify-title">
      <h2 id="notify-title" className="flex items-center gap-2"><Bell className="size-5 text-brand-ink" aria-hidden="true" />Notifications</h2>
      <p className="text-soft">Get a message on this phone when Pick &amp; Drop delivers an order, with the cash that is ready to withdraw.</p>
      {!KEY ? <p className="text-sm text-soft">Not set up yet: the VAPID keys need adding in Vercel.</p>
        : status === "loading" ? <p className="text-sm text-soft">Checking…</p>
        : status === "ios-install" ? (
          <p className="rounded-xl bg-sun-soft px-3.5 py-3 text-sm text-sun-ink">On iPhone, first add the app to your Home Screen: tap Share, then <strong>Add to Home Screen</strong>. Open it from there and come back to this page.</p>
        ) : status === "unsupported" ? <p className="text-sm text-soft">This browser can&rsquo;t show notifications. Try Chrome or Safari on your phone.</p>
        : status === "blocked" ? (
          <p className="rounded-xl bg-sun-soft px-3.5 py-3 text-sm text-sun-ink">Notifications are blocked for this site. Allow them in your browser or phone settings, then reload this page.</p>
        ) : status === "on" ? (
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="btn-plain" disabled={busy} onClick={test}><Bell className="size-5" aria-hidden="true" />Send a test</button>
            <button type="button" className="btn-plain" disabled={busy} onClick={turnOff}><BellOff className="size-5" aria-hidden="true" />Turn off</button>
          </div>
        ) : (
          <button type="button" className="btn-main w-full" disabled={busy} onClick={turnOn}><Bell className="size-5" aria-hidden="true" />{busy ? "Turning on…" : "Turn on notifications"}</button>
        )}
      {status === "on" && <p className="text-sm text-good">On for this phone.</p>}
      {msg && <p role="status" className={`rounded-xl px-3.5 py-3 text-sm font-medium ${msg.ok ? "bg-good-soft text-good" : "bg-bad-soft text-bad"}`}>{msg.text}</p>}
    </section>
  );
}
