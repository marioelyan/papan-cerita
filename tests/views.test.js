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
