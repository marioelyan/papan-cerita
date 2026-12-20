// sw.js — offline sungguhan. Naikkan versi cache ini setiap kali
// berkas aplikasi berubah, supaya perangkat mengambil yang baru.
const CACHE = "papan-cerita-v5";

const ASSETS = [
  ".",
  "index.html",
  "css/app.css",
  "js/app.js",
  "js/model.js",
  "js/db.js",
  "js/views.js",
  "js/example.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS))
      .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()));
});

// Cache dulu, jaringan belakangan: aplikasi ini tidak punya data di server,
// jadi yang tersimpan selalu cukup. Versi baru datang lewat CACHE di atas.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) =>
      hit || fetch(event.request).catch(() => caches.match("index.html"))));
});
