// model.js — data dan logika Papan Cerita.
// Murni: tidak menyentuh DOM, IndexedDB, atau jaringan, jadi bisa diuji
// langsung dengan Node (lihat tests/model.test.js).
//
// Satu proyek adalah satu objek utuh. Adegan menyimpan `beatId`;
// `beatId: null` berarti adegan lepas yang belum punya rumah.

export const SCHEMA_VERSION = 1;

// Lima tiang utama: kalau lima ini terisi, ceritanya sudah terlihat.
export const PILLARS = [1, 4, 9, 11, 15];

export const ACTS = [
  { n: 1, name: "Babak Satu", hint: "Dunia lama, lalu sesuatu mematahkannya." },
  { n: 2, name: "Babak Dua", hint: "Dunia baru. Tokoh belajar dengan cara yang sakit." },
  { n: 3, name: "Babak Tiga", hint: "Pelajaran itu dibuktikan lewat tindakan." },
];

// Nama Indonesia di depan, nama ketukan aslinya mendampingi dengan kecil.
// Pertanyaan pemandunya bahasa sendiri, satu saja per ketukan.
export const BEATS = [
  { id: 1, act: 1, name: "Gambar Pembuka", en: "Opening Image",
    q: "Kalau hidup tokohmu sekarang jadi satu gambar, gambar apa itu?" },
  { id: 2, act: 1, name: "Tema Terucap", en: "Theme Stated",
    q: "Siapa yang tanpa sadar mengucapkan pelajaran cerita ini, jauh sebelum tokohmu paham?" },
  { id: 3, act: 1, name: "Pengenalan", en: "Set-Up",
    q: "Seperti apa dunia lamanya, dan apa yang diam-diam kurang di sana?" },
  { id: 4, act: 1, name: "Katalis", en: "Catalyst",
    q: "Peristiwa apa yang membuat hidup lama tidak bisa berjalan seperti biasa lagi?" },
  { id: 5, act: 1, name: "Perdebatan", en: "Debate",
    q: "Kenapa dia ragu maju, dan apa harganya kalau dia tetap diam?" },
  { id: 6, act: 2, name: "Masuk Babak Dua", en: "Break into Two",
    q: "Pilihan apa yang dia ambil sendiri untuk masuk ke keadaan baru?" },
  { id: 7, act: 2, name: "Cerita B", en: "B Story",
    q: "Hubungan atau jalur kedua apa yang sebenarnya mengajarinya tema cerita ini?" },
  { id: 8, act: 2, name: "Janji Cerita", en: "Fun and Games",
    q: "Adegan-adegan apa yang dijanjikan judul dan genremu kepada pembaca?" },
  { id: 9, act: 2, name: "Titik Tengah", en: "Midpoint",
    q: "Kemenangan palsu atau kekalahan palsu apa yang menaikkan taruhan di tengah jalan?" },
  { id: 10, act: 2, name: "Tekanan Mendekat", en: "Bad Guys Close In",
    q: "Apa saja yang makin menutup ruang geraknya, dari luar dan dari dalam dirinya?" },
  { id: 11, act: 2, name: "Semua Hilang", en: "All Is Lost",
    q: "Keadaan terburuknya apa, saat cara lamanya terbukti gagal?" },
  { id: 12, act: 2, name: "Malam Gelap", en: "Dark Night of the Soul",
    q: "Di titik paling sepi itu, apa yang akhirnya dia akui tentang dirinya?" },
  { id: 13, act: 3, name: "Masuk Babak Tiga", en: "Break into Three",
    q: "Pemahaman baru itu jadi rencana apa?" },
  { id: 14, act: 3, name: "Final", en: "Finale",
    q: "Tindakan apa yang membuktikan dia sudah berubah, bukan sekadar mengatakannya?" },
  { id: 15, act: 3, name: "Gambar Penutup", en: "Final Image",
    q: "Gambar terakhirnya apa, dan sejauh apa jaraknya dari gambar pembuka?" },
];

export const beatById = (id) => BEATS.find((b) => b.id === Number(id)) || null;
export const isPillar = (id) => PILLARS.includes(Number(id));

export const STATUSES = ["ide", "dirancang", "ditulis", "selesai"];

// Tag genre pilihan dan bentuk cerita (layar Cerita). Keduanya boleh
// ditambah tulisan sendiri; daftar ini cuma jalan pintasnya.
export const GENRE_CHOICES = ["Drama", "Komedi", "Misteri", "Romansa", "Horor",
  "Fantasi", "Fiksi ilmiah", "Laga", "Thriller", "Slice of life", "Keluarga", "Sejarah"];
export const FORM_CHOICES = ["Cerita bersambung", "Novel", "Cerita pendek", "Film"];
export const ROLE_CHOICES = ["Tokoh utama", "Pendukung", "Lawan"];
export const EMOTIONS = {
  naik: { label: "naik", mark: "↗" },
  turun: { label: "turun", mark: "↘" },
  datar: { label: "datar", mark: "→" },
};

export function uid() {
  return (globalThis.crypto?.randomUUID?.() ||
    "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10));
}

const now = () => new Date().toISOString();
const str = (v) => (typeof v === "string" ? v : v == null ? "" : String(v));

export function createProject(title = "", opts = {}) {
  const t = opts.now || now();
  return {
    id: opts.id || uid(),
    schema: SCHEMA_VERSION,
    title: str(title).trim(),
    logline: "",
    genre: "",        // teks lama, disimpan apa adanya; yang hidup genres+tone
    genres: [],       // tag genre terpilih
    tone: "",         // nada, misalnya "hangat"
    theme: "",
    promise: "",      // janji kepada pembaca
    form: "",         // cerita bersambung / novel / film / cerita pendek
    target: "",       // perkiraan bab atau adegan, bebas
    note: "",
    // startedAt/updatedAt dicatat diam-diam untuk kelak; tidak ditampilkan.
    beats: Object.fromEntries(BEATS.map((b) => [b.id,
      { text: "", note: "", startedAt: null, updatedAt: null }])),
    scenes: [],
    characters: [],
    createdAt: t,
    updatedAt: t,
  };
}

export function touch(project, opts = {}) {
  project.updatedAt = opts.now || now();
  return project;
}

// Catatan waktu diam-diam: beat mulai saat pertama ada isinya.
// Tidak ada tanggal yang ditampilkan di permukaan.
export function markBeat(project, id, at = now()) {
  const v = project.beats[Number(id)];
  if (!v) return;
  v.startedAt = v.startedAt || at;
  v.updatedAt = at;
}

// Kata yang sudah tertulis di adegan: isi adegannya, bukan judul dan
// bukan field perkiraan kata.
export const SCENE_WORD_FIELDS = ["what", "change", "hook", "want", "obstacle", "note"];
export const countWords = (text) => {
  const t = str(text).trim();
  return t ? t.split(/\s+/).length : 0;
};
export const sceneWordCount = (s) =>
  SCENE_WORD_FIELDS.reduce((n, k) => n + countWords(s?.[k]), 0);
export const beatWordCount = (project, beatId) =>
  scenesOf(project, beatId).reduce((n, s) => n + sceneWordCount(s), 0);
// Total cerita: semua adegan, termasuk yang masih lepas.
export const projectWordCount = (project) =>
  project.scenes.reduce((n, s) => n + sceneWordCount(s), 0);

// --- Komentar isi adegan ----------------------------------------------------
// Komentar hanya menempel pada `what` (isi adegan). Jangkarnya kutipan
// persis + posisi terakhir yang diketahui; tidak ada HTML di data.

const cleanComment = (raw) => {
  if (!raw || typeof raw !== "object") return null;
  const quote = str(raw.quote);
  const text = str(raw.text).trim();
  if (!quote.trim() || !text) return null;
  const start = Number.isFinite(Number(raw.start)) ? Math.max(0, Math.trunc(Number(raw.start))) : 0;
  const end = Number.isFinite(Number(raw.end))
    ? Math.max(start, Math.trunc(Number(raw.end))) : start + quote.length;
  return {
    // ID dipakai di atribut dan nama lembar; hanya bentuk aman yang lolos.
    id: typeof raw.id === "string" && /^[A-Za-z0-9_-]+$/.test(raw.id) ? raw.id : uid(),
    quote,
    start,
    end,
    text,
    resolved: Boolean(raw.resolved),
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : now(),
    resolvedAt: typeof raw.resolvedAt === "string" ? raw.resolvedAt : null,
  };
};

export function cleanComments(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).map(cleanComment).filter(Boolean)
    .map((c) => {
      if (seen.has(c.id)) c.id = uid();
      seen.add(c.id);
      return c;
    });
}

export function addComment(scene, fields = {}) {
  if (!scene) return null;
  const quote = str(fields.quote);
  const text = str(fields.text).trim();
  if (!quote.trim() || !text) return null;
  const start = Number.isFinite(Number(fields.start))
    ? Math.max(0, Math.trunc(Number(fields.start))) : 0;
  const comment = cleanComment({
    ...fields,
    quote,
    text,
    start,
    end: Number.isFinite(Number(fields.end)) ? Number(fields.end) : start + quote.length,
    resolved: false,
    resolvedAt: null,
    createdAt: typeof fields.createdAt === "string" ? fields.createdAt : now(),
  });
  if (!comment) return null;
  if (!Array.isArray(scene.comments)) scene.comments = [];
  scene.comments.push(comment);
  return comment;
}

// Cari kutipan persis di teks sekarang. Bila muncul berkali-kali,
// yang terdekat dengan posisi lama yang dipakai. Tidak ketemu berarti
// tidak menempel; jangan pernah menyorot teks lain sebagai gantinya.
export function commentAnchor(scene, comment) {
  const body = str(scene?.what);
  const quote = str(comment?.quote);
  if (!quote) return { attached: false, start: -1, end: -1 };
  const oldStart = Number.isFinite(Number(comment.start)) ? Number(comment.start) : 0;
  let best = -1;
  let from = 0;
  while (from <= body.length) {
    const at = body.indexOf(quote, from);
    if (at < 0) break;
    if (best < 0 || Math.abs(at - oldStart) < Math.abs(best - oldStart)) best = at;
    from = at + Math.max(1, quote.length);
  }
  return best < 0
    ? { attached: false, start: -1, end: -1 }
    : { attached: true, start: best, end: best + quote.length };
}

export const commentAnchors = (scene, { unresolvedOnly = true } = {}) =>
  cleanComments(scene?.comments)
    .filter((c) => !unresolvedOnly || !c.resolved)
    .map((comment) => ({ comment, ...commentAnchor(scene, comment) }));

// Sesudah teks diubah, posisi yang masih menempel mengikuti kutipannya.
// Yang tidak ketemu dibiarkan pada posisi lama sebagai petunjuk terakhir.
export function refreshCommentAnchors(scene) {
  if (!scene || !Array.isArray(scene.comments)) return false;
  let changed = false;
  for (const comment of scene.comments) {
    const anchor = commentAnchor(scene, comment);
    if (anchor.attached && (comment.start !== anchor.start || comment.end !== anchor.end)) {
      comment.start = anchor.start;
      comment.end = anchor.end;
      changed = true;
    }
  }
  return changed;
}

export function setCommentResolved(scene, id, resolved, at = now()) {
  const comment = scene?.comments?.find((c) => c.id === id);
  if (!comment) return false;
  comment.resolved = Boolean(resolved);
  comment.resolvedAt = comment.resolved ? at : null;
  return true;
}

export function removeComment(scene, id) {
  if (!scene || !Array.isArray(scene.comments)) return false;
  const before = scene.comments.length;
  scene.comments = scene.comments.filter((c) => c.id !== id);
  return scene.comments.length !== before;
}

// --- Adegan -----------------------------------------------------------------

export function scenesOf(project, beatId) {
  const key = beatId == null ? null : Number(beatId);
  return project.scenes
    .filter((s) => s.beatId === key)
    .sort((a, b) => a.order - b.order);
}

function renumber(project, beatId) {
  scenesOf(project, beatId).forEach((s, i) => { s.order = i; });
}

export function addScene(project, beatId = null, fields = {}) {
  const key = beatId == null ? null : Number(beatId);
  const scene = {
    id: fields.id || uid(),
    beatId: key,
    order: scenesOf(project, key).length,
    title: str(fields.title),
    what: str(fields.what),          // terjadi apa
    emotion: EMOTIONS[fields.emotion] ? fields.emotion : "datar",
    change: str(fields.change),      // apa yang berubah di akhir
    hook: str(fields.hook),          // kait lanjutan
    want: str(fields.want),          // tokoh ingin apa di adegan ini
    obstacle: str(fields.obstacle),  // apa yang menghalangi
    words: str(fields.words),        // perkiraan kata, bebas
    status: STATUSES.includes(fields.status) ? fields.status : "ide",
    characterIds: Array.isArray(fields.characterIds) ? [...fields.characterIds] : [],
    comments: cleanComments(fields.comments),
    note: str(fields.note),
    createdAt: typeof fields.createdAt === "string" ? fields.createdAt
      : fields.createdAt === null ? null : now(),
    updatedAt: typeof fields.updatedAt === "string" ? fields.updatedAt
      : fields.updatedAt === null ? null
      : (typeof fields.createdAt === "string" ? fields.createdAt : now()),
  };
  project.scenes.push(scene);
  if (key !== null && scene.createdAt) markBeat(project, key, scene.createdAt);
  return scene;
}

export const sceneById = (project, id) => project.scenes.find((s) => s.id === id) || null;

export function removeScene(project, id) {
  const scene = sceneById(project, id);
  if (!scene) return false;
  project.scenes = project.scenes.filter((s) => s.id !== id);
  renumber(project, scene.beatId);
  return true;
}

// Tempel adegan lepas ke ketukan, lepas lagi, atau pindah antar ketukan.
// Adegan mendarat di urutan terakhir rumah barunya.
export function moveScene(project, id, beatId) {
  const scene = sceneById(project, id);
  if (!scene) return false;
  const from = scene.beatId;
  const to = beatId == null || beatId === "" ? null : Number(beatId);
  if (to !== null && !beatById(to)) return false;
  if (from === to) return true;
  scene.beatId = to;
  scene.updatedAt = now();
  if (to !== null) markBeat(project, to, scene.updatedAt);
  scene.order = scenesOf(project, to).filter((s) => s.id !== id).length;
  renumber(project, from);
  renumber(project, to);
  return true;
}

export function reorderScene(project, id, dir) {
  const scene = sceneById(project, id);
  if (!scene) return false;
  const list = scenesOf(project, scene.beatId);
  const i = list.findIndex((s) => s.id === id);
  const j = i + (dir < 0 ? -1 : 1);
  if (j < 0 || j >= list.length) return false;
  [list[i].order, list[j].order] = [list[j].order, list[i].order];
  renumber(project, scene.beatId);
  return true;
}

// --- Tokoh ------------------------------------------------------------------

export function addCharacter(project, fields = {}) {
  const c = {
    id: fields.id || uid(),
    name: str(fields.name),
    role: str(fields.role),        // utama / pendukung / lawan, bebas
    summary: str(fields.summary),
    want: str(fields.want),        // keinginan yang terlihat
    need: str(fields.need),        // kebutuhan yang sebenarnya
    wound: str(fields.wound),      // luka atau kekurangan
    note: str(fields.note),
  };
  project.characters.push(c);
  return c;
}

export const characterById = (p, id) => p.characters.find((c) => c.id === id) || null;

export function removeCharacter(project, id) {
  const before = project.characters.length;
  project.characters = project.characters.filter((c) => c.id !== id);
  project.scenes.forEach((s) => {
    s.characterIds = s.characterIds.filter((x) => x !== id);
  });
  return project.characters.length !== before;
}

// --- Kemajuan dan Periksa ---------------------------------------------------

export const beatFilled = (project, id) =>
  Boolean(project.beats[id]?.text.trim()) || scenesOf(project, id).length > 0;

export function progress(project) {
  const filled = BEATS.filter((b) => beatFilled(project, b.id)).length;
  const pillars = PILLARS.filter((id) => beatFilled(project, id)).length;
  return { filled, total: BEATS.length, pillars, pillarsTotal: PILLARS.length,
           scenes: project.scenes.length, loose: scenesOf(project, null).length };
}

// Cermin, bukan nilai ujian. Semua dihitung dari data sungguhan,
// tanpa skor dan tanpa menghakimi.
export function checkProject(project) {
  const placed = project.scenes.filter((s) => s.beatId !== null);
  const acts = ACTS.map((act) => {
    const beats = BEATS.filter((b) => b.act === act.n);
    const scenes = placed.filter((s) => beatById(s.beatId)?.act === act.n).length;
    return { ...act, beats: beats.length,
             filled: beats.filter((b) => beatFilled(project, b.id)).length, scenes };
  });
  const totalPlaced = placed.length;
  const actNotes = [];
  if (totalPlaced >= 6) {
    // Patokan kasar saja: tengah memang paling panjang.
    const share = acts.map((a) => a.scenes / totalPlaced);
    if (share[0] > 0.45) actNotes.push({ act: 1, text: "Babak Satu terasa gemuk. Ceritanya mungkin kelamaan berangkat." });
    if (share[1] < 0.3) actNotes.push({ act: 2, text: "Tengahnya kurus. Di sinilah pembaca biasanya tinggal paling lama." });
    if (acts[2].scenes === 0) actNotes.push({ act: 3, text: "Belum ada adegan di Babak Tiga. Akhirnya belum kelihatan." });
    else if (share[2] > 0.45) actNotes.push({ act: 3, text: "Babak Tiga terasa panjang untuk sebuah penyelesaian." });
  }
  const main = project.characters[0] || null;
  return {
    emptyBeats: BEATS.filter((b) => !beatFilled(project, b.id)),
    emptyPillars: PILLARS.filter((id) => !beatFilled(project, id)).map(beatById),
    looseScenes: scenesOf(project, null),
    withoutChange: placed.filter((s) => !s.change.trim() && s.emotion === "datar"),
    withoutHook: placed.filter((s) => !s.hook.trim()),
    acts, actNotes,
    opening: project.beats[1]?.text.trim() || "",
    closing: project.beats[15]?.text.trim() || "",
    mainCharacter: main ? { name: main.name, want: main.want, need: main.need } : null,
  };
}

// --- Cadangan JSON dan Markdown ---------------------------------------------

const cleanGenres = (list) => [...new Set(
  (Array.isArray(list) ? list : []).map((g) => str(g).trim()).filter(Boolean))];

// Genre lama berupa satu teks bebas ("Drama hangat, sedikit komedi").
// Nama genre yang dikenal diangkat jadi tag, sisa katanya jadi nada.
// Kalau tidak ada yang dikenal, teksnya utuh jadi nada — tidak ada yang
// hilang dan tidak ada yang dikarang.
export function parseLegacyGenre(text) {
  const raw = str(text).trim();
  if (!raw) return { genres: [], tone: "" };
  const genres = [];
  let rest = raw;
  // Nama terpanjang dulu, supaya "Fiksi ilmiah" tidak kepotong.
  for (const name of [...GENRE_CHOICES].sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`\\b${name.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}\\b`, "i");
    if (re.test(rest)) { genres.push(name); rest = rest.replace(new RegExp(re.source, "gi"), " "); }
  }
  if (!genres.length) return { genres: [], tone: raw };
  genres.sort((a, b) => raw.toLowerCase().indexOf(a.toLowerCase()) -
                         raw.toLowerCase().indexOf(b.toLowerCase()));
  const tone = rest
    .replace(/\b(dan|dengan|sedikit|agak|plus)\b/gi, " ")
    .replace(/[,;/+&]+/g, " ").replace(/\s+/g, " ").trim();
  return { genres, tone };
}

// Merapikan proyek dari berkas impor atau skema lama. Apa pun yang tidak
// dikenal dibuang dengan aman, yang kurang diisi kosong.
export function normalizeProject(raw) {
  if (!raw || typeof raw !== "object") throw new Error("Proyek tidak terbaca.");
  const p = createProject(str(raw.title), {
    id: typeof raw.id === "string" && raw.id ? raw.id : undefined,
    now: typeof raw.createdAt === "string" ? raw.createdAt : undefined,
  });
  for (const k of ["logline", "genre", "theme", "promise", "form", "target", "note"]) {
    p[k] = str(raw[k]);
  }
  // Aditif: data baru membawa genres[]+tone; data lama diurai dari teksnya.
  if (Array.isArray(raw.genres)) {
    p.genres = cleanGenres(raw.genres);
    p.tone = str(raw.tone);
  } else {
    const parsed = parseLegacyGenre(raw.genre);
    p.genres = parsed.genres;
    p.tone = str(raw.tone).trim() ? str(raw.tone) : parsed.tone;
  }
  if (typeof raw.updatedAt === "string") p.updatedAt = raw.updatedAt;
  for (const b of BEATS) {
    const v = raw.beats?.[b.id] ?? raw.beats?.[String(b.id)];
    if (v && typeof v === "object") p.beats[b.id] = { text: str(v.text), note: str(v.note),
      startedAt: typeof v.startedAt === "string" ? v.startedAt : null,
      updatedAt: typeof v.updatedAt === "string" ? v.updatedAt : null };
    else if (typeof v === "string") p.beats[b.id] = { text: v, note: "", startedAt: null, updatedAt: null };
  }
  p.characters = [];
  for (const c of Array.isArray(raw.characters) ? raw.characters : []) {
    if (c && typeof c === "object") addCharacter(p, c);
  }
  const beatTimes = Object.fromEntries(BEATS.map((b) =>
    [b.id, { startedAt: p.beats[b.id].startedAt, updatedAt: p.beats[b.id].updatedAt }]));
  p.scenes = [];
  const scenes = (Array.isArray(raw.scenes) ? raw.scenes : [])
    .filter((s) => s && typeof s === "object")
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  for (const s of scenes) {
    const beatId = s.beatId == null || !beatById(s.beatId) ? null : Number(s.beatId);
    addScene(p, beatId, {
      ...s,
      createdAt: typeof s.createdAt === "string" ? s.createdAt : null,
      updatedAt: typeof s.updatedAt === "string" ? s.updatedAt : null,
      characterIds: (s.characterIds || []).filter((id) => characterById(p, id)),
    });
  }
  // Impor tidak mengarang tanggal: kembalikan catatan waktu apa adanya.
  for (const b of BEATS) Object.assign(p.beats[b.id], beatTimes[b.id]);
  return p;
}

export function exportJSON(projects, opts = {}) {
  return JSON.stringify({
    app: "papan-cerita",
    schema: SCHEMA_VERSION,
    exportedAt: opts.now || now(),
    projects,
  }, null, 2);
}

export function importJSON(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error("Berkasnya bukan JSON yang terbaca."); }
  const list = Array.isArray(data) ? data
    : Array.isArray(data?.projects) ? data.projects
    : data && typeof data === "object" && data.beats ? [data] : null;
  if (!list) throw new Error("Tidak ada proyek Papan Cerita di berkas itu.");
  return list.map(normalizeProject);
}

export function projectToMarkdown(project) {
  const L = [];
  const line = (label, v) => { if (str(v).trim()) L.push(`- **${label}:** ${str(v).trim()}`); };
  L.push(`# ${project.title || "Tanpa judul"}`, "");
  if (project.logline.trim()) L.push(`> ${project.logline.trim()}`, "");
  line("Genre", (project.genres || []).join(", "));
  line("Nada", project.tone);
  if (!(project.genres || []).length && !str(project.tone).trim())
    line("Genre dan nada", project.genre);
  line("Tema", project.theme);
  line("Janji kepada pembaca", project.promise);
  line("Bentuk", project.form);
  line("Perkiraan", project.target);
  if (L[L.length - 1] !== "") L.push("");

  if (project.characters.length) {
    L.push("## Tokoh", "");
    for (const c of project.characters) {
      L.push(`### ${c.name || "Tanpa nama"}${c.role ? ` — ${c.role}` : ""}`, "");
      if (c.summary.trim()) L.push(c.summary.trim(), "");
      line("Keinginan", c.want); line("Kebutuhan", c.need);
      line("Luka", c.wound); line("Catatan", c.note);
      L.push("");
    }
  }

  const sceneLines = (s, i) => {
    L.push(`#### ${i + 1}. ${s.title || "Adegan tanpa judul"} ${EMOTIONS[s.emotion].mark}`, "");
    if (s.what.trim()) L.push(s.what.trim(), "");
    line("Tokoh ingin", s.want); line("Yang menghalangi", s.obstacle);
    line("Yang berubah", s.change); line("Kait lanjutan", s.hook);
    const names = s.characterIds.map((id) => characterById(project, id)?.name).filter(Boolean);
    line("Tokoh hadir", names.join(", "));
    line("Perkiraan kata", s.words); line("Status", s.status); line("Catatan", s.note);
    L.push("");
  };

  for (const act of ACTS) {
    L.push(`## ${act.name}`, "");
    for (const b of BEATS.filter((x) => x.act === act.n)) {
      L.push(`### ${b.id}. ${b.name}`, "");
      const v = project.beats[b.id];
      L.push(v.text.trim() || "_(masih kosong)_", "");
      if (v.note.trim()) L.push(`Catatan: ${v.note.trim()}`, "");
      scenesOf(project, b.id).forEach(sceneLines);
    }
  }

  const loose = scenesOf(project, null);
  if (loose.length) {
    L.push("## Adegan lepas", "", "Belum ditempel ke ketukan mana pun.", "");
    loose.forEach(sceneLines);
  }
  if (project.note.trim()) L.push("## Catatan", "", project.note.trim(), "");
  return L.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

export const slugify = (s) =>
  str(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cerita";
