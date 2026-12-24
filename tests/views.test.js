// Render layar utama: pattern tag yang dikunci user, tanpa sisa lama.
import test from "node:test";
import assert from "node:assert/strict";
import { BEATS, beatById, createProject, scenesOf } from "../js/model.js";
import { exampleProject } from "../js/example.js";
import {
  beatView, boardView, characterView, charactersView, checkView,
  identityView, looseView, projectsView, sceneView,
} from "../js/views.js";

const clean = (html) => {
  assert.ok(!html.includes("undefined"), "ada undefined");
  assert.ok(!html.includes("NaN"), "ada NaN");
  return html;
};
const count = (s, x) => s.split(x).length - 1;

test("daftar cerita: logline utuh dan tag berwarna", () => {
  const p = exampleProject();
  const h = clean(projectsView([p]));
  assert.ok(h.includes(p.logline));
  assert.ok(h.includes('tag beat">12/15 ketukan'));
  assert.ok(h.includes('tag scene">7 adegan'));
  assert.ok(h.includes('tag loose">2 lepas'));
  assert.ok(h.includes("story-date"));
});

test("papan: logline, tag lepas bisa diketuk, lima lingkaran, FAB, tanpa baris lepas", () => {
  const h = clean(boardView(exampleProject()));
  assert.ok(h.includes("board-logline"));
  assert.ok(h.includes('data-action="open-loose"'));
  assert.ok(h.includes("2 lepas ›"));
  assert.equal(count(h, "pillar-no"), 5);
  assert.equal(count(h, 'class="fab"'), 1);
  assert.equal(count(h, "beat-row"), 15);
  assert.ok(!h.includes("loose-row"));
  assert.ok(!h.includes('class="dot"'));
  assert.ok(!/hari|minggu|terakhir diubah/.test(h.replace(/sehari|kemarin/g, "")) ||
    !h.includes("tag time"));
});

test("papan kosong: logline redup bisa diketuk, tanpa tag lepas", () => {
  const h = clean(boardView(createProject("Baru")));
  assert.ok(h.includes("Belum ada logline"));
  assert.ok(!h.includes("lepas ›"));
  assert.ok(h.includes("0 adegan"));
  assert.ok(h.includes("0 kata"));
});

test("detail beat: ikon i, bubble, tag, FAB, tanpa panah pengurut", () => {
  const p = exampleProject();
  for (const b of BEATS) clean(beatView(p, b));
  const h = beatView(p, beatById(1));
  assert.ok(h.includes("info-btn") && h.includes("info-bubble"));
  assert.ok(h.includes(beatById(1).q));
  assert.ok(h.includes("pillar-no detail"));
  assert.ok(h.includes("Telepon yang dibiarkan berdering"));
  assert.ok(h.includes("↘ turun"));
  assert.ok(!h.includes("scene-up"));
  assert.ok(!h.includes("tiang utama</p>"));
  assert.equal(count(h, 'class="fab"'), 1);
});

test("form adegan: chip rumah, pemilih, kata hidup, detail terlipat, tanpa FAB", () => {
  const p = exampleProject();
  const s = scenesOf(p, 1)[0];
  const h = clean(sceneView(p, s));
  assert.ok(h.includes("home-chip") && h.includes("Gambar Pembuka"));
  assert.ok(h.includes("picker-sheet") && h.includes("Rumah adegan"));
  assert.equal(count(h, "picker-row"), 16); // Lepas + 15 beat
  assert.ok(h.includes("data-word-count"));
  assert.ok(h.includes("Yang berubah") && h.includes("Kait lanjutan"));
  assert.ok(h.includes('<details class="detail">'));
  assert.ok(!h.includes('class="fab"'));
  assert.ok(!h.includes("segments"));
  const loose = clean(sceneView(p, scenesOf(p, null)[0]));
  assert.ok(loose.includes('tag loose">Lepas'));
});

test("layar lain tetap hidup", () => {
  const p = exampleProject();
  for (const h of [identityView(p), charactersView(p), checkView(p),
                   looseView(p), characterView(p, p.characters[0]),
                   projectsView([])]) clean(h);
});

test("layar Cerita: judul sekali, empat tag, baris ringkas, satu ekspor", () => {
  const p = exampleProject();
  const h = clean(identityView(p));
  assert.equal(count(h, "Warung Terakhir di Ujung Gang"), 1); // tidak dobel
  assert.ok(h.includes('tag beat">12/15 ketukan'));
  assert.ok(h.includes('tag scene">7 adegan'));
  assert.ok(h.includes('tag loose">2 lepas'));
  assert.ok(/tag word">\d+ kata/.test(h));
  assert.ok(h.includes("logline-body") && h.includes("theme-body"));
  assert.ok(h.includes("Pulang bukan berarti kalah."));
  for (const sheet of ["genre", "janji", "bentuk", "perkiraan", "ekspor"]) {
    assert.ok(h.includes(`data-sheet="${sheet}"`), `lembar ${sheet} hilang`);
  }
  assert.ok(h.includes('tag beat">Drama') && h.includes('tag beat">Komedi'));
  assert.ok(h.includes("meta-tone") && h.includes("hangat"));
  assert.ok(h.includes("is-promise"));
  assert.ok(h.includes("Markdown · JSON"));
  assert.equal(count(h, 'data-action="export-md"'), 1);
  assert.equal(count(h, 'data-action="export-project"'), 1);
  assert.ok(!h.includes("<details"));        // lipatan Detail/Lainnya hilang
  assert.ok(!h.includes('class="fab"'));
  assert.ok(h.includes("Hapus cerita ini"));
  assert.ok(h.includes("Slice of life") && h.includes("data-custom-genre"));
  assert.ok(h.includes("Cerita bersambung") && h.includes("Lainnya"));
});

test("layar Cerita kosong: Belum diisi, tanpa tag lepas", () => {
  const h = clean(identityView(createProject("")));
  assert.equal(count(h, "Belum diisi"), 4);
  assert.ok(!h.includes(" lepas<"));
  assert.ok(h.includes("Logline: siapa"));
});

test("dasar daftar cerita: satu baris Cadangan berlembar, contoh senyap", () => {
  const h = clean(projectsView([exampleProject()]));
  assert.ok(h.includes('data-sheet="cadangan"'));
  assert.ok(h.includes("Ekspor · Impor"));
  assert.equal(count(h, 'data-action="export-all"'), 1);
  assert.equal(count(h, 'data-action="import"'), 1);
  assert.ok(h.includes("Cerita contoh"));
  assert.ok(h.includes("Tersimpan di perangkat ini saja."));
  assert.ok(!h.includes("Ekspor cadangan sesekali"));
  assert.ok(!h.includes("footer-actions"));
});

test("layar kosong: tengah, grafit, cadangan sederhana di dasar", () => {
  const h = clean(projectsView([]));
  assert.ok(h.includes("empty-screen") && h.includes("empty-center"));
  assert.ok(h.includes("Mulai dari gambaran besar, atau satu adegan yang sudah kebayang."));
  assert.ok(h.includes('class="btn empty-main"'));
  assert.ok(h.includes("Muat cerita contoh"));
  assert.ok(h.includes("Cerita tersimpan di perangkat ini saja."));
  assert.ok(h.includes("Impor cadangan"));
  assert.ok(!h.includes("export-all"));       // tanpa ekspor saat kosong
  assert.ok(!h.includes("btn solid"));
});

test("Tokoh: daftar bertag dan FAB, detail pola Cerita + hadir", () => {
  const p = exampleProject();
  const list = clean(charactersView(p));
  assert.ok(list.includes('tag role">Tokoh utama'));
  assert.ok(list.includes('tag scene">6 adegan'));
  assert.ok(list.includes('tag scene zero">0 adegan'));
  assert.equal(count(list, 'class="fab"'), 1);
  assert.ok(clean(charactersView(createProject(""))).includes("Belum ada tokoh."));

  const h = clean(characterView(p, p.characters[0]));
  assert.equal(count(h, "character-meta-row"), 4);
  for (const sheet of ["peran", "keinginan", "kebutuhan", "luka"])
    assert.ok(h.includes(`data-sheet="${sheet}"`), `lembar ${sheet} hilang`);
  assert.ok(h.includes("Keinginan yang terlihat"));
  assert.ok(h.includes("Kebutuhan yang sebenarnya"));
  assert.ok(h.includes("Luka atau kekurangan"));
  assert.ok(h.includes("Hadir di adegan"));
  assert.ok(h.includes("pillar-no"));         // lingkaran tiang bahasa papan
  assert.ok(h.includes("Telepon yang dibiarkan berdering"));
  assert.ok(!h.includes('class="fab"'));
  assert.ok(h.includes("Hapus tokoh ini"));

  // Peran lama bebas utuh sebagai Lainnya, tidak dipangkas.
  const rani = clean(characterView(p, p.characters[2]));
  assert.ok(rani.includes("Lawan yang masuk akal"));
  assert.ok(rani.includes('data-value="Lainnya"\n          aria-pressed="true"') ||
    /Lainnya"[^>]*aria-pressed="true"/.test(rani));
  assert.ok(rani.includes('data-custom-role value="Lawan yang masuk akal"'));
});

test("adegan lepas: kepala bertag amber, baris beat, FAB, tanpa panah", () => {
  const p = exampleProject();
  const h = clean(looseView(p));
  assert.ok(h.includes('tag loose">2 adegan'));
  assert.equal(count(h, "scene-row"), 2);
  assert.ok(h.includes("tag word") && h.includes("emo-tag"));
  assert.equal(count(h, 'class="fab"'), 1);
  assert.ok(!h.includes("scene-up") && !h.includes("btn solid"));
  assert.ok(clean(looseView(createProject(""))).includes("Belum ada adegan lepas."));
  // Urutan adegan lepas tetap bisa diganti dari editornya.
  const editor = clean(sceneView(p, scenesOf(p, null)[0]));
  assert.ok(editor.includes("scene-up") && editor.includes("scene-down"));
});

test("Periksa: bahasa papan, tag jumlah, bersih tidak tampil, tanpa skor", () => {
  const p = exampleProject();
  const h = clean(checkView(p));
  assert.ok(h.includes("Lima tiangnya berdiri."));
  assert.ok(h.includes('tag beat">3 ketukan'));
  assert.ok(h.includes('tag loose">2 lepas'));
  assert.ok(h.includes("check-beat-row") && h.includes("present-row"));
  assert.ok(h.includes("pillar-no"));          // adegan di tiang 11
  assert.ok(h.includes("Keseimbangan babak") && h.includes("bar-tags"));
  assert.ok(h.includes("Awal dan akhir") && h.includes("Ingin") && h.includes("Butuh"));
  assert.ok(!h.includes("Tanpa perubahan"));   // bagian bersih absen
  assert.ok(!h.includes("%") || !/\d+%/.test(h.replace(/width:\d+%/g, "")));
  assert.ok(!h.includes('class="fab"'));
  const empty = clean(checkView(createProject("")));
  assert.ok(empty.includes("Tiang yang belum berdiri"));
  assert.ok(empty.includes("Belum diisi."));
});

import {
  cadanganSheet, desktopBoardView, desktopHead, desktopHomeView,
  desktopSidebar, desktopStageView, desktopTabs,
} from "../js/views.js";

test("desktop: rel kiri, tab, kepala, bidang adegan kiri + papan kanan", () => {
  const p = exampleProject();
  const side = clean(desktopSidebar([p], p.id, { dot: "pending" }));
  assert.ok(side.includes("Papan Cerita") && side.includes("Cerita baru"));
  assert.ok(side.includes("Warung Terakhir di Ujung Gang"));
  assert.ok(side.includes('tag beat">12/15 ketukan'));
  assert.ok(side.includes("Cadangan") && side.includes("Cerita contoh"));
  assert.ok(side.includes("Pengaturan") && side.includes("sync-dot pending"));
  assert.ok(side.includes("is-selected"));

  const tabs = clean(desktopTabs("papan"));
  for (const label of ["Cerita", "Papan", "Tokoh", "Periksa"])
    assert.ok(tabs.includes(`>${label}</button>`), `tab ${label} hilang`);
  assert.ok(tabs.includes('data-id="papan" aria-current="page"'));

  const head = clean(desktopHead(p));
  assert.ok(head.includes(p.title) && head.includes(p.logline));
  assert.ok(/tag word">\d+ kata/.test(head));

  // Kolom papan kanan: 15 ketukan tiga babak bertumpuk, jalur lepas,
  // baris terpilih tertandai, tombol + lepas tanpa FAB dobel.
  const looseId = scenesOf(p, null)[0].id;
  const board = clean(desktopBoardView(p, { beatId: 9, sceneId: looseId }));
  assert.ok(board.includes("board-rail-head") && board.includes(">Papan</h2>"));
  assert.equal(count(board, 'class="act"'), 3);
  assert.equal(count(board, "beat-row"), 15);
  assert.equal(count(board, "pillar-no"), 5);
  assert.ok(board.includes("loose-lane") && board.includes("Adegan lepas"));
  assert.ok(board.includes("2 lepas"));
  assert.equal(count(board, "is-selected"), 2);   // ketukan + adegan lepas
  assert.ok(board.includes('class="rail-add"'));
  assert.ok(!board.includes('class="fab"'));

  // Bidang besar kiri sebelum memilih: label kecil + daftar garis
  // rambut dibuka baris tambah, tanpa tombol gelap besar dan tanpa
  // kalimat penjelasan. Tombol + papan disembunyikan di keadaan ini.
  const stage = clean(desktopStageView(p));
  assert.ok(stage.includes("stage-head") && stage.includes("Adegan lepas"));
  assert.ok(stage.includes("stage-add") && stage.includes("Adegan lepas baru"));
  assert.ok(!stage.includes("empty-main") && !stage.includes("stage-empty"));
  assert.ok(!stage.includes("Pilih ketukan atau adegan"));
  assert.equal(count(stage, "scene-row"), 2);
  const stageEmpty = clean(desktopStageView(createProject("")));
  assert.ok(stageEmpty.includes("stage-add"));
  assert.ok(stageEmpty.includes("Belum ada adegan lepas."));
  assert.ok(!stageEmpty.includes("empty-main"));
  assert.ok(!stageEmpty.includes("scene-row"));
  assert.ok(!clean(desktopBoardView(p, { showAdd: false })).includes("rail-add"));

  const empty = clean(desktopBoardView(createProject("")));
  assert.ok(empty.includes("Belum ada adegan lepas."));
  assert.ok(clean(desktopHomeView()).includes("Pilih cerita di kiri"));
  assert.ok(clean(cadanganSheet()).includes('data-sheet="cadangan"'));
  assert.ok(clean(desktopSidebar([], "")).includes("Belum ada cerita."));
});

import { addComment, setCommentResolved } from "../js/model.js";
import { commentsListHTML, sceneBodyHighlightHTML } from "../js/views.js";

test("komentar adegan: sorotan, daftar, selesai tanpa sorotan, tidak menempel", () => {
  const p = createProject("Uji");
  const s = scenesOf(p, null)[0] || null;
  assert.equal(s, null);
  const scene = { id: "s1", beatId: null, order: 0, title: "Pagi",
    what: "Laras membuka warung. Gang masih sepi.", emotion: "datar",
    change: "", hook: "", want: "", obstacle: "", words: "", status: "ide",
    characterIds: [], comments: [], note: "" };
  p.scenes.push(scene);
  const quote = "Gang masih sepi.";
  const start = scene.what.indexOf(quote);
  addComment(scene, { id: "k1", quote, start, end: start + quote.length,
    text: "Tambah bunyi kecil.", createdAt: "2026-12-25T00:00:00.000Z" });

  const h = clean(sceneView(p, scene));
  assert.ok(h.includes("scene-body-wrap") && h.includes("data-scene-backdrop"));
  assert.ok(h.includes('data-action="open-comment-new"'));
  assert.ok(h.includes("comment-mark") && h.includes(quote));
  assert.ok(h.includes("Komentar") && h.includes("1 belum selesai"));
  assert.ok(h.includes("Tambah bunyi kecil."));
  assert.ok(h.includes('data-sheet="comment-new"'));
  assert.ok(h.includes('data-sheet="comment-k1"'));
  assert.ok(h.includes("Tandai selesai") && h.includes("Hapus"));

  setCommentResolved(scene, "k1", true);
  assert.ok(!sceneBodyHighlightHTML(scene).includes("comment-mark"));
  assert.ok(commentsListHTML(scene).includes("Selesai"));
  assert.ok(commentsListHTML(scene).includes("Buka lagi"));

  setCommentResolved(scene, "k1", false);
  scene.what = "Laras membuka warung. Gang mulai ramai.";
  assert.ok(!sceneBodyHighlightHTML(scene).includes("comment-mark"));
  const detached = commentsListHTML(scene);
  assert.ok(detached.includes("Tidak menempel"));
  assert.ok(detached.includes(quote)); // kutipan tetap terbaca
});
