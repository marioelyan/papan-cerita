// example.js — cerita contoh opsional, supaya bentuk jadinya kelihatan.
// Karangan sendiri, sengaja belum lengkap, dan boleh dihapus kapan saja.

import { createProject, addScene, addCharacter } from "./model.js";

export function exampleProject() {
  const p = createProject("Warung Terakhir di Ujung Gang");
  p.logline = "Laras pulang untuk menjual warung peninggalan ibunya, lalu mendapati seluruh gang diam-diam bergantung pada tempat yang ingin ia tinggalkan itu.";
  p.genres = ["Drama", "Komedi"];
  p.tone = "hangat";
  p.theme = "Pulang bukan berarti kalah.";
  p.promise = "Makanan, tetangga yang ribut, dan satu rahasia kecil di tiap bab.";
  p.form = "Cerita bersambung";
  p.target = "24 bab";

  const laras = addCharacter(p, {
    name: "Laras", role: "Tokoh utama",
    summary: "32 tahun, perancang kemasan di kota besar, rapi dalam segala hal kecuali urusan rumah.",
    want: "Menjual warung cepat-cepat lalu kembali ke hidupnya.",
    need: "Berhenti menganggap kampung halaman sebagai bukti kegagalan.",
    wound: "Pergi sepuluh tahun lalu setelah bertengkar dengan ibunya, dan tidak sempat berbaikan.",
  });
  const pakde = addCharacter(p, {
    name: "Pakde Wiryo", role: "Pendukung",
    summary: "Tukang becak yang tahu semua utang dan semua rahasia gang.",
    want: "Warung tetap buka, apa pun caranya.",
    need: "Mengakui ia takut gang ini hilang satu per satu.",
  });
  addCharacter(p, {
    name: "Rani", role: "Lawan yang masuk akal",
    summary: "Sepupu Laras, mengelola minimarket kecil dua gang dari sana.",
    want: "Membeli tanah warung sebelum orang luar yang membelinya.",
    need: "Diakui sebagai orang yang tinggal, bukan yang tertinggal.",
  });

  const beats = {
    1: "Laras makan sendirian di apartemen kecil, dikelilingi kotak kemasan yang belum dibuka. Telepon dari kampung ia biarkan berdering sampai mati sendiri.",
    2: "Pakde Wiryo, sambil mengaduk teh: tempat itu tidak pernah menahan orang, orangnya saja yang selalu kembali.",
    3: "Warung ibunya masih buka seadanya. Buku utang penuh nama, dapur berbau bawang, dan semua orang memanggil Laras seperti ia baru pergi kemarin.",
    4: "Surat dari bank: warung itu jaminan utang yang tidak pernah diceritakan ibunya. Tiga puluh hari.",
    5: "Laras menelepon makelar, lalu membatalkannya dua kali. Menjual cepat berarti tetangga kehilangan tempat utang beras.",
    6: "Ia memutuskan membuka warung sendiri selama sebulan untuk melunasi utang itu.",
    7: "Hubungannya dengan Pakde Wiryo, yang mengajarinya membaca gang ini seperti ibunya dulu.",
    8: "Bab-bab warung: menu gagal, pelanggan aneh, utang yang dibayar dengan mangga, dan resep ibu yang tidak pernah ditulis.",
    9: "Warung viral karena satu video pelanggan. Antrean panjang, utang hampir lunas — lalu Rani datang membawa tawaran yang terlalu bagus.",
    10: "Harga bahan naik, dapur bocor, dan Laras mulai merindukan hidup lamanya justru saat warung ramai.",
    11: "Kebakaran kecil di dapur. Buku utang hangus sebagian, dan Laras sadar ia tidak tahu siapa berutang apa tanpa buku itu.",
    15: "Warung yang sama, cat baru, dan Laras makan bersama satu gang di meja panjang di depan warung.",
  };
  for (const [id, text] of Object.entries(beats)) p.beats[id].text = text;

  addScene(p, 1, {
    title: "Telepon yang dibiarkan berdering", emotion: "turun", status: "dirancang",
    what: "Laras makan nasi bungkus di lantai apartemennya, di antara kotak kemasan yang belum dibuka. Ponselnya berdering dari kampung; ia menatapnya sampai berhenti, lalu lanjut makan.",
    change: "Pembaca tahu ada yang ia hindari, jauh sebelum tahu apa.",
    hook: "Panggilan berikutnya tidak ia biarkan mati.",
    characterIds: [laras.id],
  });
  addScene(p, 4, {
    title: "Surat dari bank", emotion: "turun", status: "dirancang",
    what: "Laras membuka laci kasir mencari sertifikat, menemukan surat peringatan terakhir.",
    want: "Membereskan penjualan minggu ini juga.",
    obstacle: "Utangnya atas nama warung, dan tenggatnya tiga puluh hari.",
    change: "Pulang sebentar berubah jadi tinggal sebulan.",
    hook: "Di balik surat itu ada nama penjamin yang ia kenal.",
    characterIds: [laras.id],
  });
  addScene(p, 8, {
    title: "Resep yang tidak ditulis", emotion: "naik", status: "ide",
    what: "Pelanggan lama minta rawon seperti buatan ibunya. Laras mencoba tiga kali dan gagal tiga kali.",
    change: "Ia berhenti menebak dan mulai bertanya kepada orang-orang gang.",
    hook: "Setiap orang mengingat resep yang berbeda.",
    characterIds: [laras.id, pakde.id],
  });
  addScene(p, 9, {
    title: "Antrean pertama", emotion: "naik", status: "ide",
    what: "Video pelanggan menyebar. Warung kehabisan nasi sebelum tengah hari.",
    change: "Utang terasa mungkin lunas untuk pertama kalinya.",
    hook: "Rani muncul di ujung antrean, membawa map.",
    characterIds: [laras.id],
  });
  addScene(p, 11, {
    title: "Buku yang hangus", emotion: "turun", status: "ide",
    what: "Api dari kompor tua menjilat rak. Tidak ada yang luka, tapi buku utang tinggal separuh.",
    change: "Cara lama mengelola warung ikut terbakar.",
    characterIds: [laras.id, pakde.id],
  });

  // Adegan lepas: sudah terbayang, belum tahu rumahnya di mana.
  addScene(p, null, {
    title: "Hujan dan becak Pakde", emotion: "naik",
    what: "Gang banjir selutut. Pakde mengantar belanjaan tetangga satu per satu, Laras ikut mendorong becak.",
    note: "Mungkin enak sebelum titik tengah, mungkin justru sesudah kebakaran.",
    characterIds: [laras.id, pakde.id],
  });
  addScene(p, null, {
    title: "Foto di balik kalender",
    what: "Laras menemukan foto ibunya muda, tertawa di tempat yang tidak ia kenali.",
  });

  return p;
}
