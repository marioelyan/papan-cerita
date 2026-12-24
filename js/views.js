// views.js — semua layar sebagai fungsi murni: data masuk, HTML keluar.
// Kejadian (ketukan, isian) ditangani app.js lewat atribut data-action.
//
// Bahasa tampilannya sengaja kurus: daftar datar, garis rambut, dan
// tipografi. Tidak ada kartu bertumpuk dan tidak ada kalimat penjelas
// di layar kerja — kata-kata hanya muncul saat orang memang sedang
// belajar, misalnya pertanyaan pemandu di layar ketukan.

import {
  ACTS, BEATS, EMOTIONS, FORM_CHOICES, GENRE_CHOICES, ROLE_CHOICES, STATUSES, beatById,
  beatFilled, beatWordCount, checkProject, cleanComments, commentAnchor,
  isPillar, progress, projectWordCount, sceneWordCount, scenesOf,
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
  // Kosong: judul dan satu kalimat di tengah, cadangan sederhana di dasar.
  if (!projects.length) return `
    <div class="empty-screen">
      <div class="empty-center">
        <h1>Papan Cerita</h1>
        <p>Mulai dari gambaran besar, atau satu adegan yang sudah kebayang.</p>
        <button class="btn empty-main" data-action="new-project">Cerita baru</button>
        <button class="text-btn muted-btn empty-example" data-action="load-example">Muat cerita contoh</button>
      </div>
      <div class="empty-foot">
        <p>Cerita tersimpan di perangkat ini saja.</p>
        <button class="text-btn muted-btn" data-action="import">Impor cadangan</button>
      </div>
    </div>`;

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
      ${addBtn("Cerita baru", `data-action="new-project"`)}
    </div>
    <div class="list">${rows}</div>
    <div class="meta-list backup-list">
      <button class="meta-row" data-action="open-sheet" data-id="cadangan">
        <span class="meta-name">Cadangan</span>
        <span class="meta-value">Ekspor · Impor</span>
        <span class="chev">›</span>
      </button>
    </div>
    <button class="text-btn muted-btn quiet-link" data-action="load-example">Cerita contoh</button>
    <p class="footnote">Tersimpan di perangkat ini saja.</p>

    ${cadanganSheet()}`;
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

function beatRow(p, b, selected = false) {
  const v = p.beats[b.id];
  const scenes = scenesOf(p, b.id);
  const preview = v.text.trim() || scenes[0]?.title?.trim() || "";
  const words = beatWordCount(p, b.id);
  return `<button class="beat-row${isPillar(b.id) ? " pillar" : ""}${preview ? "" : " is-empty"}${selected ? " is-selected" : ""}"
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

export function sceneCard(s, selected = false) {
  const e = EMOTIONS[s.emotion];
  const words = sceneWordCount(s);
  return `<button class="scene-row${selected ? " is-selected" : ""}" data-action="open-scene" data-id="${s.id}">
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
  const loose = scenesOf(p, null);
  return `
    <header class="top loose-top">
      <button class="icon-btn" data-action="back" aria-label="Kembali">‹</button>
      <h1>Adegan lepas</h1>
      ${tag("loose", `${num(loose.length)} adegan`, loose.length)}
    </header>
    ${loose.length ? `<div class="list">${loose.map(sceneCard).join("")}</div>`
      : `<p class="quiet">Belum ada adegan lepas.</p>`}
    <button class="fab" data-action="add-scene" data-beat=""
      aria-label="Adegan lepas baru">+</button>`;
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

// Komentar isi adegan: sorotan tinggal di lapisan belakang textarea,
// jadi teks yang tersimpan tetap polos dan mengetik tidak berubah.
const commentWhen = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d) ? "" : d.toLocaleString("id-ID", {
    day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  }).replace(/\./g, ":");
};

export function sceneBodyHighlightHTML(s) {
  const body = String(s?.what ?? "");
  const anchors = cleanComments(s?.comments)
    .filter((c) => !c.resolved)
    .map((comment) => ({ comment, ...commentAnchor(s, comment) }))
    .filter((a) => a.attached);
  if (!body) return "";
  const points = new Set([0, body.length]);
  anchors.forEach((a) => { points.add(a.start); points.add(a.end); });
  const sorted = [...points].sort((a, b) => a - b);
  return sorted.slice(0, -1).map((start, i) => {
    const end = sorted[i + 1];
    const text = esc(body.slice(start, end));
    const ids = anchors
      .filter((a) => a.start <= start && a.end >= end)
      .map((a) => a.comment.id);
    return ids.length
      ? `<mark class="comment-mark${ids.length > 1 ? " is-overlap" : ""}" data-comment-ids="${esc(ids.join(" "))}">${text}</mark>`
      : text;
  }).join("") + `<span class="backdrop-sentinel"> </span>`;
}

const commentStatus = (s, c) => c.resolved
  ? `<span class="tag comment-done">Selesai</span>`
  : commentAnchor(s, c).attached ? ""
  : `<span class="tag comment-detached">Tidak menempel</span>`;

const commentActions = (c) => `
  <div class="comment-actions">
    <button class="text-btn muted-btn" data-action="toggle-comment" data-id="${esc(c.id)}">
      ${c.resolved ? "Buka lagi" : "Tandai selesai"}</button>
    <button class="text-btn danger comment-delete" data-action="delete-comment"
      data-id="${esc(c.id)}">Hapus</button>
  </div>`;

export function commentsListHTML(s) {
  const comments = cleanComments(s?.comments);
  if (!comments.length) return "";
  const open = comments.filter((c) => !c.resolved).length;
  return `
    <section class="comments" aria-label="Komentar isi adegan">
      <div class="check-head comments-head"><span>Komentar</span>
        ${tag("comment", `${num(open)} belum selesai`, open)}</div>
      <div class="list comments-list">${comments.map((c) => `
        <article class="comment-item${c.resolved ? " is-resolved" : ""}"
          data-comment-item="${esc(c.id)}">
          <button class="comment-open" data-action="open-comment" data-id="${esc(c.id)}">
            <span class="comment-quote">“${esc(c.quote)}”</span>
            <span class="comment-text">${esc(c.text)}</span>
            <span class="comment-meta">${esc(commentWhen(c.createdAt))}${commentStatus(s, c)}</span>
          </button>
          ${commentActions(c)}
        </article>`).join("")}</div>
    </section>`;
}

function commentSheets(s) {
  const comments = cleanComments(s?.comments);
  return `
    ${sheet("comment-new", "Komentar", `
      <p class="comment-quote sheet-quote" data-comment-quote></p>
      <label class="quiet-field"><span>Catatan</span>
        <textarea class="sheet-body auto" data-comment-draft
          placeholder="Apa yang perlu diingat dari kalimat ini?"></textarea></label>
      <button class="text-btn comment-save" data-action="save-comment">Simpan komentar</button>`, "Batal")}
    ${comments.map((c) => sheet(`comment-${c.id}`, "Komentar", `
      <p class="comment-quote sheet-quote">“${esc(c.quote)}”</p>
      <p class="comment-sheet-text">${esc(c.text)}</p>
      <p class="comment-meta">${esc(commentWhen(c.createdAt))}${commentStatus(s, c)}</p>
      ${commentActions(c)}`, "Tutup")).join("")}`;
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
    <div class="scene-body-wrap">
      <div class="scene-body-backdrop" data-scene-backdrop aria-hidden="true">${sceneBodyHighlightHTML(s)}</div>
      ${area(`${f("what")} data-scene-body`, s.what, "Adegannya sendiri, seadanya.", "scene-body auto")}
      <button class="comment-add" data-action="open-comment-new" hidden>Komentar</button>
    </div>
    <div data-comments-region>${commentsListHTML(s)}</div>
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
    </details>
    ${commentSheets(s)}`;
}


// --- Tokoh ------------------------------------------------------------------
// Pola Cerita, dikunci user 21 Des 2026: gambaran yang dibaca, sisanya
// baris ringkas berlembar bawah, kehadiran dalam bahasa papan.

const scenesWith = (p, c) => p.scenes
  .filter((s) => s.characterIds.includes(c.id))
  .sort((a, b) => (a.beatId ?? 99) - (b.beatId ?? 99) || (a.order ?? 0) - (b.order ?? 0));

// Satu baris adegan berumah, dipakai Hadir di adegan dan Periksa:
// nomor beat di kiri (lingkaran tiang, polos biasa, titik amber bila
// lepas), judul satu baris, nama beat redup di bawahnya.
const presentRow = (s) => `
  <button class="present-row" data-action="open-scene" data-id="${s.id}">
    ${s.beatId === null ? `<span class="no loose-dot-wrap"><span class="loose-dot"></span></span>` : beatNo(s.beatId)}
    <span class="row-main">
      <span class="row-title">${esc(s.title) || "Adegan tanpa judul"}</span>
      <span class="present-sub">${s.beatId === null
        ? tag("loose", "Lepas") : esc(beatById(s.beatId).name)}</span>
    </span>
    <span class="chev">›</span>
  </button>`;

export function charactersView(p, selectedId = "") {
  return `
    ${p.characters.length ? `<div class="list character-list">${p.characters.map((c) => {
      const n = scenesWith(p, c).length;
      const preview = c.want.trim() || c.summary.trim();
      return `<button class="row-item character-row${c.id === selectedId ? " is-selected" : ""}" data-action="open-character" data-id="${c.id}">
        <span class="row-main">
          <span class="row-title">${esc(c.name) || "Tanpa nama"}</span>
          ${preview ? `<span class="scene-preview">${esc(preview)}</span>` : ""}
          <span class="tags">${c.role.trim() ? `<span class="tag role">${esc(c.role.trim())}</span>` : ""}${tag("scene", `${num(n)} adegan`, n)}</span>
        </span>
      </button>`;
    }).join("")}</div>`
      : `<p class="quiet">Belum ada tokoh.</p>`}
    <button class="fab" data-action="add-character" aria-label="Tokoh baru">+</button>`;
}

export function characterView(p, c) {
  const f = (k) => `data-character-field="${k}"`;
  const present = scenesWith(p, c);
  const roleCustom = c.role.trim() && !ROLE_CHOICES.includes(c.role.trim()) ? c.role.trim() : "";
  const belum = `<span class="meta-empty">Belum diisi</span>`;
  const row = (name, label, value) => `
    <button class="character-meta-row" data-action="open-sheet" data-id="${name}">
      <span class="meta-name">${label}</span>
      <span class="character-meta-value">${value.trim() ? esc(value.trim()) : belum}</span>
      <span class="chev">›</span>
    </button>`;
  const writeSheet = (name, title, key, value, ph) =>
    sheet(name, title, area(f(key), value, ph, "sheet-body auto"));

  return `
    <header class="top identity-top">
      <button class="icon-btn" data-action="back" aria-label="Kembali">‹</button>
    </header>
    <textarea class="title auto" rows="1" ${f("name")}
      placeholder="Nama" autocomplete="off">${esc(c.name)}</textarea>
    <div class="tags head-tags">${tag("scene", `${num(present.length)} adegan`, present.length)}</div>
    ${area(f("summary"), c.summary, "Gambaran singkat tokoh ini.", "logline-body auto")}

    <div class="meta-list character-meta">
      ${row("peran", "Peran", c.role)}
      ${row("keinginan", "Keinginan", c.want)}
      ${row("kebutuhan", "Kebutuhan", c.need)}
      ${row("luka", "Luka", c.wound)}
    </div>

    <label class="quiet-field note-field"><span>Catatan</span>
      ${area(f("note"), c.note, "Apa pun tentang tokoh ini.", "note-body auto")}</label>

    ${present.length ? `
    <div class="check-head"><span>Hadir di adegan</span></div>
    <div class="list">${present.map(presentRow).join("")}</div>` : ""}
    <button class="text-btn danger" data-action="delete-character">Hapus tokoh ini</button>

    ${sheet("peran", "Peran", `
      <div class="chips">${[...ROLE_CHOICES, "Lainnya"].map((x) =>
        `<button data-action="set-role" data-value="${esc(x)}"
          aria-pressed="${x === "Lainnya" ? Boolean(roleCustom) : c.role.trim() === x}">${esc(x)}</button>`).join("")}</div>
      <label class="quiet-field"><span>Atau tulis sendiri</span>
        <input type="text" ${f("role")} data-custom-role value="${esc(roleCustom)}"
          placeholder="Lawan yang masuk akal, mentor, bayangan…" autocomplete="off"></label>`)}
    ${writeSheet("keinginan", "Keinginan yang terlihat", "want", c.want,
      "Yang dia kejar dan bisa dilihat pembaca.")}
    ${writeSheet("kebutuhan", "Kebutuhan yang sebenarnya", "need", c.need,
      "Yang dia butuhkan, sering tanpa dia sadari.")}
    ${writeSheet("luka", "Luka atau kekurangan", "wound", c.wound,
      "Yang membuatnya terus memilih cara lama.")}`;
}

// --- Periksa ----------------------------------------------------------------
// Cermin tanpa skor: label kecil bertag jumlah, baris bahasa papan,
// bagian yang bersih tidak tampil.

export function checkView(p) {
  const c = checkProject(p);
  const max = Math.max(1, ...c.acts.map((a) => a.scenes));
  const beatItem = (b) => `
    <button class="check-beat-row" data-action="open-beat" data-id="${b.id}">
      ${beatNo(b.id)}
      <span class="row-main"><span class="row-title">${esc(b.name)}</span></span>
      <span class="chev">›</span>
    </button>`;
  const section = (title, countTag, rows) => rows ? `
    <div class="check-head"><span>${title}</span>${countTag}</div>
    <div class="list">${rows}</div>` : "";
  const pair = (a, av, b, bv) => `
    <div class="pair">
      <div><span class="label">${a}</span>
        <p>${av ? esc(av) : `<span class="empty">Belum diisi.</span>`}</p></div>
      <div><span class="label">${b}</span>
        <p>${bv ? esc(bv) : `<span class="empty">Belum diisi.</span>`}</p></div>
    </div>`;
  const emptyBeats = c.emptyBeats.filter((b) => !isPillar(b.id));

  return `
    ${c.emptyPillars.length
      ? section("Tiang yang belum berdiri",
          tag("beat", `${num(c.emptyPillars.length)} ketukan`),
          c.emptyPillars.map(beatItem).join(""))
      : `<p class="quiet strong check-pillars">Lima tiangnya berdiri.</p>`}
    ${section("Ketukan kosong", tag("beat", `${num(emptyBeats.length)} ketukan`),
      emptyBeats.map(beatItem).join(""))}
    ${section("Adegan lepas", tag("loose", `${num(c.looseScenes.length)} lepas`),
      c.looseScenes.map(presentRow).join(""))}
    ${section("Tanpa perubahan", tag("scene", `${num(c.withoutChange.length)} adegan`),
      c.withoutChange.map(presentRow).join(""))}
    ${section("Tanpa kait lanjutan", tag("scene", `${num(c.withoutHook.length)} adegan`),
      c.withoutHook.map(presentRow).join(""))}

    <div class="check-head"><span>Keseimbangan babak</span></div>
    <div class="bars">${c.acts.map((a) => `
      <div class="bar">
        <div class="bar-row"><span>${a.name}</span>
          <span class="bar-tags">${tag("scene", `${num(a.scenes)} adegan`, a.scenes)}${tag("beat", `${a.filled}/${a.beats} ketukan`, a.filled)}</span></div>
        <div class="track"><div class="fill" style="width:${Math.round(a.scenes / max * 100)}%"></div></div>
      </div>`).join("")}
    </div>
    ${c.actNotes.map((n) => `<p class="footnote">${esc(n.text)}</p>`).join("")}

    <div class="check-head"><span>Awal dan akhir</span></div>
    ${pair("Gambar Pembuka", c.opening, "Gambar Penutup", c.closing)}

    ${c.mainCharacter ? `
    <div class="check-head"><span>${esc(c.mainCharacter.name) || "Tokoh utama"}</span></div>
    ${pair("Ingin", c.mainCharacter.want.trim(), "Butuh", c.mainCharacter.need.trim())}` : ""}`;
}

export const TABS = [
  { id: "cerita", label: "Cerita", glyph: "✎" },
  { id: "papan", label: "Papan", glyph: "▦" },
  { id: "tokoh", label: "Tokoh", glyph: "◉" },
  { id: "periksa", label: "Periksa", glyph: "✓" },
];

export const APP_VERSION = "12";

// Navigasi bawah selalu ada. Di dalam cerita empat tab cerita plus
// Pengaturan; di tingkat atas Daftar plus Pengaturan. Titik sinkron
// tinggal di pojok gerigi dan diam waktu aman.
export function bottomNav(active, { inProject = true, dot = "" } = {}) {
  const items = inProject ? TABS : [{ id: "daftar", label: "Daftar", glyph: "☰" }];
  const dotLabel = { pending: "ada perubahan belum terkirim",
    syncing: "sedang menyinkronkan", failed: "sinkron gagal, perlu kamu" }[dot];
  return `
  <nav class="bottom"><div class="inner">${items.map((t) => `
    <button data-action="tab" data-id="${t.id}" ${t.id === active ? 'aria-current="page"' : ""}>
      <span class="glyph">${t.glyph}</span>${t.label}
    </button>`).join("")}
    <button data-action="settings" ${active === "pengaturan" ? 'aria-current="page"' : ""}
      aria-label="Pengaturan${dotLabel ? `, ${dotLabel}` : ""}">
      <span class="glyph gear">⚙︎<span class="sync-dot ${dot}" data-sync-dot ${dot ? "" : "hidden"}></span></span>Pengaturan
    </button>
  </div></nav>`;
}

// --- Pengaturan -------------------------------------------------------------
// Global, sedikit, dan jujur: sinkronisasi, cadangan, tentang.
// Token tidak pernah ditampilkan lagi, hanya Terisi atau Belum diisi.

const whenTime = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d) ? "" : d.toLocaleString("id-ID", { day: "numeric",
    month: "short", hour: "2-digit", minute: "2-digit" }).replace(/\./g, ":");
};

export function settingsView(sync, { hasToken = false, syncing = false } = {}) {
  const pending = Object.keys(sync.dirty || {}).length +
    Object.keys(sync.deletes || {}).length;
  const status = !sync.connected ? "Belum tersambung"
    : sync.error ? "Gagal sinkron"
    : syncing ? "Menyinkronkan…"
    : pending ? "Ada yang belum terkirim"
    : "Tersambung";
  const row = (name, value, attrs = "") => attrs
    ? `<button class="meta-row settings-row" ${attrs}>
        <span class="meta-name">${name}</span>
        <span class="meta-value">${value}</span><span class="chev">›</span></button>`
    : `<div class="meta-row settings-row">
        <span class="meta-name">${name}</span>
        <span class="meta-value">${value}</span></div>`;

  return `
    <header class="top identity-top">
      <button class="icon-btn" data-action="back" aria-label="Kembali">‹</button>
    </header>
    <div class="page-head settings-head"><h1>Pengaturan</h1></div>

    <div class="check-head"><span>Sinkronisasi</span></div>
    <div class="meta-list settings-list">
      ${row("Status", esc(status))}
      ${row("Repo", esc(sync.repo), `data-action="open-sheet" data-id="repo"`)}
      ${row("Token", hasToken ? "Terisi" : `<span class="meta-empty">Belum diisi</span>`,
        `data-action="open-sheet" data-id="token"`)}
      ${sync.connected && sync.lastSyncAt
        ? row("Terakhir sinkron", esc(whenTime(sync.lastSyncAt))) : ""}
    </div>
    ${sync.error ? `<p class="settings-note is-error">${esc(sync.error.message)}</p>` : ""}
    ${sync.notice ? `<p class="settings-note">${esc(sync.notice)}</p>` : ""}
    ${sync.connected ? `
      <div class="settings-actions">
        <button class="text-btn" data-action="sync-now" ${syncing ? "disabled" : ""}>Sinkronkan sekarang</button>
        <button class="text-btn muted-btn" data-action="sync-disconnect">Putuskan</button>
      </div>`
      : `<button class="btn empty-main settings-connect" data-action="sync-connect">Sambungkan</button>`}

    <div class="check-head"><span>Cadangan</span></div>
    <div class="meta-list settings-list">
      ${row("Ekspor semua cerita", "JSON", `data-action="export-all"`)}
      ${row("Impor", "JSON", `data-action="import"`)}
    </div>

    <div class="check-head"><span>Tentang</span></div>
    <div class="meta-list settings-list">
      ${row("Versi", APP_VERSION)}
      ${row("Data", "Perangkat ini + repo privat")}
      ${row("Repo aplikasi", "marioelyan/papan-cerita")}
    </div>

    ${sheet("repo", "Repo data", `
      <label class="quiet-field"><span>Pemilik/nama repo privat</span>
        <input type="text" data-sync-repo value="${esc(sync.repo)}"
          autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <button class="text-btn" data-action="sync-save-repo">Pakai repo ini</button>`, "Batal")}

    ${sheet("token", "Token GitHub", `
      <p class="settings-note">Buat token fine-grained di GitHub, khusus repo
        data ini saja, izin Contents: Read and write. Tokennya tinggal di
        perangkat ini, tidak diekspor dan tidak ditampilkan lagi.</p>
      <label class="quiet-field"><span>Token</span>
        <input type="password" data-sync-token placeholder="github_pat_…"
          autocomplete="off" autocapitalize="off" spellcheck="false"></label>
      <button class="text-btn" data-action="sync-save-token">Pakai token ini</button>`, "Batal")}`;
}

export { beatFilled };

// --- Desktop (≥1024px) ------------------------------------------------------
// Bidang adegan besar di kiri, daftar papan kolom kecil di kanan.
// Telepon tidak memakai fungsi-fungsi ini sama sekali.

export function cadanganSheet() {
  return sheet("cadangan", "Cadangan", `
      <div class="list">
        <button class="picker-row export-choice" data-action="export-all">
          <span class="row-main">Ekspor cadangan
            <span class="choice-sub">Semua cerita, buat disimpan di tempat aman</span></span>
          <span class="row-end">JSON</span>
        </button>
        <button class="picker-row export-choice" data-action="import">
          <span class="row-main">Impor
            <span class="choice-sub">Memulihkan dari berkas cadangan</span></span>
          <span class="row-end">JSON</span>
        </button>
      </div>`, "Batal");
}

export function desktopSidebar(projects, currentId, { dot = "", settings = false } = {}) {
  const dotLabel = { pending: "ada perubahan belum terkirim",
    syncing: "sedang menyinkronkan", failed: "sinkron gagal, perlu kamu" }[dot];
  return `
  <aside class="desktop-side">
    <div class="side-brand">Papan Cerita</div>
    <button class="btn empty-main side-new" data-action="new-project">Cerita baru</button>
    <nav class="side-list" aria-label="Daftar cerita">${projects.map((p) => {
      const g = progress(p);
      return `<button class="side-story${p.id === currentId ? " is-selected" : ""}"
          data-action="open-project" data-id="${p.id}"
          ${p.id === currentId ? 'aria-current="page"' : ""}>
        <span class="side-story-title">${esc(p.title) || "Tanpa judul"}</span>
        <span class="tags">${tag("beat", `${g.filled}/15 ketukan`, g.filled)}${tag("scene", `${num(g.scenes)} adegan`, g.scenes)}${g.loose ? tag("loose", `${num(g.loose)} lepas`, g.loose) : ""}</span>
      </button>`;
    }).join("") || `<p class="quiet">Belum ada cerita.</p>`}
    </nav>
    <div class="side-foot">
      <button class="side-foot-row" data-action="open-sheet" data-id="cadangan">
        <span>Cadangan</span><span class="side-foot-sub">Ekspor · Impor</span></button>
      <button class="side-foot-row" data-action="load-example">
        <span>Cerita contoh</span></button>
      <button class="side-foot-row side-settings${settings ? " is-selected" : ""}"
          data-action="settings" ${settings ? 'aria-current="page"' : ""}
          aria-label="Pengaturan${dotLabel ? `, ${dotLabel}` : ""}">
        <span class="gear">⚙︎<span class="sync-dot ${dot}" data-sync-dot ${dot ? "" : "hidden"}></span></span>
        <span>Pengaturan</span></button>
    </div>
  </aside>`;
}

export function desktopTabs(active) {
  return `<nav class="desktop-tabs" aria-label="Bagian cerita">${TABS.map((t) => `
    <button data-action="tab" data-id="${t.id}" ${t.id === active ? 'aria-current="page"' : ""}>${t.label}</button>`).join("")}
  </nav>`;
}

export function desktopHead(p) {
  const g = progress(p);
  const words = projectWordCount(p);
  return `
    <header class="desktop-head">
      <h1>${esc(p.title) || "Tanpa judul"}</h1>
      ${p.logline.trim() ? `<p class="desktop-logline">${esc(p.logline)}</p>` : ""}
      <div class="tags">${tag("beat", `${g.filled}/15 ketukan`, g.filled)}${tag("scene", `${num(g.scenes)} adegan`, g.scenes)}${g.loose ? tag("loose", `${num(g.loose)} lepas`, g.loose) : ""}${tag("word", `${num(words)} kata`, words)}</div>
    </header>`;
}

// Kolom papan di kanan: lebih kecil dari bidang adegan, bergulir
// sendiri. Lima belas ketukan bertumpuk per babak, pratinjau ringkas,
// jalur adegan lepas di bawahnya. Ketuk ketukan/adegan mengganti
// bidang besar di kiri.
export function desktopBoardView(p, { beatId = null, sceneId = "", showAdd = true } = {}) {
  const loose = scenesOf(p, null);
  const g = progress(p);
  return `
    <div class="board-rail-head">
      <h2>Papan</h2>
      <span class="tags">${tag("beat", `${g.filled}/15 ketukan`, g.filled)}${loose.length ? tag("loose", `${num(loose.length)} lepas`, loose.length) : ""}</span>
    </div>
    <div class="board-acts">${ACTS.map((act) => `
      <section class="act">
        <h2 class="act-label">${act.name}</h2>
        <div class="list">${BEATS.filter((b) => b.act === act.n)
          .map((b) => beatRow(p, b, b.id === beatId)).join("")}</div>
      </section>`).join("")}
    </div>
    <section class="loose-lane">
      <div class="loose-lane-head">
        <h2>Adegan lepas</h2>
        ${tag("loose", `${num(loose.length)} lepas`, loose.length)}
        <button class="text-btn muted-btn" data-action="open-loose">Lihat semua ›</button>
        ${showAdd ? `<button class="rail-add" data-action="add-scene" data-beat=""
          aria-label="Adegan lepas baru">+</button>` : ""}
      </div>
      ${loose.length
        ? `<div class="loose-lane-list">${loose.map((s) => sceneCard(s, s.id === sceneId)).join("")}</div>`
        : `<p class="quiet">Belum ada adegan lepas.</p>`}
    </section>`;
}

// Bidang besar di kiri sebelum ada adegan/ketukan terpilih: bahasa
// yang sama dengan daftar lain — label bagian kecil redup, lalu satu
// daftar bergaris rambut yang dibuka baris "Adegan lepas baru" dan
// dilanjutkan adegan lepas yang sudah ada. Tanpa bidang gelap besar,
// tanpa kalimat penjelasan; papan di kanan tetap tempat memilih
// ketukan. Tombol + kolom papan disembunyikan pada keadaan ini
// (showAdd: false) supaya jalan membuat adegan cuma satu.
export function desktopStageView(p) {
  const loose = scenesOf(p, null);
  return `
    <div class="check-head stage-head"><span>Adegan lepas</span>${tag("loose", `${num(loose.length)} lepas`, loose.length)}</div>
    <div class="list stage-list">
      <button class="row-item stage-add" data-action="add-scene" data-beat="">
        <span class="stage-add-plus" aria-hidden="true">+</span>
        <span class="row-main">
          <span class="row-title">Adegan lepas baru</span>
          <span class="row-sub">Tanpa ketukan, ditempel nanti</span>
        </span>
      </button>
      ${loose.map((s) => sceneCard(s)).join("")}
    </div>
    ${loose.length ? "" : `<p class="quiet">Belum ada adegan lepas.</p>`}`;
}

export function desktopHomeView() {
  return `
    <div class="empty-screen desktop-home">
      <div class="empty-center">
        <h1>Papan Cerita</h1>
        <p>Pilih cerita di kiri, atau mulai dari gambaran besar,
          atau satu adegan yang sudah kebayang.</p>
        <button class="btn empty-main" data-action="new-project">Cerita baru</button>
        <button class="text-btn muted-btn empty-example" data-action="load-example">Muat cerita contoh</button>
      </div>
      <div class="empty-foot">
        <p>Cerita tersimpan di perangkat ini saja.</p>
        <button class="text-btn muted-btn" data-action="import">Impor cadangan</button>
      </div>
    </div>`;
}
