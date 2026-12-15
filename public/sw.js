// STS ZED Assistance service worker.
// - App files (scripts, styles, icons) come from the cache first, so the app opens fast.
// - Pages come from the network first; the last copy is kept so a page you opened before
//   still opens without internet. Changes made offline wait in the app's outbox and sync later.
// - AI, sign-in and database calls are never cached.
const STATIC = "sts-static-v3";
const PAGES = "sts-pages-v3";
const OFFLINE = "/offline";

self.addEventListener("install", (e) => {
  e.waitUntil(Promise.all([
    caches.open(STATIC).then((c) => c.addAll(["/manifest.webmanifest", "/icons/sts-zed-192.png", "/icons/sts-zed-512.png"]).catch(() => {})),
    caches.open(PAGES).then((c) => c.add(OFFLINE).catch(() => {})),
  ]));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== STATIC && k !== PAGES).map((k) => caches.delete(k)))));
  self.clients.claim();
});

const NO_CACHE = ["/api/", "/auth/", "/login"];

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (NO_CACHE.some((p) => url.pathname.startsWith(p))) return;

  // Built app files never change under the same name: cache first.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname === "/manifest.webmanifest") {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(STATIC).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }

  // Full page loads: network first, then the last saved copy, then the offline page.
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok && !res.redirected && res.type === "basic") {
          const copy = res.clone();
          caches.open(PAGES).then((c) => c.put(url.pathname + url.search, copy));
        }
        return res;
      } catch {
        const cache = await caches.open(PAGES);
        return (await cache.match(url.pathname + url.search)) || (await cache.match(url.pathname)) || (await cache.match(OFFLINE)) || Response.error();
      }
    })());
  }
});
