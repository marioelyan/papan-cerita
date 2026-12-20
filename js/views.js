// views.js — semua layar sebagai fungsi murni: data masuk, HTML keluar.
// Kejadian (ketukan, isian) ditangani app.js lewat atribut data-action.
//
// Bahasa tampilannya sengaja kurus: daftar datar, garis rambut, dan
// tipografi. Tidak ada kartu bertumpuk dan tidak ada kalimat penjelas
// di layar kerja — kata-kata hanya muncul saat orang memang sedang
// belajar, misalnya pertanyaan pemandu di layar ketukan.

import {
  ACTS, BEATS, EMOTIONS, STATUSES, beatById, beatFilled, checkProject,
  isPillar, progress, scenesOf,
} from "./model.js";

export const esc = (v) => String(v ?? "")
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;");

const when = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d) ? "" : d.toLocaleDateString("id-ID",
    { day: "numeric", month: "short", year: "numeric" });
};

const field = (label, inner, small = "") =>
  `<label class="field"><span>${label}${small ? `<small>${small}</small>` : ""}</span>${inner}</label>`;

const text = (attrs, value, ph = "") =>
  `<input type="text" ${attrs} value="${esc(value)}" placeholder="${esc(ph)}" autocomplete="off">`;

const area = (attrs, value, ph = "", cls = "") =>
  `<textarea class="${cls}" ${attrs} placeholder="${esc(ph)}">${esc(value)}</textarea>`;

// Kepala bagian: label kecil, dan satu aksi teks di kanan bila perlu.
const head = (title, action = "") =>
  `<div class="section-head"><h2>${title}</h2>${action}</div>`;

const addBtn = (label, attrs) =>
  `<button class="text-btn" ${attrs}>+ ${label}</button>`;

// --- Daftar proyek ----------------------------------------------------------

export function projectsView(projects) {
  const rows = projects.map((p) => {
    const g = progress(p);
    return `<button class="row-item" data-action="open-project" data-id="${p.id}">
      <span class="row-main">
        <span class="row-title">${esc(p.title) || "Tanpa judul"}</span>
        ${p.logline.trim() ? `<span class="row-sub">${esc(p.logline)}</span>` : ""}
        <span class="row-meta">${g.filled}/15 ketukan · ${g.scenes} adegan${g.loose ? ` · ${g.loose} lepas` : ""} · ${when(p.updatedAt)}</span>
      </span>
    </button>`;
  }).join("");

  return `
    <div class="page-head">
      <h1>Papan Cerita</h1>
      ${projects.length ? addBtn("Cerita baru", `data-action="new-project"`) : ""}
    </div>
    ${projects.length ? `<div class="list">${rows}</div>` : `
      <p class="quiet">Belum ada cerita.</p>
      <button class="btn solid wide" data-action="new-project">Cerita baru</button>
      <button class="btn wide" data-action="load-example">Muat cerita contoh</button>`}
    <div class="footer-actions">
      <button class="text-btn muted-btn" data-action="export-all">Ekspor cadangan</button>
      <button class="text-btn muted-btn" data-action="import">Impor</button>
      ${projects.length ? `<button class="text-btn muted-btn" data-action="load-example">Cerita contoh</button>` : ""}
    </div>
    <p class="footnote">Tersimpan di perangkat ini saja. Ekspor cadangan sesekali.</p>`;
}

// --- Cerita (identitas) -----------------------------------------------------

export function identityView(p) {
  const f = (k) => `data-field="${k}"`;
  return `
    <input class="title" type="text" ${f("title")} value="${esc(p.title)}"
      placeholder="Judul kerja" autocomplete="off">
    ${field("Logline", area(f("logline"), p.logline,
      "Siapa, mau apa, apa yang menghalangi.", "big"))}
    ${field("Genre dan nada", text(f("genre"), p.genre, "Drama hangat, misteri, komedi…"))}
    ${field("Tema", text(f("theme"), p.theme, "Cerita ini sebenarnya tentang apa?"))}
    <details ${p.promise || p.form || p.target || p.note ? "open" : ""}>
      <summary>Lainnya</summary>
      ${field("Janji kepada pembaca", area(f("promise"), p.promise,
        "Kenikmatan apa yang mereka dapat kalau lanjut membaca?"))}
      ${field("Bentuk", text(f("form"), p.form, "Cerita bersambung, novel, film, cerita pendek"))}
      ${field("Perkiraan", text(f("target"), p.target, "24 bab, 40 adegan, bebas"))}
      ${field("Catatan bebas", area(f("note"), p.note, "Apa pun yang belum punya tempat."))}
    </details>
    <div class="list actions-list">
      <button class="row-item slim" data-action="export-md">
        <span class="row-main"><span class="row-title plain">Ekspor kerangka</span></span>
        <span class="row-end">Markdown</span></button>
      <button class="row-item slim" data-action="export-project">
        <span class="row-main"><span class="row-title plain">Ekspor proyek ini</span></span>
        <span class="row-end">JSON</span></button>
    </div>
    <button class="text-btn danger" data-action="delete-project">Hapus cerita ini</button>`;
}

// --- Papan ------------------------------------------------------------------

function beatRow(p, b) {
  const v = p.beats[b.id];
  const scenes = scenesOf(p, b.id);
  const preview = v.text.trim() || scenes[0]?.title?.trim() || "";
  return `<button class="beat-row${isPillar(b.id) ? " pillar" : ""}${preview ? "" : " is-empty"}"
      data-action="open-beat" data-id="${b.id}">
    <span class="no">${b.id}</span>
    <span class="row-main">
      <span class="row-title">${b.name}${isPillar(b.id) ? `<span class="dot" title="Tiang utama"></span>` : ""}</span>
      <span class="row-sub">${preview ? esc(preview) : esc(b.q)}</span>
    </span>
    ${scenes.length ? `<span class="row-end">${scenes.length}</span>` : ""}
  </button>`;
}

export function boardView(p) {
  const loose = scenesOf(p, null);
  return `
    <div class="loose-row">
      <button class="loose-main" data-action="open-loose">
        Adegan lepas${loose.length ? `<span class="count">${loose.length}</span>` : ""}
      </button>
      <button class="plus" data-action="add-scene" data-beat=""
        aria-label="Tambah adegan lepas">+</button>
    </div>

    ${ACTS.map((act) => `
      <section class="act">
        <h2 class="act-label">${act.name}</h2>
        <div class="list">${BEATS.filter((b) => b.act === act.n).map((b) => beatRow(p, b)).join("")}</div>
      </section>`).join("")}`;
}

// --- Adegan -----------------------------------------------------------------

export function sceneCard(s, i, total) {
  const e = EMOTIONS[s.emotion];
  return `<div class="scene-row">
    <button class="row-main scene-main" data-action="open-scene" data-id="${s.id}">
      <span class="row-title"><span class="emo ${s.emotion}">${e.mark}</span>${esc(s.title) || "Adegan tanpa judul"}</span>
      ${s.what.trim() ? `<span class="row-sub">${esc(s.what)}</span>` : ""}
    </button>
    <span class="order">
      <button data-action="scene-up" data-id="${s.id}" ${i === 0 ? "disabled" : ""}
        aria-label="Naikkan">↑</button>
      <button data-action="scene-down" data-id="${s.id}" ${i === total - 1 ? "disabled" : ""}
        aria-label="Turunkan">↓</button>
    </span>
  </div>`;
}

const sceneList = (list) => list.length
  ? `<div class="list">${list.map((s, i) => sceneCard(s, i, list.length)).join("")}</div>`
  : `<p class="quiet">Belum ada adegan.</p>`;

export function beatView(p, b) {
  const v = p.beats[b.id];
  const scenes = scenesOf(p, b.id);
  return `
    <p class="kicker">${ACTS[b.act - 1].name}${isPillar(b.id) ? " · tiang utama" : ""}</p>
    <p class="question">${esc(b.q)}</p>
    ${area(`data-beat-field="text"`, v.text, "Satu kalimat juga cukup.", "big bare")}
    ${head(scenes.length ? `Adegan · ${scenes.length}` : "Adegan",
      addBtn("Adegan", `data-action="add-scene" data-beat="${b.id}"`))}
    ${sceneList(scenes)}
    <details ${v.note ? "open" : ""}>
      <summary>Catatan</summary>
      ${area(`data-beat-field="note"`, v.note, "Keraguan, pilihan lain, hal yang belum diputuskan.")}
    </details>
    <div class="prev-next">
      ${b.id > 1 ? `<button class="text-btn muted-btn" data-action="open-beat" data-id="${b.id - 1}">‹ ${beatById(b.id - 1).name}</button>` : "<span></span>"}
      ${b.id < 15 ? `<button class="text-btn muted-btn" data-action="open-beat" data-id="${b.id + 1}">${beatById(b.id + 1).name} ›</button>` : ""}
    </div>`;
}

export function looseView(p) {
  return `
    ${sceneList(scenesOf(p, null))}
    <button class="btn solid wide" data-action="add-scene" data-beat="">Adegan lepas baru</button>`;
}

export function sceneView(p, s) {
  const f = (k) => `data-scene-field="${k}"`;
  const options = [
    `<option value="" ${s.beatId === null ? "selected" : ""}>Adegan lepas</option>`,
    ...BEATS.map((b) => `<option value="${b.id}" ${s.beatId === b.id ? "selected" : ""}>
      ${b.id}. ${b.name}</option>`),
  ].join("");
  return `
    <input class="title" type="text" ${f("title")} value="${esc(s.title)}"
      placeholder="Judul kerja adegan" autocomplete="off">
    ${field("Terjadi apa", area(f("what"), s.what, "Adegannya sendiri, seadanya.", "big"))}
    ${field("Arah emosi", `<div class="segments">${Object.entries(EMOTIONS).map(([k, e]) =>
      `<button data-action="set-emotion" data-value="${k}" aria-pressed="${s.emotion === k}">
        ${e.mark} ${e.label}</button>`).join("")}</div>`)}
    ${field("Yang berubah", area(f("change"), s.change, "Apa yang tidak sama lagi sesudah adegan ini?"))}
    ${field("Kait lanjutan", area(f("hook"), s.hook, "Kenapa pembaca membuka bab berikutnya?"))}
    ${field("Rumahnya", `<select data-action-change="move-scene">${options}</select>`)}

    <details>
      <summary>Tambah detail</summary>
      ${field("Tokoh ingin apa", text(f("want"), s.want))}
      ${field("Apa yang menghalangi", text(f("obstacle"), s.obstacle))}
      ${p.characters.length ? field("Tokoh hadir", `<div class="chips">${p.characters.map((c) =>
        `<button data-action="toggle-character" data-id="${c.id}"
          aria-pressed="${s.characterIds.includes(c.id)}">${esc(c.name) || "Tanpa nama"}</button>`).join("")}</div>`) : ""}
      ${field("Status", `<select data-scene-field="status">${STATUSES.map((x) =>
        `<option ${s.status === x ? "selected" : ""}>${x}</option>`).join("")}</select>`)}
      ${field("Perkiraan kata", text(f("words"), s.words, "Bebas, boleh kosong"))}
      ${field("Catatan", area(f("note"), s.note))}
    </details>
    <button class="text-btn danger" data-action="delete-scene">Hapus adegan ini</button>`;
}

// --- Tokoh ------------------------------------------------------------------

export function charactersView(p) {
  return `
    ${head("Tokoh", addBtn("Tokoh", `data-action="add-character"`))}
    ${p.characters.length ? `<div class="list">${p.characters.map((c) => `
      <button class="row-item" data-action="open-character" data-id="${c.id}">
        <span class="row-main">
          <span class="row-title">${esc(c.name) || "Tanpa nama"}</span>
          ${c.want.trim() ? `<span class="row-sub">${esc(c.want)}</span>`
            : c.summary.trim() ? `<span class="row-sub">${esc(c.summary)}</span>` : ""}
        </span>
        ${c.role ? `<span class="row-end">${esc(c.role)}</span>` : ""}
      </button>`).join("")}</div>`
      : `<p class="quiet">Belum ada tokoh.</p>`}`;
}

export function characterView(p, c) {
  const f = (k) => `data-character-field="${k}"`;
  return `
    <input class="title" type="text" ${f("name")} value="${esc(c.name)}"
      placeholder="Nama" autocomplete="off">
    ${field("Peran", text(f("role"), c.role, "Tokoh utama, pendukung, lawan…"))}
    ${field("Gambaran singkat", area(f("summary"), c.summary))}
    ${field("Keinginan yang terlihat", area(f("want"), c.want, "Yang dia kejar dan bisa dilihat pembaca."))}
    ${field("Kebutuhan yang sebenarnya", area(f("need"), c.need, "Yang dia butuhkan, sering tanpa dia sadari."))}
    ${field("Luka atau kekurangan", area(f("wound"), c.wound))}
    ${field("Catatan", area(f("note"), c.note))}
    <button class="text-btn danger" data-action="delete-character">Hapus tokoh ini</button>`;
}

// --- Periksa ----------------------------------------------------------------

export function checkView(p) {
  const c = checkProject(p);
  const item = (action, id, main, end = "") => `
    <button class="row-item slim" data-action="${action}" ${id != null ? `data-id="${id}"` : ""}>
      <span class="row-main"><span class="row-title plain">${main}</span></span>
      ${end ? `<span class="row-end">${end}</span>` : ""}
    </button>`;
  const sceneItem = (s) => item("open-scene", s.id,
    esc(s.title) || "Adegan tanpa judul",
    s.beatId ? `${s.beatId}. ${beatById(s.beatId).name}` : "Lepas");
  const max = Math.max(1, ...c.acts.map((a) => a.scenes));

  // Bagian yang bersih tidak ditampilkan sama sekali.
  const section = (title, rows) => rows
    ? `${head(title)}<div class="list">${rows}</div>` : "";

  const pair = (a, av, b, bv) => `
    <div class="pair">
      <div><span class="label">${a}</span>
        <p>${av ? esc(av) : `<span class="empty">Belum diisi.</span>`}</p></div>
      <div><span class="label">${b}</span>
        <p>${bv ? esc(bv) : `<span class="empty">Belum diisi.</span>`}</p></div>
    </div>`;

  return `
    ${c.emptyPillars.length
      ? section("Tiang yang belum berdiri",
          c.emptyPillars.map((b) => item("open-beat", b.id, `${b.id}. ${b.name}`)).join(""))
      : `<p class="quiet strong">Lima tiangnya berdiri.</p>`}

    ${section("Ketukan kosong",
      c.emptyBeats.filter((b) => !isPillar(b.id))
        .map((b) => item("open-beat", b.id, `${b.id}. ${b.name}`)).join(""))}

    ${section("Adegan lepas", c.looseScenes.map(sceneItem).join(""))}
    ${section("Tanpa perubahan", c.withoutChange.map(sceneItem).join(""))}
    ${section("Tanpa kait lanjutan", c.withoutHook.map(sceneItem).join(""))}

    ${head("Keseimbangan babak")}
    <div class="bars">${c.acts.map((a) => `
      <div class="bar">
        <div class="bar-row"><span>${a.name}</span>
          <span class="row-end">${a.scenes} adegan · ${a.filled}/${a.beats}</span></div>
        <div class="track"><div class="fill" style="width:${Math.round(a.scenes / max * 100)}%"></div></div>
      </div>`).join("")}
    </div>
    ${c.actNotes.map((n) => `<p class="footnote">${esc(n.text)}</p>`).join("")}

    ${head("Awal dan akhir")}
    ${pair("Gambar Pembuka", c.opening, "Gambar Penutup", c.closing)}

    ${c.mainCharacter ? `
    ${head(esc(c.mainCharacter.name) || "Tokoh utama")}
    ${pair("Ingin", c.mainCharacter.want.trim(), "Butuh", c.mainCharacter.need.trim())}` : ""}`;
}

export const TABS = [
  { id: "cerita", label: "Cerita", glyph: "✎" },
  { id: "papan", label: "Papan", glyph: "▦" },
  { id: "tokoh", label: "Tokoh", glyph: "◉" },
  { id: "periksa", label: "Periksa", glyph: "✓" },
];

export const bottomNav = (active) => `
  <nav class="bottom"><div class="inner">${TABS.map((t) => `
    <button data-action="tab" data-id="${t.id}" ${t.id === active ? 'aria-current="page"' : ""}>
      <span class="glyph">${t.glyph}</span>${t.label}
    </button>`).join("")}
  </div></nav>`;

export { beatFilled };
