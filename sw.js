// sw.js — offline sungguhan. Naikkan versi cache ini setiap kali
// berkas aplikasi berubah, supaya perangkat mengambil yang baru.
const CACHE = "papan-cerita-v3";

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
];

// Ikon PNG dikirim ke repo sebagai teks base64 (icons/*.png.b64), karena
// jalur push yang dipakai hanya menerima berkas teks. Di sini ikon itu
// didekode kembali jadi PNG sungguhan dan disimpan di cache pada alamat
// PNG-nya, jadi manifest dan apple-touch-icon tetap bekerja. Ikon tidak
// ikut ASSETS supaya pemasangan tidak pernah gagal gara-gara ikon.
// Kalau suatu hari PNG aslinya diunggah ke repo, bagian ini boleh dihapus
// dan ikon dikembalikan ke ASSETS.
const ICONS = [
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
];

async function cacheIcons(cache) {
  await Promise.all(ICONS.map(async (path) => {
    try {
      const res = await fetch(path + ".b64");
      if (!res.ok) return;
      const b64 = (await res.text()).replace(/\s+/g, "");
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      await cache.put(path, new Response(bytes, {
        headers: { "Content-Type": "image/png" },
      }));
    } catch (e) { /* ikon gagal tidak boleh menggagalkan aplikasi */ }
  }));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then(async (c) => { await c.addAll(ASSETS); await cacheIcons(c); })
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
