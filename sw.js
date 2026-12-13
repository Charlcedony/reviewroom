// Review Room service worker: makes the site installable and opens the app shell offline.
// It never caches videos or data, so clients always see the latest version.
const CACHE = "reviewroom-v100";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// phone notifications: fetch the message text, show it, open the video on tap
const PUSH_API = "https://reviewroom-storage.reviewroom-charl.workers.dev/push/msg?e=";
self.addEventListener("push", e => {
  e.waitUntil((async () => {
    let m = { title: "Review Room", body: "You have an update", url: "./" };
    try { const s = await self.registration.pushManager.getSubscription(); if (s) m = await (await fetch(PUSH_API + encodeURIComponent(s.endpoint))).json(); } catch (x) {}
    await self.registration.showNotification(m.title, { body: m.body, icon: "icon-192.png", badge: "icon-192.png", data: { url: m.url }, tag: m.url });
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    for (const w of ws) if ("navigate" in w) return w.navigate(url).then(x => x && x.focus());
    return self.clients.openWindow(url);
  }));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // Supabase, fonts, videos: always live
  // network first, fall back to the cached shell when offline
  const key = e.request.mode === "navigate" ? "index.html" : e.request;
  e.respondWith(fetch(e.request,{cache:"no-store"}).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(key, copy)); } return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});
