// sw.js - offline cache for the app shell + Firebase SDK.
// After one successful online load, PocketTrack opens and works fully offline.
const CACHE_NAME = "pockettrack-shell-v25";
const APP_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./js/app.js",
  "./js/dates.js",
  "./js/entry-list.js",
  "./js/constants.js",
  "./js/money.js",
  "./js/reports.js",
  "./js/reports-view.js",
  "./js/transactions-view.js",
  "./js/settings-view.js",
  "./js/store.js",
  "./js/firebase.js",
  "./js/firebase-config.js",
];

// Firebase modular SDK (served with CORS so the service worker can cache it).
const SDK_ASSETS = [
  "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js",
  "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js",
];

self.addEventListener("install", (event) => {
  const appAssetRequests = APP_ASSETS.map(
    (asset) => new Request(new URL(asset, self.registration.scope), { cache: "reload" })
  );
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all([cache.addAll(appAssetRequests), ...SDK_ASSETS.map((u) => cache.add(new Request(u, { mode: "cors" })))]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  const isAppFile = url.origin === self.location.origin;
  const isSdkFile = SDK_ASSETS.includes(req.url);
  if (!isAppFile && !isSdkFile) return; // Firebase API calls go straight to network

  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached || (isAppFile ? caches.match("./index.html") : Response.error()));
      return cached || fetchPromise;
    })
  );
});
