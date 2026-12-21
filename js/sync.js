// sync.js — sinkronisasi GitHub, offline-first.
//
// IndexedDB tetap sumber utama di perangkat; repo data privat hanya
// salinan yang menyusul. Satu berkas per cerita di stories/<id>.json,
// isinya persis ekspor proyek. Token tidak pernah masuk berkas itu,
// tidak diekspor, dan tidak dilog — token hidup di meta perangkat ini
// dan hanya lewat kepala Authorization ke api.github.com.
//
// Aturan yang tidak boleh dilanggar: tidak ada tulisan yang ditimpa
// diam-diam. Bila lokal berubah DAN remote berubah sejak salinan
// terakhir yang diketahui, remote masuk sebagai cerita salinan
// berpenanda konflik dan lokal tetap jadi yang asli.

import { exportJSON, importJSON, uid } from "./model.js";

export const DEFAULT_REPO = "marioelyan/papan-cerita-data";
const API = "https://api.github.com";

export const freshSyncState = (repo = DEFAULT_REPO) => ({
  repo,
  connected: false,
  lastSyncAt: null,
  error: null,     // hanya yang butuh user (merah): { kind, message }
  notice: "",      // kabar terakhir yang perlu dibaca, mis. konflik
  known: {},       // id -> { sha, updatedAt } salinan remote terakhir
  dirty: {},       // id -> true, antrean belum terkirim (awet)
  deletes: {},     // id -> sha terakhir, antrean hapus (awet)
});

export function normalizeSyncState(raw) {
  const s = { ...freshSyncState(), ...(raw && typeof raw === "object" ? raw : {}) };
  for (const k of ["known", "dirty", "deletes"])
    if (!s[k] || typeof s[k] !== "object") s[k] = {};
  if (typeof s.repo !== "string" || !s.repo.trim()) s.repo = DEFAULT_REPO;
  s.connected = Boolean(s.connected);
  return s;
}

export function parseRepo(text) {
  const t = String(text || "").trim()
    .replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "").replace(/\/+$/, "");
  return /^[\w.-]+\/[\w.-]+$/.test(t) ? t : null;
}

export const markDirty = (state, id) => { if (id) { state.dirty[id] = true; delete state.deletes[id]; } };

// Hapus cerita: yang pernah tersinkron masuk antrean hapus, yang belum
// pernah ke repo cukup hilang dari antrean kirim.
export function queueDelete(state, id) {
  delete state.dirty[id];
  if (state.known[id]?.sha) state.deletes[id] = state.known[id].sha;
  delete state.known[id];
}

// Diam waktu aman (keputusan user): titik hanya bicara bila perlu.
export function syncDot(state, syncing = false) {
  if (!state?.connected) return "";
  if (state.error) return "failed";
  if (syncing) return "syncing";
  if (Object.keys(state.dirty).length || Object.keys(state.deletes).length) return "pending";
  return "";
}

// --- Base64 UTF-8 -----------------------------------------------------------

export function encodeContent(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// --- Galat ------------------------------------------------------------------
// Merah hanya yang butuh user. Jaringan, rate limit, dan server GitHub
// yang sedang lelah adalah amber: antrean tetap, coba lagi nanti.

export class SyncError extends Error {
  constructor(kind, message, status = 0) {
    super(message);
    this.kind = kind;       // auth | repo | rate | network | server | sha
    this.status = status;
    this.needsUser = kind === "auth" || kind === "repo";
  }
}

function httpError(res, body) {
  const status = res.status;
  const remaining = res.headers?.get?.("x-ratelimit-remaining");
  if (status === 429 || (status === 403 && (remaining === "0" || /rate limit/i.test(body || ""))))
    return new SyncError("rate", "GitHub minta jeda sebentar. Perubahanmu aman di antrean dan terkirim lagi nanti.", status);
  if (status === 401)
    return new SyncError("auth", "Tokennya ditolak GitHub. Mungkin salah salin atau sudah kedaluwarsa — buat token baru lalu masukkan lagi.", status);
  if (status === 403)
    return new SyncError("auth", "Tokennya tidak diizinkan ke repo ini. Periksa tokennya khusus repo data dan izin Contents-nya Read and write.", status);
  if (status === 404)
    return new SyncError("repo", "Reponya tidak ketemu, atau tokennya tidak bisa melihatnya. Periksa nama repo dan pilihan repo di tokennya.", status);
  if (status === 409 || status === 422)
    return new SyncError("sha", "Berkasnya berubah di GitHub barusan.", status);
  return new SyncError("server", `GitHub menjawab ${status}. Perubahanmu aman di antrean dan dicoba lagi nanti.`, status);
}

// --- Klien GitHub Contents API ----------------------------------------------

export function githubClient({ repo, token, fetchFn = fetch }) {
  const base = `${API}/repos/${repo}`;
  const headers = (accept = "application/vnd.github+json") => ({
    Accept: accept,
    Authorization: `Bearer ${token}`,
    "X-GitHub-Api-Version": "2022-11-28",
  });

  async function call(path, opts = {}, { allow404 = false } = {}) {
    let res;
    try {
      res = await fetchFn(base + path, { ...opts, headers: { ...headers(opts.accept), ...(opts.body ? { "Content-Type": "application/json" } : {}) } });
    } catch {
      throw new SyncError("network", "Tidak ada jaringan. Perubahanmu aman di antrean dan terkirim saat online lagi.");
    }
    if (res.status === 404 && allow404) return null;
    if (!res.ok) throw httpError(res, await res.text().catch(() => ""));
    if (res.status === 204) return null;
    return opts.accept?.includes("raw") ? res.text() : res.json();
  }

  const filePath = (id) => `/contents/stories/${encodeURIComponent(id)}.json`;

  return {
    // Verifikasi sungguhan: repo ada, token bisa melihat, dan bisa menulis.
    async verify() {
      const r = await call("");
      if (r?.permissions && r.permissions.push === false)
        throw new SyncError("auth", "Tokennya hanya bisa membaca. Ubah izin Contents-nya jadi Read and write.", 403);
      return r;
    },
    // Repo kosong total menjawab 404 di sini; PUT pertama yang
    // menginisialisasinya (perilaku resmi Contents API).
    async listStories() {
      const list = await call("/contents/stories", {}, { allow404: true });
      const out = new Map();
      for (const f of Array.isArray(list) ? list : []) {
        const m = /^(.+)\.json$/.exec(f.name || "");
        if (f.type === "file" && m) out.set(decodeURIComponent(m[1]), { sha: f.sha });
      }
      return out;
    },
    download: (id) => call(filePath(id), { accept: "application/vnd.github.raw+json" }, { allow404: true }),
    async fileSha(id) {
      const f = await call(filePath(id), {}, { allow404: true });
      return f?.sha || null;
    },
    async put(id, project, sha) {
      const body = {
        message: `Papan Cerita: ${project.title || "Tanpa judul"}`,
        content: encodeContent(exportJSON([project])),
        ...(sha ? { sha } : {}),
      };
      const r = await call(filePath(id), { method: "PUT", body: JSON.stringify(body) });
      return r?.content?.sha;
    },
    remove: (id, sha) => call(filePath(id), {
      method: "DELETE",
      body: JSON.stringify({ message: "Papan Cerita: hapus cerita", sha }),
    }, { allow404: true }),
  };
}

// --- Mesin sinkron ------------------------------------------------------------
// store: { list(), save(project), remove(id) } — IndexedDB di aplikasi,
// memori di uji. state diubah di tempat; pemanggil yang menyimpannya.

const sameProject = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function conflictTitle(project, at) {
  const d = new Date(at);
  const stamp = d.toLocaleString("id-ID", { day: "numeric", month: "short",
    year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(/\./g, ":");
  return `${project.title || "Tanpa judul"} (konflik ${stamp})`;
}

export async function syncNow({ state, store, client, now = () => new Date().toISOString() }) {
  const result = { pulled: 0, pushed: 0, deleted: 0, conflicts: [], changed: false };
  const remote = await client.listStories();
  let projects = await store.list();
  const byId = () => new Map(projects.map((p) => [p.id, p]));

  const download = async (id) => {
    const text = await client.download(id);
    if (!text) return null;
    try { return importJSON(text)[0] || null; } catch { return null; }
  };

  // Remote yang kalah konflik tidak hilang: dia jadi cerita sendiri.
  const keepRemoteCopy = async (remoteProject) => {
    const copy = { ...structuredClone(remoteProject), id: uid(),
      title: conflictTitle(remoteProject, now()) };
    await store.save(copy);
    projects.push(copy);
    state.dirty[copy.id] = true;
    result.conflicts.push(copy.title);
    result.changed = true;
    return copy;
  };

  // 1. Antrean hapus. Berubah di remote sejak dihapus di sini? Jangan
  //    dihapus — kembalikan, biar user yang memutuskan.
  for (const [id, sha] of Object.entries({ ...state.deletes })) {
    const r = remote.get(id);
    if (!r) { delete state.deletes[id]; continue; }
    if (r.sha !== sha) {
      const p = await download(id);
      delete state.deletes[id];
      if (p) {
        await store.save(p); projects.push(p);
        state.known[id] = { sha: r.sha, updatedAt: p.updatedAt };
        result.changed = true;
        result.conflicts.push(`${p.title || "Tanpa judul"} (dihapus di sini, tapi berubah di GitHub — dikembalikan)`);
      }
      continue;
    }
    await client.remove(id, sha);
    delete state.deletes[id];
    remote.delete(id);
    result.deleted++;
  }

  // 2. Tarik yang baru atau berubah.
  for (const [id, r] of remote) {
    const local = byId().get(id);
    if (local && state.known[id]?.sha === r.sha) continue;
    const incoming = await download(id);
    if (!incoming) continue;
    incoming.id = id;
    if (!local) {
      await store.save(incoming); projects.push(incoming);
      state.known[id] = { sha: r.sha, updatedAt: incoming.updatedAt };
      result.pulled++; result.changed = true;
    } else if (sameProject(local, incoming)) {
      state.known[id] = { sha: r.sha, updatedAt: local.updatedAt };
      delete state.dirty[id];
    } else if (state.dirty[id] || !state.known[id]) {
      // Dua sisi berubah (atau belum pernah sepakat): simpan keduanya.
      await keepRemoteCopy(incoming);
      state.known[id] = { sha: r.sha, updatedAt: state.known[id]?.updatedAt || null };
      state.dirty[id] = true;
    } else {
      await store.save(incoming);
      projects = projects.map((p) => (p.id === id ? incoming : p));
      state.known[id] = { sha: r.sha, updatedAt: incoming.updatedAt };
      result.pulled++; result.changed = true;
    }
  }

  // 3. Hilang di remote: yang bersih dan pernah tersinkron ikut hilang;
  //    yang kotor atau belum pernah tersinkron tidak disentuh.
  for (const p of [...projects]) {
    if (remote.has(p.id)) continue;
    if (state.known[p.id] && !state.dirty[p.id]) {
      await store.remove(p.id);
      projects = projects.filter((x) => x.id !== p.id);
      delete state.known[p.id];
      result.deleted++; result.changed = true;
    } else {
      delete state.known[p.id];
      state.dirty[p.id] = true;
    }
  }

  // 4. Kirim antrean. Sha ditolak sekali: ambil ulang, selamatkan remote
  //    bila beda, lalu coba satu kali lagi — tidak membabi buta.
  for (const id of Object.keys({ ...state.dirty })) {
    const p = byId().get(id);
    if (!p) { delete state.dirty[id]; continue; }
    try {
      const sha = await client.put(id, p, state.known[id]?.sha);
      state.known[id] = { sha, updatedAt: p.updatedAt };
      delete state.dirty[id];
      result.pushed++;
    } catch (e) {
      if (e.kind !== "sha") throw e;
      const fresh = await client.fileSha(id);
      if (fresh && fresh !== state.known[id]?.sha) {
        const incoming = await download(id);
        if (incoming && !sameProject(p, { ...incoming, id })) await keepRemoteCopy({ ...incoming, id });
      }
      const sha = await client.put(id, p, fresh || undefined);
      state.known[id] = { sha, updatedAt: p.updatedAt };
      delete state.dirty[id];
      result.pushed++;
    }
  }

  // Salinan konflik yang lahir di langkah 4 ikut terkirim putaran ini.
  for (const id of Object.keys({ ...state.dirty })) {
    const p = byId().get(id);
    if (!p) { delete state.dirty[id]; continue; }
    const sha = await client.put(id, p, state.known[id]?.sha);
    state.known[id] = { sha, updatedAt: p.updatedAt };
    delete state.dirty[id];
    result.pushed++;
  }

  state.lastSyncAt = now();
  state.error = null;
  if (result.conflicts.length)
    state.notice = `Tidak ada yang ditimpa. Perlu kamu tahu: ${result.conflicts.join("; ")}.`;
  else if (!String(state.notice).startsWith("Tidak ada yang ditimpa"))
    state.notice = "";
  return result;
}

// Satu pintu untuk aplikasi: galat dicatat sesuai jenisnya, antrean
// tidak pernah dibuang gara-gara gagal.
export async function runSync(args) {
  try {
    return await syncNow(args);
  } catch (e) {
    if (e instanceof SyncError && e.needsUser)
      args.state.error = { kind: e.kind, message: e.message };
    else if (e instanceof SyncError)
      args.state.notice = e.message;
    else
      args.state.notice = "Sinkronnya belum berhasil. Perubahanmu aman di antrean.";
    return null;
  }
}
