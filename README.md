# Papan Cerita

> Lihat seluruh ceritamu sebelum menulis bab pertama.

Aplikasi pribadi untuk membangun tulang cerita sebelum menulisnya: lima belas
ketukan dalam tiga babak, kartu adegan, tokoh, dan layar Periksa yang memberi
cermin, bukan nilai ujian.

Ini bukan tempat menulis naskah penuh. Ini tempat melihat apakah ceritanya
berdiri: tokohnya ingin apa, apa yang berubah, di mana tenaganya naik, dan
kenapa pembaca harus lanjut.

**Adegan boleh lahir duluan.** Buat saja di **Adegan lepas**, lalu tempelkan ke
ketukan mana pun kapan sudah jelas tempatnya, dan lepas lagi kalau berubah
pikiran. Tidak ada yang terkunci, tidak ada ketukan yang wajib diisi, dan
tidak ada skor.

## Memakai

Terbit di GitHub Pages: **https://marioelyan.github.io/papan-cerita/**

Di iPhone: buka alamat itu di Safari, lalu Bagikan → **Tambahkan ke Layar
Utama**. Sesudah itu aplikasi jalan offline sepenuhnya.

> **Cadangan itu penting.** Data utama hidup di IndexedDB perangkat ini.
> Menghapus ikon dari Layar Utama bisa ikut menghapus datanya. Nyalakan
> sinkronisasi di bawah, atau pakai **Ekspor cadangan** sesekali.

## Sinkronisasi (pilihan)

Di **Pengaturan**, aplikasi bisa menyinkron ke repo GitHub privatmu sendiri
(bawaan `marioelyan/papan-cerita-data`), satu berkas JSON per cerita di
`stories/`. Offline tetap penuh bekerja: perubahan masuk antrean awet dan
terkirim saat online lagi. Bila dua perangkat mengubah cerita yang sama,
keduanya disimpan — versi GitHub masuk sebagai cerita berpenanda konflik,
tidak ada yang ditimpa diam-diam.

Tokennya token fine-grained GitHub khusus repo data itu saja, izin
**Contents: Read and write**, dimasukkan di dalam aplikasi. Token tinggal
di perangkat, tidak diekspor dan tidak masuk repo.

## Jalan lokal

Tidak ada build step dan tidak ada dependensi. Cukup layani folder ini:

```sh
python3 -m http.server 8000
# lalu buka http://localhost:8000
```

Membuka `index.html` langsung sebagai berkas (`file://`) tidak akan jalan,
karena modul JavaScript dan service worker butuh HTTP.

Uji logika datanya:

```sh
node --test
```

## Terbit ke GitHub Pages

Repo ini publik dan dilayani dari root branch `main`
(Settings → Pages → Deploy from a branch → `main` / `/ (root)`).
Tidak ada langkah build, jadi apa yang ada di repo adalah apa yang terbit.

Karena alamatnya berada di subpath `/papan-cerita/`, **semua path harus
relatif**: aset di `index.html`, `scope` dan `start_url` di
`manifest.webmanifest` (keduanya `"."`), dan daftar cache di `sw.js`.
Jangan pernah menulis path absolut seperti `/js/app.js`, itu akan menunjuk ke
akar `marioelyan.github.io` dan aplikasinya pecah.

Setiap kali berkas aplikasi berubah, naikkan versi cache di baris pertama
`sw.js` (`papan-cerita-v1` → `v2`, dan seterusnya). Tanpa itu perangkat yang
sudah memasang aplikasi akan terus memakai versi lama dari cache.

## Struktur

```
index.html              kerangka halaman
manifest.webmanifest    identitas PWA
sw.js                   service worker, offline
css/app.css             seluruh gaya; warna di variabel paling atas
js/model.js             data dan logika murni (ketukan, adegan, Periksa,
                        ekspor/impor, Markdown). Tidak menyentuh DOM
js/db.js                IndexedDB
js/views.js             layar sebagai fungsi: data masuk, HTML keluar
js/app.js               pengendali: layar, kejadian, simpan otomatis
js/example.js           cerita contoh opsional
icons/                  ikon PWA
tests/model.test.js     uji logika, jalan dengan node --test
```

## Data

IndexedDB, database `papan-cerita`, versi 1:

- store `projects` (kunci `id`, indeks `updatedAt`) — satu proyek satu objek utuh
- store `meta` — hal kecil

Satu proyek kira-kira begini:

```js
{
  id, schema: 1,
  title, logline, genre, theme, promise, form, target, note,
  beats: { 1: { text, note }, /* … sampai 15 */ },
  scenes: [{
    id, beatId,          // 1–15, atau null untuk adegan lepas
    order, title, what, emotion,   // "naik" | "turun" | "datar"
    change, hook, want, obstacle, words, status, characterIds, note
  }],
  characters: [{ id, name, role, summary, want, need, wound, note }],
  createdAt, updatedAt
}
```

Isian tersimpan sendiri sambil mengetik. Ekspor JSON memuat proyek apa adanya,
jadi impor mengembalikan persis sama; ekspor Markdown adalah kerangka yang
enak dibaca dan dibawa ke editor lain.

Kalau skemanya berubah: naikkan `SCHEMA_VERSION` di `js/model.js`, buat
`normalizeProject` tetap sanggup membaca bentuk lama, dan tambahkan migrasi di
`js/db.js` tanpa menghapus store lama. Berkas cadangan lama harus tetap bisa
diimpor.

## Merevisi

Yang paling mungkin kamu ubah, dan tempatnya:

- **Pertanyaan pemandu dan nama ketukan** — `BEATS` di `js/model.js`
- **Warna, jarak, bentuk kartu** — variabel `:root` di `css/app.css`
- **Isi layar** — fungsi layar yang bersangkutan di `js/views.js`
- **Apa yang diperiksa layar Periksa** — `checkProject` di `js/model.js`
- **Kolom baru pada adegan atau tokoh** — tambahkan di `addScene` /
  `addCharacter`, tampilkan di `views.js`, dan jangan lupa `projectToMarkdown`

Jalankan `node --test` sesudah mengubah logika, dan naikkan versi cache
`sw.js` sebelum push.

## Yang sengaja tidak ada

Akun, server, kolaborasi, AI yang mengarang cerita, skor kualitas, gerbang
yang mengunci papan, dan menulis naskah penuh. Sinkronisasi GitHub hanya
ditambahkan bila alatnya benar-benar dipakai.

Nama dan pertanyaan ketukan ditulis dengan bahasa sendiri. Pola lima belas
ketukan ini terinspirasi *Save the Cat!*; materi dan teks bukunya tidak disalin.
