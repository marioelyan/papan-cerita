// views.js — semua layar sebagai fungsi murni: data masuk, HTML keluar.
// Kejadian (ketukan, isian) ditangani app.js lewat atribut data-action.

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

// --- Daftar proyek ----------------------------------------------------------

export function projectsView(projects) {
  const cards = projects.map((p) => {
    const g = progress(p);
    return `<button class="card" data-action="open-project" data-id="${p.id}">
      <h3>${esc(p.title) || "Tanpa judul"}</h3>
      ${p.logline.trim() ? `<p class="muted clamp">${esc(p.logline)}</p>` : ""}
      <div class="meta">
        <span>${g.filled} dari 15 ketukan</span>
        <span>${g.scenes} adegan${g.loose ? ` · ${g.loose} lepas` : ""}</span>
        <span>${when(p.updatedAt)}</span>
      </div>
    </button>`;
  }).join("");

  return `
    <div class="hero">
      <h1>Papan Cerita</h1>
      <p>Lihat seluruh ceritamu sebelum menulis bab pertama.</p>
    </div>
    ${projects.length ? cards : `
      <div class="card">
        <h3>Belum ada cerita</h3>
        <p class="muted">Mulai dari satu ide kasar saja. Lima tiang utama dulu,
        sisanya menyusul kapan-kapan.</p>
      </div>`}
    <button class="btn solid wide" data-action="new-project">Cerita baru</button>
    ${projects.length ? "" : `
      <button class="btn wide" data-action="load-example">Muat cerita contoh</button>`}
    <div class="spacer"></div>
    <div class="row">
      <button class="btn ghost" data-action="export-all">Ekspor cadangan</button>
      <button class="btn ghost" data-action="import">Impor</button>
      ${projects.length ? `<button class="btn ghost" data-action="load-example">Cerita contoh</button>` : ""}
    </div>
    <p class="hint">Data hidup di perangkat ini saja. Ekspor cadangan sesekali,
    terutama sebelum menghapus ikon dari Layar Utama.</p>`;
}

// --- Cerita (identitas) -----------------------------------------------------

export function identityView(p) {
  const f = (k) => `data-field="${k}"`;
  return `
    <input class="title" type="text" ${f("title")} value="${esc(p.title)}"
      placeholder="Judul kerja" autocomplete="off">
    ${field("Logline", area(f("logline"), p.logline,
      "Satu atau dua kalimat. Siapa, mau apa, apa yang menghalangi.", "big"))}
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
    <hr>
    <button class="btn wide" data-action="export-md">Ekspor kerangka (Markdown)</button>
    <button class="btn wide" data-action="export-project">Ekspor proyek ini (JSON)</button>
    <div class="spacer"></div>
    <button class="btn danger wide" data-action="delete-project">Hapus cerita ini</button>`;
}

// --- Papan ------------------------------------------------------------------

function beatCard(p, b) {
  const v = p.beats[b.id];
  const n = scenesOf(p, b.id).length;
  return `<button class="card beat ${isPillar(b.id) ? "pillar" : ""}"
      data-action="open-beat" data-id="${b.id}">
    <div class="row">
      <span class="no">${b.id}</span>
      <h3 class="grow">${b.name} <span class="en">${b.en}</span></h3>
      ${isPillar(b.id) ? `<span class="pillar-tag">Tiang</span>` : ""}
    </div>
    ${v.text.trim()
      ? `<p class="muted clamp">${esc(v.text)}</p>`
      : `<p class="empty">${esc(b.q)}</p>`}
    ${n ? `<div class="meta"><span>${n} adegan</span></div>` : ""}
  </button>`;
}

export function boardView(p) {
  const g = progress(p);
  const loose = scenesOf(p, null);
  return `
    <p class="hint">${g.filled} dari 15 ketukan terisi · ${g.pillars} dari 5 tiang utama.
    Kosong itu sah; papan ini cermin, bukan nilai ujian.</p>

    <div class="card">
      <div class="row">
        <div class="grow">
          <h3>Adegan lepas</h3>
          <p class="muted small">${loose.length
            ? `${loose.length} adegan belum punya rumah. Tempel kapan sudah jelas tempatnya.`
            : "Adegan yang sudah terbayang tapi belum tahu masuk ketukan mana."}</p>
        </div>
      </div>
      <div class="row" style="margin-top:12px">
        <button class="btn solid" data-action="add-scene" data-beat="">+ Adegan lepas</button>
        ${loose.length ? `<button class="btn" data-action="open-loose">Lihat semuanya</button>` : ""}
      </div>
    </div>

    ${ACTS.map((act) => `
      <section class="act">
        <h2>${act.name}</h2>
        <p class="hint">${act.hint}</p>
        ${BEATS.filter((b) => b.act === act.n).map((b) => beatCard(p, b)).join("")}
      </section>`).join("")}`;
}

// --- Adegan -----------------------------------------------------------------

export function sceneCard(s, i, total) {
  const e = EMOTIONS[s.emotion];
  return `<div class="card scene-card">
    <button class="body" data-action="open-scene" data-id="${s.id}">
      <h3><span class="emo ${s.emotion}">${e.mark}</span> ${esc(s.title) || "Adegan tanpa judul"}</h3>
      ${s.what.trim() ? `<p class="muted clamp">${esc(s.what)}</p>` : ""}
      <div class="meta">
        <span>${s.status}</span>
        ${s.hook.trim() ? "<span>ada kait</span>" : ""}
      </div>
    </button>
    <div class="order">
      <button data-action="scene-up" data-id="${s.id}" ${i === 0 ? "disabled" : ""}
        aria-label="Naikkan">↑</button>
      <button data-action="scene-down" data-id="${s.id}" ${i === total - 1 ? "disabled" : ""}
        aria-label="Turunkan">↓</button>
    </div>
  </div>`;
}

const sceneList = (list) => list.length
  ? list.map((s, i) => sceneCard(s, i, list.length)).join("")
  : `<p class="empty">Belum ada adegan di sini.</p>`;

export function beatView(p, b) {
  const v = p.beats[b.id];
  return `
    <p class="hint">${ACTS[b.act - 1].name} · ketukan ${b.id} dari 15
    ${isPillar(b.id) ? " · tiang utama" : ""}</p>
    <p class="question">${esc(b.q)}</p>
    ${area(`data-beat-field="text"`, v.text, "Tulis seadanya dulu. Satu kalimat juga cukup.", "big")}
    <h2>Adegan</h2>
    <p class="hint">Pecah ketukan ini jadi adegan atau bab, kalau sudah terbayang.</p>
    ${sceneList(scenesOf(p, b.id))}
    <button class="btn wide" data-action="add-scene" data-beat="${b.id}">+ Adegan di sini</button>
    <details ${v.note ? "open" : ""}>
      <summary>Catatan ketukan</summary>
      ${area(`data-beat-field="note"`, v.note, "Keraguan, pilihan lain, hal yang belum diputuskan.")}
    </details>
    <div class="row" style="margin-top:16px">
      ${b.id > 1 ? `<button class="btn ghost" data-action="open-beat" data-id="${b.id - 1}">‹ ${beatById(b.id - 1).name}</button>` : ""}
      <span class="grow"></span>
      ${b.id < 15 ? `<button class="btn ghost" data-action="open-beat" data-id="${b.id + 1}">${beatById(b.id + 1).name} ›</button>` : ""}
    </div>`;
}

export function looseView(p) {
  return `
    <p class="hint">Buat adegannya dulu, pikirkan rumahnya belakangan.
    Buka satu adegan untuk menempelkannya ke ketukan.</p>
    ${sceneList(scenesOf(p, null))}
    <button class="btn solid wide" data-action="add-scene" data-beat="">+ Adegan lepas</button>`;
}

export function sceneView(p, s) {
  const f = (k) => `data-scene-field="${k}"`;
  const options = [
    `<option value="" ${s.beatId === null ? "selected" : ""}>Adegan lepas (belum ditempel)</option>`,
    ...BEATS.map((b) => `<option value="${b.id}" ${s.beatId === b.id ? "selected" : ""}>
      ${b.id}. ${b.name}</option>`),
  ].join("");
  return `
    <input class="title" type="text" ${f("title")} value="${esc(s.title)}"
      placeholder="Judul kerja adegan" autocomplete="off">
    ${field("Terjadi apa", area(f("what"), s.what, "Adegannya sendiri, seadanya.", "big"))}
    ${field("Arah emosi", `<div class="segments">${Object.entries(EMOTIONS).map(([k, e]) =>
      `<button data-action="set-emotion" data-value="${k}" aria-pressed="${s.emotion === k}">
        ${e.mark} ${e.label}</button>`).join("")}</div>`,
      "Keadaan tokoh di akhir adegan dibanding awalnya.")}
    ${field("Yang berubah", area(f("change"), s.change, "Apa yang tidak sama lagi sesudah adegan ini?"))}
    ${field("Kait lanjutan", area(f("hook"), s.hook, "Kenapa pembaca membuka bab berikutnya?"))}
    ${field("Rumahnya", `<select data-action-change="move-scene">${options}</select>`)}

    <details>
      <summary>Tambah detail</summary>
      ${field("Tokoh ingin apa di adegan ini", text(f("want"), s.want))}
      ${field("Apa yang menghalangi", text(f("obstacle"), s.obstacle))}
      ${p.characters.length ? field("Tokoh hadir", `<div class="chips">${p.characters.map((c) =>
        `<button data-action="toggle-character" data-id="${c.id}"
          aria-pressed="${s.characterIds.includes(c.id)}">${esc(c.name) || "Tanpa nama"}</button>`).join("")}</div>`) : ""}
      ${field("Status", `<select data-scene-field="status">${STATUSES.map((x) =>
        `<option ${s.status === x ? "selected" : ""}>${x}</option>`).join("")}</select>`)}
      ${field("Perkiraan kata", text(f("words"), s.words, "Bebas, boleh kosong"))}
      ${field("Catatan", area(f("note"), s.note))}
    </details>
    <hr>
    <button class="btn danger wide" data-action="delete-scene">Hapus adegan ini</button>`;
}

// --- Tokoh ------------------------------------------------------------------

export function charactersView(p) {
  return `
    <p class="hint">Tokoh utama dulu. Yang lain cukup kartu ringan.</p>
    ${p.characters.length ? p.characters.map((c) => `
      <button class="card" data-action="open-character" data-id="${c.id}">
        <h3>${esc(c.name) || "Tanpa nama"}${c.role ? ` <span class="muted small">· ${esc(c.role)}</span>` : ""}</h3>
        ${c.want.trim() ? `<p class="muted clamp">Ingin: ${esc(c.want)}</p>`
          : c.summary.trim() ? `<p class="muted clamp">${esc(c.summary)}</p>` : ""}
      </button>`).join("")
      : `<div class="card"><p class="muted">Belum ada tokoh. Satu orang yang menginginkan sesuatu sudah cukup untuk mulai.</p></div>`}
    <button class="btn solid wide" data-action="add-character">+ Tokoh</button>`;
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
    ${field("Catatan", area(f("note"), c.note,
      "Hubungan dengan tokoh utama, keadaan awal dan akhir, apa pun."))}
    <hr>
    <button class="btn danger wide" data-action="delete-character">Hapus tokoh ini</button>`;
}

// --- Periksa ----------------------------------------------------------------

export function checkView(p) {
  const c = checkProject(p);
  const item = (action, id, main, sub = "") => `
    <button class="check-item" data-action="${action}" ${id != null ? `data-id="${id}"` : ""}>
      <span class="grow">${main}${sub ? `<br><span class="muted small">${sub}</span>` : ""}</span>
      <span class="go">›</span>
    </button>`;
  const sceneItem = (s) => item("open-scene", s.id,
    esc(s.title) || "Adegan tanpa judul",
    s.beatId ? `${s.beatId}. ${beatById(s.beatId).name}` : "Adegan lepas");
  const max = Math.max(1, ...c.acts.map((a) => a.scenes));

  const section = (title, hint, body) => body
    ? `<h2>${title}</h2>${hint ? `<p class="hint">${hint}</p>` : ""}<div class="card">${body}</div>` : "";

  return `
    <p class="hint">Cermin sederhana dari isianmu sendiri. Tidak ada skor,
    karena cerita bagus tidak bisa dijumlahkan.</p>

    ${c.emptyPillars.length ? section("Tiang yang belum berdiri",
      "Lima tiang ini yang membuat cerita terlihat. Mulai dari sini kalau buntu.",
      c.emptyPillars.map((b) => item("open-beat", b.id, `${b.id}. ${b.name}`, esc(b.q))).join(""))
      : `<div class="card"><h3>Lima tiangnya berdiri</h3>
         <p class="muted">Ceritanya sudah kelihatan bentuknya. Sisanya daging.</p></div>`}

    ${section("Ketukan kosong", "Boleh kosong. Ini cuma supaya kelihatan.",
      c.emptyBeats.filter((b) => !isPillar(b.id))
        .map((b) => item("open-beat", b.id, `${b.id}. ${b.name}`)).join(""))}

    ${section("Adegan lepas", "Sudah terbayang, belum punya rumah.",
      c.looseScenes.map(sceneItem).join(""))}

    ${section("Adegan tanpa perubahan",
      "Emosinya datar dan belum jelas apa yang berubah. Mungkin memang jeda, mungkin bisa dibuang.",
      c.withoutChange.map(sceneItem).join(""))}

    ${section("Tanpa kait lanjutan", "Pembaca belum diberi alasan membuka bab berikutnya.",
      c.withoutHook.map(sceneItem).join(""))}

    <h2>Keseimbangan babak</h2>
    <div class="card">
      <div class="bars">${c.acts.map((a) => `
        <div class="bar">
          <div class="row"><span class="grow">${a.name}</span>
            <span>${a.scenes} adegan · ${a.filled}/${a.beats} ketukan</span></div>
          <div class="track"><div class="fill" style="width:${Math.round(a.scenes / max * 100)}%"></div></div>
        </div>`).join("")}
      </div>
      ${c.actNotes.map((n) => `<p class="muted small">${esc(n.text)}</p>`).join("")}
    </div>

    <h2>Awal dan akhir</h2>
    <div class="pair">
      <div class="card"><span class="label">Gambar Pembuka</span>
        <p>${c.opening ? esc(c.opening) : `<span class="empty">Belum diisi.</span>`}</p></div>
      <div class="card"><span class="label">Gambar Penutup</span>
        <p>${c.closing ? esc(c.closing) : `<span class="empty">Belum diisi.</span>`}</p></div>
    </div>
    <p class="hint">Jarak di antara keduanya adalah ceritanya.</p>

    ${c.mainCharacter ? `
    <h2>${esc(c.mainCharacter.name) || "Tokoh utama"}</h2>
    <div class="pair">
      <div class="card"><span class="label">Ingin</span>
        <p>${c.mainCharacter.want.trim() ? esc(c.mainCharacter.want) : `<span class="empty">Belum diisi.</span>`}</p></div>
      <div class="card"><span class="label">Butuh</span>
        <p>${c.mainCharacter.need.trim() ? esc(c.mainCharacter.need) : `<span class="empty">Belum diisi.</span>`}</p></div>
    </div>
    <p class="hint">Kalau dua-duanya sama, tokohnya belum punya tempat untuk berubah.</p>` : ""}`;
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
