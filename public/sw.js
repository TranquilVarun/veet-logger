// Cache static assets only. Authenticated pages are always requested from the server.
const CACHE = "veet-logger-static-v1.0.0";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("veet-logger-") && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => new Response(
        "<!doctype html><meta name='viewport' content='width=device-width'><title>Offline</title><body style='font-family:system-ui;padding:2rem;background:#f6f4ec'><h1>Offline</h1><p>Reconnect to open VEET Logger. Your saved entries remain in this browser.</p>",
        { status: 503, headers: { "Content-Type": "text/html", "Cache-Control": "no-store" } }
      ))
    );
    return;
  }

  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    /\.(?:png|svg|ico|webmanifest|woff2?)$/.test(url.pathname);

  if (isStatic) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) await cache.put(req, res.clone());
        return res;
      })()
    );
  }
});
