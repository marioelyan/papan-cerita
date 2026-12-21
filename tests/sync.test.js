// Uji sinkronisasi dengan GitHub tiruan di memori. Tidak ada jaringan,
// tidak ada token sungguhan, repo user tidak pernah disentuh.
import test from "node:test";
import assert from "node:assert/strict";
import { createProject, exportJSON } from "../js/model.js";
import {
  freshSyncState, githubClient, markDirty, parseRepo, queueDelete,
  runSync, syncDot,
} from "../js/sync.js";
import { bottomNav, settingsView } from "../js/views.js";

const TOKEN = "github_pat_tiruan-untuk-uji";

function mockGitHub({ token = TOKEN, repo = true, fail = null } = {}) {
  const files = new Map();
  let n = 0;
  const calls = [];
  const res = (status, body, headers = {}) => ({
    ok: status >= 200 && status < 300, status,
    headers: { get: (k) => headers[k.toLowerCase()] ?? null },
    json: async () => (typeof body === "string" ? JSON.parse(body) : body),
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  });
  const fetchFn = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || "GET" });
    if (fail === "offline") throw new TypeError("fetch failed");
    if (fail === "rate") return res(403, { message: "API rate limit exceeded" },
      { "x-ratelimit-remaining": "0" });
    if (opts.headers.Authorization !== `Bearer ${token}`)
      return res(401, { message: "Bad credentials" });
    if (!repo) return res(404, { message: "Not Found" });
    const path = new URL(url).pathname.replace("/repos/marioelyan/papan-cerita-data", "");
    if (path === "") return res(200, { private: true, permissions: { push: true } });
    if (path === "/contents/stories") {
      if (!files.size) return res(404, { message: "Not Found" }); // repo kosong
      return res(200, [...files].map(([name, f]) => ({ name, type: "file", sha: f.sha })));
    }
    const m = /^\/contents\/stories\/(.+)$/.exec(path);
    assert.ok(m, path);
    const name = decodeURIComponent(m[1]);
    const f = files.get(name);
    if (!opts.method || opts.method === "GET") {
      if (!f) return res(404, { message: "Not Found" });
      return opts.headers.Accept.includes("raw") ? res(200, f.text) : res(200, { sha: f.sha });
    }
    const body = JSON.parse(opts.body);
    if (opts.method === "PUT") {
      if (f && body.sha !== f.sha) return res(409, { message: "Conflict" });
      const sha = `sha-${++n}`;
      files.set(name, { sha, text: Buffer.from(body.content, "base64").toString("utf8") });
      return res(f ? 200 : 201, { content: { sha } });
    }
    if (opts.method === "DELETE") {
      if (!f) return res(404, { message: "Not Found" });
      if (body.sha !== f.sha) return res(409, { message: "Conflict" });
      files.delete(name);
      return res(200, { commit: {} });
    }
    return res(405, {});
  };
  return { files, calls, fetchFn,
    client: (t = TOKEN) => githubClient({ repo: "marioelyan/papan-cerita-data", token: t, fetchFn }),
    // Perangkat lain mengubah berkas langsung di repo.
    writeRemote(project) {
      files.set(`${project.id}.json`, { sha: `sha-${++n}`, text: exportJSON([project]) });
    } };
}

function device(projects = []) {
  const map = new Map(projects.map((p) => [p.id, structuredClone(p)]));
  return {
    map,
    store: {
      list: async () => [...map.values()].map((p) => structuredClone(p)),
      save: async (p) => map.set(p.id, structuredClone(p)),
      remove: async (id) => map.delete(id),
    },
  };
}

const connected = () => ({ ...freshSyncState(), connected: true });
const story = (title, id) => createProject(title, { id, now: "2026-12-21T09:00:00.000Z" });

test("sambung: token benar lolos, token salah dan repo hilang jujur", async () => {
  const gh = mockGitHub();
  await gh.client().verify();
  await assert.rejects(() => gh.client("salah").verify(),
    (e) => e.kind === "auth" && e.needsUser && /kedaluwarsa/.test(e.message));
  await assert.rejects(() => mockGitHub({ repo: false }).client().verify(),
    (e) => e.kind === "repo" && e.needsUser);
  assert.equal(parseRepo("https://github.com/marioelyan/papan-cerita-data.git"),
    "marioelyan/papan-cerita-data");
  assert.equal(parseRepo("bukan repo"), null);
});

test("repo kosong total: cerita pertama menginisialisasinya", async () => {
  const gh = mockGitHub();
  const p = story("Warung", "a1");
  p.logline = "Pulang — dengan tanda baca dan émoji ✎.";
  const d = device([p]);
  const state = connected();
  const r = await runSync({ state, store: d.store, client: gh.client() });
  assert.equal(r.pushed, 1);
  assert.ok(gh.files.has("a1.json"));
  assert.match(gh.files.get("a1.json").text, /émoji ✎/); // UTF-8 utuh
  assert.equal(syncDot(state), ""); // diam waktu aman
  assert.ok(state.lastSyncAt);
});

test("update memakai sha, tarik yang lebih baru dari perangkat lain", async () => {
  const gh = mockGitHub();
  const d = device([story("Warung", "a1")]);
  const state = connected();
  await runSync({ state, store: d.store, client: gh.client() });
  const sha1 = state.known.a1.sha;

  const local = d.map.get("a1");
  local.title = "Warung Terakhir"; local.updatedAt = "2026-12-21T10:00:00.000Z";
  markDirty(state, "a1");
  assert.equal(syncDot(state), "pending");
  await runSync({ state, store: d.store, client: gh.client() });
  assert.notEqual(state.known.a1.sha, sha1);
  assert.match(gh.files.get("a1.json").text, /Warung Terakhir/);

  const remote = { ...structuredClone(local), title: "Dari HP lain",
    updatedAt: "2026-12-21T11:00:00.000Z" };
  gh.writeRemote(remote);
  gh.writeRemote(story("Cerita baru di repo", "b2"));
  const r = await runSync({ state, store: d.store, client: gh.client() });
  assert.equal(r.pulled, 2);
  assert.equal(d.map.get("a1").title, "Dari HP lain");
  assert.ok(d.map.has("b2"));
});

test("offline dan rate limit: antrean bertahan, amber bukan merah", async () => {
  const d = device([story("Warung", "a1")]);
  const state = connected();
  markDirty(state, "a1");
  for (const fail of ["offline", "rate"]) {
    const r = await runSync({ state, store: d.store,
      client: mockGitHub({ fail }).client() });
    assert.equal(r, null);
    assert.equal(state.error, null);
    assert.ok(state.dirty.a1, "antrean tidak dibuang");
    assert.equal(syncDot(state), "pending");
  }
  // Token ditolak barulah merah.
  await runSync({ state, store: d.store, client: mockGitHub().client("salah") });
  assert.equal(syncDot(state), "failed");
  assert.ok(state.dirty.a1);
});

test("konflik dua sisi: keduanya disimpan, tidak ada yang ditimpa diam-diam", async () => {
  const gh = mockGitHub();
  const d = device([story("Warung", "a1")]);
  const state = connected();
  await runSync({ state, store: d.store, client: gh.client() });

  gh.writeRemote({ ...structuredClone(d.map.get("a1")), logline: "Versi GitHub",
    updatedAt: "2026-12-21T11:00:00.000Z" });
  const local = d.map.get("a1");
  local.logline = "Versi perangkat ini";
  local.updatedAt = "2026-12-21T11:05:00.000Z";
  markDirty(state, "a1");

  const r = await runSync({ state, store: d.store, client: gh.client(),
    now: () => "2026-12-21T11:10:00.000Z" });
  assert.equal(r.conflicts.length, 1);
  assert.equal(d.map.get("a1").logline, "Versi perangkat ini");
  const copy = [...d.map.values()].find((p) => p.id !== "a1");
  assert.match(copy.title, /^Warung \(konflik /);
  assert.equal(copy.logline, "Versi GitHub");
  assert.match(state.notice, /Tidak ada yang ditimpa/);
  assert.equal(gh.files.size, 2, "salinan konflik ikut tersinkron");
  assert.match(gh.files.get("a1.json").text, /Versi perangkat ini/);
});

test("hapus: antrean offline, terhapus di repo, yang belum tersinkron aman", async () => {
  const gh = mockGitHub();
  const d = device([story("Warung", "a1"), story("Surat", "b2")]);
  const state = connected();
  await runSync({ state, store: d.store, client: gh.client() });
  assert.equal(gh.files.size, 2);

  // Dihapus saat offline: antrean awet, berkas masih ada.
  queueDelete(state, "a1"); d.map.delete("a1");
  await runSync({ state, store: d.store, client: mockGitHub({ fail: "offline" }).client() });
  assert.ok(state.deletes.a1);
  await runSync({ state, store: d.store, client: gh.client() });
  assert.ok(!gh.files.has("a1.json"));
  assert.equal(syncDot(state), "");

  // Hilang di remote dan bersih di lokal: ikut hilang.
  // Yang belum pernah tersinkron tidak disentuh, malah terkirim.
  gh.files.delete("b2.json");
  d.map.set("c3", story("Belum pernah", "c3"));
  await runSync({ state, store: d.store, client: gh.client() });
  assert.ok(!d.map.has("b2"));
  assert.ok(d.map.has("c3") && gh.files.has("c3.json"));
});

test("dihapus di sini tapi berubah di GitHub: dikembalikan, bukan dihapus", async () => {
  const gh = mockGitHub();
  const d = device([story("Warung", "a1")]);
  const state = connected();
  await runSync({ state, store: d.store, client: gh.client() });
  queueDelete(state, "a1"); d.map.delete("a1");
  gh.writeRemote({ ...story("Warung", "a1"), logline: "Masih ditulis di tempat lain" });
  const r = await runSync({ state, store: d.store, client: gh.client() });
  assert.ok(d.map.has("a1") && gh.files.has("a1.json"));
  assert.match(r.conflicts[0], /dikembalikan/);
});

test("token tidak pernah diekspor atau ditampilkan", () => {
  const p = story("Warung", "a1");
  assert.ok(!exportJSON([p]).includes(TOKEN));
  const state = { ...connected(), lastSyncAt: "2026-12-21T09:00:00.000Z" };
  const html = settingsView(state, { hasToken: true });
  assert.ok(!html.includes(TOKEN));
  assert.match(html, /Terisi/);
  assert.match(html, /Sinkronkan sekarang/);
  assert.match(html, /type="password"/);
});

test("navigasi: lima di dalam cerita, Daftar+Pengaturan di atas, titik senyap", () => {
  const inside = bottomNav("papan", { dot: "pending" });
  assert.equal((inside.match(/<button/g) || []).length, 5);
  assert.match(inside, /sync-dot pending/);
  const top = bottomNav("daftar", { inProject: false });
  assert.equal((top.match(/<button/g) || []).length, 2);
  assert.match(top, /data-sync-dot hidden/);
  assert.equal(syncDot(freshSyncState()), "");
  assert.equal(syncDot(connected(), true), "syncing");
});
