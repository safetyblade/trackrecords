/* TrackRecords — service worker.
   Caches the app shell so the site works offline after the first load.
   The visitor's data never passes through here; it lives in
   localStorage and is only ever read by the page itself. */
var CACHE = "trackrecords-v5";
var SHELL = [
  "./",
  "js/library.js",
  "js/race.js",
  "cartlink/data.json",
  "cartlink.json",
  "cartlink-tools.json",
  "./index.html",
  "./styles.css",
  "./js/store.js",
  "./js/timing.js",
  "./js/cartlink.js",
  "./js/app.js",
  "./manifest.webmanifest",
  "./metadata.json",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(function (cache) {
        return cache.addAll(SHELL);
      })
      .then(function () {
        return self.skipWaiting();
      }),
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (k) {
              return k.startsWith("trackrecords-") && k !== CACHE;
            })
            .map(function (k) {
              return caches.delete(k);
            }),
        );
      })
      .then(function () {
        return self.clients.claim();
      }),
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  if (new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then(
        async (cache) =>
          (await cache.match(event.request, { ignoreSearch: true })) ||
          fetch(event.request),
      ),
  );
});
