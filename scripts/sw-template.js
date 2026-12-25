/* Closerly service worker. Written into out/sw.js by scripts/write-sw.mjs after each build.
 *
 * What it does (kept deliberately simple):
 * - Pages: always try the network first. If the phone is offline, show the offline screen.
 * - Built files under /_next/static/ never change (their names include a hash), so they are
 *   kept in a cache and loaded from there: faster app start on slow mobile networks.
 * - Supabase data (leads, deals, ...) is never cached here: it always comes live from the server.
 * - A new build has a new VERSION, so the browser sees an update and the app shows
 *   "New version available".
 */
const VERSION = "__VERSION__";
const BASE = "__BASE__";
const STATIC_CACHE = `closerly-static-${VERSION}`;
const OFFLINE_URL = `${BASE}/offline/`;
const PRECACHE = [OFFLINE_URL, `${BASE}/icons/icon-192.png`, `${BASE}/logo.svg`];

// Save the offline screen and the files it needs (styles, scripts), so it looks right
// even if the phone has never opened those files before.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      await cache.addAll(PRECACHE);
      const html = await (await cache.match(OFFLINE_URL)).text();
      const assets = [...html.matchAll(/(?:href|src)="([^"]+\/_next\/static\/[^"]+)"/g)].map(
        (m) => m[1],
      );
      await cache.addAll([...new Set(assets)]);
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("closerly-") && k !== STATIC_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// The app asks the new version to take over when the person taps "Refresh".
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase and other servers: not touched.

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() =>
        caches
          .match(OFFLINE_URL)
          .then((r) => r || new Response("You are offline.", { status: 503 })),
      ),
    );
    return;
  }

  if (
    url.pathname.startsWith(`${BASE}/_next/static/`) ||
    url.pathname.startsWith(`${BASE}/icons/`)
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(req).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (res.ok) cache.put(req, res.clone());
              return res;
            }),
        ),
      ),
    );
  }
});
