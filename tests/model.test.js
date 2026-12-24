// Uji logika data. Jalan dengan: node --test
import test from "node:test";
import assert from "node:assert/strict";
import {
  BEATS, PILLARS, addCharacter, addScene, checkProject, createProject,
  exportJSON, importJSON, moveScene, progress, projectToMarkdown,
  removeCharacter, removeScene, reorderScene, scenesOf,
} from "../js/model.js";
import { exampleProject } from "../js/example.js";

test("lima belas ketukan, tiga babak, lima tiang", () => {
  assert.equal(BEATS.length, 15);
  assert.deepEqual([...new Set(BEATS.map((b) => b.act))], [1, 2, 3]);
  assert.deepEqual(PILLARS, [1, 4, 9, 11, 15]);
  assert.ok(BEATS.every((b) => b.q.endsWith("?")));
});

test("proyek baru kosong dan tidak terkunci apa pun", () => {
  const p = createProject("Uji");
  assert.equal(Object.keys(p.beats).length, 15);
  assert.deepEqual(progress(p),
    { filled: 0, total: 15, pillars: 0, pillarsTotal: 5, scenes: 0, loose: 0 });
  const c = checkProject(p);
  assert.equal(c.emptyBeats.length, 15);
  assert.equal(c.emptyPillars.length, 5);
});

test("adegan lepas bisa ditempel, dipindah, dan dilepas lagi", () => {
  const p = createProject("Uji");
  const a = addScene(p, null, { title: "Hujan" });
  const b = addScene(p, 8, { title: "Rawon" });
  assert.equal(scenesOf(p, null).length, 1);

  assert.equal(moveScene(p, a.id, 8), true);
  assert.deepEqual(scenesOf(p, 8).map((s) => s.title), ["Rawon", "Hujan"]);
  assert.equal(scenesOf(p, null).length, 0);

  assert.equal(moveScene(p, a.id, 9), true);
  assert.deepEqual(scenesOf(p, 8).map((s) => s.id), [b.id]);
  assert.equal(scenesOf(p, 9)[0].order, 0);

  assert.equal(moveScene(p, a.id, null), true);
  assert.equal(scenesOf(p, null)[0].id, a.id);
  assert.equal(moveScene(p, a.id, 99), false); // ketukan yang tidak ada
});

test("urut ulang di dalam satu ketukan", () => {
  const p = createProject("Uji");
  const [a, b, c] = ["A", "B", "C"].map((t) => addScene(p, 8, { title: t }));
  assert.equal(reorderScene(p, c.id, -1), true);
  assert.deepEqual(scenesOf(p, 8).map((s) => s.title), ["A", "C", "B"]);
  assert.equal(reorderScene(p, a.id, -1), false); // sudah paling atas
  removeScene(p, c.id);
  assert.deepEqual(scenesOf(p, 8).map((s) => [s.title, s.order]), [["A", 0], ["B", 1]]);
  assert.ok(b);
});

test("ketukan berisi adegan dianggap terisi meski teksnya kosong", () => {
  const p = createProject("Uji");
  addScene(p, 1, { title: "Pembuka" });
  p.beats[4].text = "Surat dari bank.";
  assert.equal(progress(p).filled, 2);
  assert.equal(progress(p).pillars, 2);
});

test("Periksa menghitung dari data sungguhan, tanpa skor", () => {
  const p = createProject("Uji");
  p.beats[1].text = "Sendirian.";
  p.beats[15].text = "Semeja dengan satu gang.";
  addScene(p, 8, { title: "Datar" });                                  // tanpa perubahan, tanpa kait
  addScene(p, 8, { title: "Naik", emotion: "naik", hook: "Map Rani." });
  addScene(p, null, { title: "Lepas" });
  const c = checkProject(p);
  assert.equal(c.looseScenes.length, 1);
  assert.deepEqual(c.withoutChange.map((s) => s.title), ["Datar"]);
  assert.deepEqual(c.withoutHook.map((s) => s.title), ["Datar"]);
  assert.equal(c.acts[1].scenes, 2);
  assert.equal(c.opening, "Sendirian.");
  assert.equal("score" in c, false);
});

test("tokoh yang dihapus lepas dari adegan", () => {
  const p = createProject("Uji");
  const t = addCharacter(p, { name: "Laras" });
  const s = addScene(p, 8, { characterIds: [t.id] });
  assert.equal(removeCharacter(p, t.id), true);
  assert.deepEqual(s.characterIds, []);
});

test("ekspor dan impor JSON bolak-balik utuh", () => {
  const p = exampleProject();
  const [back] = importJSON(exportJSON([p]));
  assert.deepEqual(back, p);
});

test("impor berkas rusak ditolak dengan pesan manusia", () => {
  assert.throws(() => importJSON("bukan json"), /bukan JSON/);
  assert.throws(() => importJSON('{"halo":1}'), /Tidak ada proyek/);
  const [p] = importJSON(JSON.stringify({ projects: [{ title: "Lama", beats: { 1: "teks" },
    scenes: [{ title: "Aneh", beatId: 77, emotion: "meledak" }] }] }));
  assert.equal(p.beats[1].text, "teks");
  assert.equal(p.scenes[0].beatId, null);      // ketukan tidak dikenal jadi lepas
  assert.equal(p.scenes[0].emotion, "datar");
});

test("Markdown memuat babak, ketukan, adegan, dan adegan lepas", () => {
  const md = projectToMarkdown(exampleProject());
  for (const s of ["# Warung Terakhir", "## Babak Satu", "### 4. Katalis",
                   "Surat dari bank", "## Adegan lepas", "Hujan dan becak Pakde",
                   "Kait lanjutan"]) {
    assert.ok(md.includes(s), `Markdown kehilangan: ${s}`);
  }
});

test("cerita contoh hidup tapi belum lengkap", () => {
  const p = exampleProject();
  const g = progress(p);
  assert.equal(g.pillars, 5);
  assert.ok(g.filled < 15);
  assert.equal(g.loose, 2);
  assert.equal(p.characters.length, 3);
});

import { beatWordCount, countWords, sceneWordCount } from "../js/model.js";

test("jumlah kata adegan: isi adegan saja, bukan judul atau perkiraan", () => {
  const p = createProject("Uji");
  const s = addScene(p, 1, { title: "Judul yang panjang sekali", words: "2000",
    what: "Satu dua tiga.", change: "Empat lima", hook: "Enam",
    want: "Tujuh", obstacle: "Delapan", note: "Sembilan sepuluh" });
  assert.equal(sceneWordCount(s), 10);
  assert.equal(countWords("  spasi   ganda\nbaris "), 3);
  assert.equal(countWords(""), 0);
});

test("jumlah kata beat dari adegannya, bukan teks ketukan atau adegan lepas", () => {
  const p = createProject("Uji");
  p.beats[1].text = "Teks ketukan yang panjang tidak ikut dihitung sama sekali.";
  addScene(p, 1, { what: "Satu dua tiga" });
  addScene(p, 1, { what: "Empat lima", hook: "Enam" });
  addScene(p, null, { what: "Lepas tidak masuk beat mana pun" });
  assert.equal(beatWordCount(p, 1), 6);
  assert.equal(beatWordCount(p, 2), 0);
});

test("data lama tanpa catatan waktu tetap terbaca, tanpa tanggal karangan", () => {
  const [p] = importJSON(JSON.stringify({ projects: [{ title: "Lama",
    beats: { 1: { text: "Pembuka", note: "" } },
    scenes: [{ title: "Adegan", beatId: 1, what: "Terjadi sesuatu" }] }] }));
  assert.equal(p.beats[1].startedAt, null);
  assert.equal(p.scenes[0].createdAt, null);
  assert.equal(beatWordCount(p, 1), 2);
  const [back] = importJSON(exportJSON([p]));
  assert.deepEqual(back, p);
});

import { parseLegacyGenre, projectWordCount } from "../js/model.js";

test("migrasi genre lama: tag dikenal diangkat, sisanya nada, tidak ada yang hilang", () => {
  assert.deepEqual(parseLegacyGenre("Drama hangat, sedikit komedi"),
    { genres: ["Drama", "Komedi"], tone: "hangat" });
  assert.deepEqual(parseLegacyGenre("Fiksi ilmiah / Thriller gelap"),
    { genres: ["Fiksi ilmiah", "Thriller"], tone: "gelap" });
  // Tidak dikenal: utuh jadi nada, bukan dikarang jadi tag.
  assert.deepEqual(parseLegacyGenre("Realisme magis kampung"),
    { genres: [], tone: "Realisme magis kampung" });
  assert.deepEqual(parseLegacyGenre(""), { genres: [], tone: "" });

  const [lama] = importJSON(JSON.stringify({ projects: [{
    title: "Lama", genre: "Drama hangat, sedikit komedi", theme: "Pulang.",
    beats: {}, scenes: [] }] }));
  assert.deepEqual(lama.genres, ["Drama", "Komedi"]);
  assert.equal(lama.tone, "hangat");
  assert.equal(lama.genre, "Drama hangat, sedikit komedi"); // teks lama disimpan
  const [back] = importJSON(exportJSON([lama]));
  assert.deepEqual(back, lama);

  // Data baru yang sengaja dikosongkan tidak diurai ulang dari teks lama.
  lama.genres = []; lama.tone = "";
  const [kosong] = importJSON(exportJSON([lama]));
  assert.deepEqual(kosong.genres, []);
  assert.equal(kosong.tone, "");
});

test("total kata cerita termasuk adegan lepas, Markdown membawa identitas", () => {
  const p = exampleProject();
  assert.deepEqual(p.genres, ["Drama", "Komedi"]);
  assert.equal(p.tone, "hangat");
  assert.ok(projectWordCount(p) > 0);
  const lepas = scenesOf(p, null).length;
  assert.ok(lepas > 0);
  const md = projectToMarkdown(p);
  for (const s of ["**Genre:** Drama, Komedi", "**Nada:** hangat",
                   "**Tema:** Pulang bukan berarti kalah.",
                   "**Janji kepada pembaca:**", "**Bentuk:** Cerita bersambung",
                   "**Perkiraan:** 24 bab"]) {
    assert.ok(md.includes(s), `Markdown kehilangan: ${s}`);
  }
  p.note = "Catatan bebas uji.";
  assert.ok(projectToMarkdown(p).includes("Catatan bebas uji."));
});

import {
  addComment, commentAnchor, refreshCommentAnchors, removeComment,
  setCommentResolved,
} from "../js/model.js";

test("komentar isi adegan: tambah, jangkar, selesai, hapus, ekspor-impor", () => {
  const p = createProject("Uji komentar");
  const s = addScene(p, null, {
    title: "Pagi",
    what: "Laras membuka warung. Gang masih sepi. Laras membuka warung.",
  });
  const beforeWords = sceneWordCount(s);
  const quote = "Gang masih sepi.";
  const start = s.what.indexOf(quote);
  const c = addComment(s, {
    id: "k1", quote, start, end: start + quote.length,
    text: "Sepinya perlu bunyi kecil.", createdAt: "2026-12-25T00:00:00.000Z",
  });
  assert.equal(c.resolved, false);
  assert.equal(sceneWordCount(s), beforeWords); // komentar bukan isi adegan
  assert.equal(addComment(s, { quote, start, text: "   " }), null);
  assert.equal(addComment(s, { quote: " ", start: 0, text: "Isi" }), null);

  // Teks ditambah di depan: kutipan yang sama diikuti posisinya.
  s.what = `Pagi sekali. ${s.what}`;
  assert.equal(refreshCommentAnchors(s), true);
  assert.equal(s.what.slice(c.start, c.end), quote);
  assert.equal(commentAnchor(s, c).attached, true);

  // Kutipan ganda: yang terdekat posisi lama, bukan yang pertama.
  const repeated = "Laras membuka warung.";
  const second = s.what.lastIndexOf(repeated);
  const dup = addComment(s, {
    id: "k2", quote: repeated, start: second, end: second + repeated.length,
    text: "Pengulangan ini sengaja?",
  });
  assert.equal(commentAnchor(s, dup).start, second);

  // Kutipan hilang: tidak menempel, komentar dan kutipannya tetap ada.
  s.what = s.what.replace(quote, "Gang mulai ramai.");
  assert.deepEqual(commentAnchor(s, c), { attached: false, start: -1, end: -1 });
  assert.equal(s.comments.find((x) => x.id === "k1").quote, quote);

  assert.equal(setCommentResolved(s, "k1", true, "2026-12-25T01:00:00.000Z"), true);
  assert.equal(c.resolvedAt, "2026-12-25T01:00:00.000Z");
  assert.equal(setCommentResolved(s, "k1", false), true);
  assert.equal(c.resolvedAt, null);

  const [back] = importJSON(exportJSON([p]));
  assert.deepEqual(back.scenes[0].comments, s.comments);
  assert.equal(removeComment(s, "k2"), true);
  assert.equal(removeComment(s, "tidak-ada"), false);
});

test("proyek lama tanpa comments terbaca sebagai daftar kosong", () => {
  const [p] = importJSON(JSON.stringify({ projects: [{
    title: "Lama", beats: {},
    scenes: [{ title: "Adegan", beatId: null, what: "Satu kalimat." }],
  }] }));
  assert.deepEqual(p.scenes[0].comments, []);
  const [back] = importJSON(exportJSON([p]));
  assert.deepEqual(back, p);
});
