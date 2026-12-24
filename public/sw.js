// Mythic Essentials service worker: shows notifications and opens the order when one is tapped.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let n = {};
  try { n = event.data ? event.data.json() : {}; } catch { n = { title: "Mythic Essentials", body: event.data?.text() ?? "" }; }
  event.waitUntil(self.registration.showNotification(n.title || "Mythic Essentials", {
    body: n.body || "", tag: n.tag, icon: "/brand/icon-192.png", badge: "/brand/icon-192.png",
    data: { url: n.url || "/app/dashboard" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/app/dashboard", self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const open = wins.find((w) => w.url.startsWith(self.location.origin));
    if (open) { await open.focus(); return open.navigate(url); }
    return self.clients.openWindow(url);
  })());
});
