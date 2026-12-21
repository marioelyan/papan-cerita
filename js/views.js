// views.js — semua layar sebagai fungsi murni: data masuk, HTML keluar.
// Kejadian (ketukan, isian) ditangani app.js lewat atribut data-action.
//
// Bahasa tampilannya sengaja kurus: daftar datar, garis rambut, dan
// tipografi. Tidak ada kartu bertumpuk dan tidak ada kalimat penjelas
// di layar kerja — kata-kata hanya muncul saat orang memang sedang
// belajar, misalnya pertanyaan pemandu di layar ketukan.

import {
  ACTS, BEATS, EMOTIONS, FORM_CHOICES, GENRE_CHOICES, STATUSES, beatById,
  beatFilled, beatWordCount, checkProject, isPillar, progress,
  projectWordCount, sceneWordCount, scenesOf,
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

// Satu bahasa tag di mana-mana: ketukan biru baja, adegan hijau,
// lepas amber, kata ungu. Nol sedikit lebih redup.
export const num = (n) => Number(n).toLocaleString("id-ID");
const tag = (kind, label, n = 1) =>
  `<span class="tag ${kind}${n ? "" : " zero"}">${label}</span>`;

// Nomor beat: tiang dalam lingkaran biru baja penuh, biasa polos redup.
const beatNo = (id, extra = "") => isPillar(id)
  ? `<span class="no pillar-no ${extra}" title="Tiang utama">${id}</span>`
  : `<span class="no ${extra}">${id}</span>`;

// --- Daftar proyek ----------------------------------------------------------

export function projectsView(projects) {
  const rows = projects.map((p) => {
    const g = progress(p);
    return `<button class="row-item story-row" data-action="open-project" data-id="${p.id}">
      <span class="row-main">
        <span class="story-top"><span class="row-title">${esc(p.title) || "Tanpa judul"}</span>
          <span class="story-date">${when(p.updatedAt)}</span></span>
        ${p.logline.trim() ? `<span class="story-logline">${esc(p.logline)}</span>` : ""}
        <span class="tags">${tag("beat", `${g.filled}/15 ketukan`, g.filled)}${tag("scene", `${num(g.scenes)} adegan`, g.scenes)}${g.loose ? tag("loose", `${num(g.loose)} lepas`, g.loose) : ""}</span>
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
// Dikunci user 21 Des 2026 lewat prototipe: judul dan logline yang
// dibaca, tema sebagai kalimat, sisanya baris ringkas berlembar bawah.

const sheet = (name, title, inner, done = "Selesai") => `
  <div class="picker" data-sheet="${name}" hidden>
    <div class="picker-backdrop" data-action="close-sheet"></div>
    <div class="picker-sheet" role="dialog" aria-label="${esc(title)}">
      <div class="picker-title">${esc(title)}</div>
      ${inner}
      <button class="text-btn muted-btn sheet-done" data-action="close-sheet">${done}</button>
    </div>
  </div>`;

export function identityView(p) {
  const f = (k) => `data-field="${k}"`;
  const g = progress(p);
  const words = projectWordCount(p);
  const genres = p.genres || [];
  const custom = genres.filter((x) => !GENRE_CHOICES.includes(x));
  const formCustom = p.form && !FORM_CHOICES.includes(p.form) ? p.form : "";
  const belum = `<span class="meta-empty">Belum diisi</span>`;
  const row = (name, label, value, cls = "") => `
    <button class="meta-row ${cls}" data-action="open-sheet" data-id="${name}">
      <span class="meta-name">${label}</span>
      <span class="meta-value">${value}</span>
      <span class="chev">›</span>
    </button>`;

  const genreValue = genres.length || p.tone.trim()
    ? `${genres.map((x) => tag("beat", esc(x))).join("")}${
        p.tone.trim() ? `<span class="meta-tone">${esc(p.tone.trim())}</span>` : ""}`
    : belum;

  return `
    <header class="top identity-top">
      <button class="icon-btn" data-action="back" aria-label="Kembali">‹</button>
    </header>
    <textarea class="title auto" rows="1" ${f("title")}
      placeholder="Judul kerja" autocomplete="off">${esc(p.title)}</textarea>
    <div class="tags head-tags">${tag("beat", `${g.filled}/15 ketukan`, g.filled)}${tag("scene", `${num(g.scenes)} adegan`, g.scenes)}${g.loose ? tag("loose", `${num(g.loose)} lepas`, g.loose) : ""}${tag("word", `${num(words)} kata`, words)}</div>
    ${area(f("logline"), p.logline,
      "Logline: siapa, mau apa, apa yang menghalangi.", "logline-body auto")}

    <label class="quiet-field"><span>Tema</span>
      ${area(f("theme"), p.theme, "Cerita ini sebenarnya tentang apa?", "theme-body auto")}</label>

    <div class="meta-list">
      ${row("genre", "Genre", genreValue, "is-genre")}
      ${row("janji", "Janji", p.promise.trim() ? esc(p.promise.trim()) : belum, "is-promise")}
      ${row("bentuk", "Bentuk", p.form.trim() ? esc(p.form.trim()) : belum)}
      ${row("perkiraan", "Perkiraan", p.target.trim() ? esc(p.target.trim()) : belum)}
    </div>

    <label class="quiet-field note-field"><span>Catatan bebas</span>
      ${area(f("note"), p.note, "Apa pun yang belum punya tempat.", "note-body auto")}</label>

    <div class="meta-list export-list">
      <button class="meta-row" data-action="open-sheet" data-id="ekspor">
        <span class="meta-name">Ekspor</span>
        <span class="meta-value">Markdown · JSON</span>
        <span class="chev">›</span>
      </button>
    </div>
    <button class="text-btn danger" data-action="delete-project">Hapus cerita ini</button>

    ${sheet("genre", "Genre", `
      <div class="chips genre-chips">${[...GENRE_CHOICES, ...custom].map((x) =>
        `<button data-action="toggle-genre" data-value="${esc(x)}"
          aria-pressed="${genres.includes(x)}">${esc(x)}</button>`).join("")}</div>
      <div class="sheet-add">
        <input type="text" data-custom-genre placeholder="Genre sendiri" autocomplete="off">
        <button class="text-btn" data-action="add-genre">Tambah</button>
      </div>
      <label class="quiet-field"><span>Nada</span>
        ${text(f("tone"), p.tone, "Hangat, gelap, pelan…")}</label>`)}

    ${sheet("janji", "Janji kepada pembaca", `
      ${area(f("promise"), p.promise,
        "Kenikmatan apa yang mereka dapat kalau lanjut membaca?", "sheet-body auto")}`)}

    ${sheet("bentuk", "Bentuk", `
      <div class="chips">${[...FORM_CHOICES, "Lainnya"].map((x) =>
        `<button data-action="set-form" data-value="${esc(x)}"
          aria-pressed="${x === "Lainnya" ? Boolean(formCustom) : p.form === x}">${esc(x)}</button>`).join("")}</div>
      <label class="quiet-field"><span>Atau tulis sendiri</span>
        <input type="text" ${f("form")} data-custom-form value="${esc(formCustom)}"
          placeholder="Novela, skenario, cerita bergambar…" autocomplete="off"></label>`)}

    ${sheet("perkiraan", "Perkiraan", `
      ${text(f("target"), p.target, "24 bab, 40 adegan, bebas")}`)}

    ${sheet("ekspor", "Ekspor sebagai", `
      <div class="list">
        <button class="picker-row export-choice" data-action="export-md">
          <span class="row-main">Kerangka
            <span class="choice-sub">Buat dibaca atau ditulis lanjut</span></span>
          <span class="row-end">Markdown</span>
        </button>
        <button class="picker-row export-choice" data-action="export-project">
          <span class="row-main">Proyek ini
            <span class="choice-sub">Buat cadangan yang bisa diimpor kembali</span></span>
          <span class="row-end">JSON</span>
        </button>
      </div>`, "Batal")}`;
}

// --- Papan ------------------------------------------------------------------

function beatRow(p, b) {
  const v = p.beats[b.id];
  const scenes = scenesOf(p, b.id);
  const preview = v.text.trim() || scenes[0]?.title?.trim() || "";
  const words = beatWordCount(p, b.id);
  return `<button class="beat-row${isPillar(b.id) ? " pillar" : ""}${preview ? "" : " is-empty"}"
      data-action="open-beat" data-id="${b.id}">
    ${beatNo(b.id)}
    <span class="row-main">
      <span class="row-title">${b.name}</span>
      <span class="beat-preview">${preview ? esc(preview) : esc(b.q)}</span>
      <span class="tags">${tag("scene", `${num(scenes.length)} adegan`, scenes.length)}${tag("word", `${num(words)} kata`, words)}</span>
    </span>
  </button>`;
}

export function boardView(p) {
  const loose = scenesOf(p, null);
  const g = progress(p);
  return `
    ${p.logline.trim()
      ? `<p class="board-logline">${esc(p.logline)}</p>`
      : `<button class="board-logline empty-logline" data-action="tab" data-id="cerita">Belum ada logline</button>`}
    <div class="tags board-tags">
      ${tag("beat", `${g.filled}/15 ketukan`, g.filled)}
      ${loose.length ? `<button class="tag loose tappable" data-action="open-loose">${num(loose.length)} lepas ›</button>` : ""}
    </div>

    ${ACTS.map((act) => `
      <section class="act">
        <h2 class="act-label">${act.name}</h2>
        <div class="list">${BEATS.filter((b) => b.act === act.n).map((b) => beatRow(p, b)).join("")}</div>
      </section>`).join("")}
    <button class="fab" data-action="add-scene" data-beat=""
      aria-label="Adegan lepas baru">+</button>`;
}

// --- Adegan -----------------------------------------------------------------

export function sceneCard(s) {
  const e = EMOTIONS[s.emotion];
  const words = sceneWordCount(s);
  return `<button class="scene-row" data-action="open-scene" data-id="${s.id}">
    <span class="row-main">
      <span class="row-title">${esc(s.title) || "Adegan tanpa judul"}</span>
      ${s.what.trim() ? `<span class="scene-preview">${esc(s.what)}</span>` : ""}
      <span class="tags">${tag("word", `${num(words)} kata`, words)}<span class="tag emo-tag ${s.emotion}">${e.mark} ${e.label}</span></span>
    </span>
  </button>`;
}

const sceneList = (list) => list.length
  ? `<div class="list">${list.map((s) => sceneCard(s)).join("")}</div>`
  : `<p class="quiet">Belum ada adegan.</p>`;

export function beatView(p, b) {
  const v = p.beats[b.id];
  const scenes = scenesOf(p, b.id);
  const words = beatWordCount(p, b.id);
  return `
    <div class="beat-head">
      <header class="top beat-top">
        <button class="icon-btn" data-action="back" aria-label="Kembali">‹</button>
        ${beatNo(b.id, "detail")}
        <div class="beat-heading">
          <h1><span class="beat-name">${b.name}</span><button class="info-btn"
            data-action="beat-info" aria-label="Pertanyaan pemandu" aria-expanded="false"><span>i</span></button></h1>
          <span class="sub">${esc(b.en)}</span>
        </div>
      </header>
      <div class="info-bubble" hidden>${esc(b.q)}</div>
    </div>
    <div class="tags head-tags">${tag("scene", `${num(scenes.length)} adegan`, scenes.length)}${tag("word", `${num(words)} kata`, words)}</div>
    ${area(`data-beat-field="text"`, v.text, "Satu kalimat juga cukup.", "beat-text auto")}
    ${head("Adegan")}
    ${sceneList(scenes)}
    <details ${v.note ? "open" : ""}>
      <summary>Catatan</summary>
      ${area(`data-beat-field="note"`, v.note, "Keraguan, pilihan lain, hal yang belum diputuskan.", "auto")}
    </details>
    <div class="prev-next">
      ${b.id > 1 ? `<button class="text-btn muted-btn" data-action="open-beat" data-id="${b.id - 1}">‹ ${beatById(b.id - 1).name}</button>` : "<span></span>"}
      ${b.id < 15 ? `<button class="text-btn muted-btn" data-action="open-beat" data-id="${b.id + 1}">${beatById(b.id + 1).name} ›</button>` : ""}
    </div>
    <button class="fab" data-action="add-scene" data-beat="${b.id}"
      aria-label="Adegan baru di beat ini">+</button>`;
}

export function looseView(p) {
  return `
    ${sceneList(scenesOf(p, null))}
    <button class="btn solid wide" data-action="add-scene" data-beat="">Adegan lepas baru</button>`;
}

function homePicker(s) {
  const row = (beat, label, inner = "") => `
    <button class="picker-row" data-action="pick-home" data-beat="${beat}">
      ${inner}<span class="row-main">${label}</span>
      ${(beat === "" ? s.beatId === null : s.beatId === Number(beat)) ? `<span class="check">✓</span>` : ""}
    </button>`;
  return `<div class="picker" hidden>
    <div class="picker-backdrop" data-action="close-picker"></div>
    <div class="picker-sheet" role="dialog" aria-label="Rumah adegan">
      <div class="picker-title">Rumah adegan</div>
      <div class="list">${row("", "Lepas", `<span class="no"></span>`)}</div>
      ${ACTS.map((act) => `
        <h2 class="act-label">${act.name}</h2>
        <div class="list">${BEATS.filter((b) => b.act === act.n)
          .map((b) => row(b.id, esc(b.name), beatNo(b.id))).join("")}</div>`).join("")}
    </div>
  </div>`;
}

export function sceneView(p, s) {
  const f = (k) => `data-scene-field="${k}"`;
  const home = s.beatId === null
    ? `<span class="tag loose">Lepas</span>`
    : `${beatNo(s.beatId, "chip")}<span>${esc(beatById(s.beatId).name)}</span>`;
  const siblings = scenesOf(p, s.beatId);
  const i = siblings.findIndex((x) => x.id === s.id);
  const words = sceneWordCount(s);
  return `
    <header class="top scene-top">
      <button class="icon-btn" data-action="back" aria-label="Kembali">‹</button>
      <button class="home-chip${s.beatId === null ? " is-loose" : ""}" data-action="open-picker"
        aria-label="Ganti rumah adegan">${home}<span class="chev">›</span></button>
      <span class="spacer"></span>
      <span class="tag word${words ? "" : " zero"}" data-word-count>${num(words)} kata</span>
    </header>
    ${homePicker(s)}
    <textarea class="title auto" rows="1" ${f("title")}
      placeholder="Judul adegan" autocomplete="off">${esc(s.title)}</textarea>
    ${area(f("what"), s.what, "Adegannya sendiri, seadanya.", "scene-body auto")}
    <div class="emo-pills">${Object.entries(EMOTIONS).map(([k, e]) =>
      `<button class="emo-pill ${k}" data-action="set-emotion" data-value="${k}"
        aria-pressed="${s.emotion === k}">${e.mark} ${e.label}</button>`).join("")}</div>
    ${field("Yang berubah", area(f("change"), s.change, "Apa yang tidak sama lagi sesudah adegan ini?", "auto"))}
    ${field("Kait lanjutan", area(f("hook"), s.hook, "Kenapa pembaca membuka bab berikutnya?", "auto"))}

    <details class="detail">
      <summary>Detail</summary>
      ${field("Tokoh ingin apa", text(f("want"), s.want))}
      ${field("Apa yang menghalangi", text(f("obstacle"), s.obstacle))}
      ${p.characters.length ? field("Tokoh hadir", `<div class="chips">${p.characters.map((c) =>
        `<button data-action="toggle-character" data-id="${c.id}"
          aria-pressed="${s.characterIds.includes(c.id)}">${esc(c.name) || "Tanpa nama"}</button>`).join("")}</div>`) : ""}
      ${field("Status", `<select data-scene-field="status">${STATUSES.map((x) =>
        `<option ${s.status === x ? "selected" : ""}>${x}</option>`).join("")}</select>`)}
      ${field("Perkiraan kata", text(f("words"), s.words, "Bebas, boleh kosong"))}
      ${field("Catatan", area(f("note"), s.note, "", "auto"))}
      ${siblings.length > 1 ? `<div class="order-row">
        <span class="order-label">Urutan</span>
        <button class="text-btn muted-btn" data-action="scene-up" data-id="${s.id}" ${i === 0 ? "disabled" : ""}>Naikkan</button>
        <button class="text-btn muted-btn" data-action="scene-down" data-id="${s.id}" ${i === siblings.length - 1 ? "disabled" : ""}>Turunkan</button>
      </div>` : ""}
      <button class="text-btn danger" data-action="delete-scene">Hapus adegan ini</button>
    </details>`;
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
