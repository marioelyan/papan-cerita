// app.js — pengendali: keadaan layar, kejadian, dan penyimpanan otomatis.
// Logikanya di model.js, tampilannya di views.js, datanya di db.js.

import * as db from "./db.js";
import {
  addCharacter, addComment, addScene, beatById, characterById, commentAnchor,
  createProject, exportJSON, importJSON, markBeat, moveScene, normalizeProject,
  projectToMarkdown, refreshCommentAnchors, removeCharacter, removeComment,
  removeScene, reorderScene, sceneById, sceneWordCount, setCommentResolved,
  slugify, touch,
} from "./model.js";
import {
  beatView, boardView, bottomNav, cadanganSheet, characterView, charactersView,
  checkView, commentsListHTML, desktopBoardView, desktopHead, desktopHomeView,
  desktopSidebar, desktopStageView, desktopTabs, esc, identityView, looseView,
  num, projectsView, sceneBodyHighlightHTML, sceneView, settingsView,
} from "./views.js";
import {
  freshSyncState, githubClient, markDirty, normalizeSyncState, parseRepo,
  queueDelete, runSync, syncDot, SyncError,
} from "./sync.js";
import { exampleProject } from "./example.js";

const root = document.getElementById("app");

let projects = [];
let project = null;
// Tumpukan layar sederhana. Tab mengosongkannya, tombol kembali menguranginya.
let stack = [{ kind: "projects" }];
const screen = () => stack[stack.length - 1];

let saveTimer = null;

// Sinkronisasi: keadaan dan token di meta perangkat ini saja. Token
// tidak pernah diekspor, ditampilkan lagi, atau dilog.
let syncState = freshSyncState();
let syncToken = "";
let syncing = false;
let syncTimer = null;
const persistSync = () => db.setMeta("sync", syncState).catch(() => {});

function paintDot() {
  const dot = syncDot(syncState, syncing);
  root.querySelectorAll("[data-sync-dot]").forEach((el) => {
    el.className = `sync-dot ${dot}`;
    el.hidden = !dot;
  });
}

function scheduleSync(delay = 4000) {
  if (!syncState.connected) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => doSync(), delay);
}

function changed(id) {
  markDirty(syncState, id);
  persistSync();
  paintDot();
  scheduleSync();
}

async function doSync() {
  if (!syncState.connected || !syncToken || syncing) return;
  syncing = true;
  paintDot();
  await saveNow().catch(() => {});
  const result = await runSync({
    state: syncState,
    store: { list: async () => (await db.listProjects()).map(normalizeProject),
             save: (p) => db.saveProject(p), remove: (id) => db.deleteProject(id) },
    client: githubClient({ repo: syncState.repo, token: syncToken }),
  });
  syncing = false;
  await persistSync();
  await refresh();
  if (project) {
    if (syncState.dirty[project.id]) await db.saveProject(project).catch(() => {});
    else project = projects.find((p) => p.id === project.id) || null;
    if (!project) stack = [{ kind: "projects" }];
  }
  const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName || "");
  if (screen().kind === "settings" || (result?.changed && !typing)) renderInPlace();
  else paintDot();
  if (result?.conflicts?.length) toast("Ada dua versi. Keduanya disimpan, lihat Pengaturan.");
}

let pendingSave = false;
function save() {
  if (!project) return;
  touch(project);
  changed(project.id);
  pendingSave = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    pendingSave = false;
    db.saveProject(project).catch(() => toast("Gagal menyimpan. Ekspor cadangan dulu ya."));
  }, 250);
}
// Mengosongkan yang tertunda saja. Berpindah layar atau menyinkron
// bukan perubahan, jadi tidak boleh mengotori antrean; yang memang
// mengubah data di luar save() memanggil saveNow(true).
async function saveNow(force = false) {
  if (!project || (!pendingSave && !force)) return;
  clearTimeout(saveTimer);
  pendingSave = false;
  if (force) { touch(project); changed(project.id); }
  await db.saveProject(project);
  await persistSync();
}

function toast(text) {
  document.querySelector(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), 2600);
}

function go(next, { replace = false } = {}) {
  if (replace) stack = [stack[0], next];
  else stack.push(next);
  render();
  window.scrollTo(0, 0);
}

const desktopQuery = matchMedia("(min-width: 1024px)");
let keepScroll = false;

function render() {
  if (desktopQuery.matches) return renderDesktop();
  const s = screen();
  if (s.kind === "settings") {
    root.innerHTML = settingsView(syncState, { hasToken: Boolean(syncToken), syncing }) +
      bottomNav("pengaturan", { inProject: Boolean(project), dot: syncDot(syncState, syncing) });
    return;
  }
  if (s.kind === "projects" || !project) {
    root.innerHTML = projectsView(projects) +
      bottomNav("daftar", { inProject: false, dot: syncDot(syncState, syncing) });
    return;
  }
  const tab = s.tab || "papan";
  let title = project.title || "Tanpa judul";
  let sub = "";
  let body = "";
  let ownHead = false; // detail beat dan form adegan punya kepala sendiri

  if (s.kind === "tab") {
    ownHead = tab === "cerita"; // judul ceritanya sendiri yang jadi kepala
    body = { cerita: identityView, papan: boardView, tokoh: charactersView,
             periksa: checkView }[tab](project);
  } else if (s.kind === "beat") {
    ownHead = true;
    body = beatView(project, beatById(s.beatId));
  } else if (s.kind === "loose") {
    ownHead = true; // kepala ringkas + tag amber jumlahnya
    body = looseView(project);
  } else if (s.kind === "scene") {
    const sc = sceneById(project, s.sceneId);
    if (!sc) { stack.pop(); return render(); }
    ownHead = true;
    body = sceneView(project, sc);
  } else if (s.kind === "character") {
    const c = characterById(project, s.characterId);
    if (!c) { stack.pop(); return render(); }
    ownHead = true; // namanya sendiri yang jadi kepala, pola Cerita
    body = characterView(project, c);
  }

  root.innerHTML = `
    ${ownHead ? "" : `<header class="top">
      <button class="icon-btn" data-action="back" aria-label="Kembali">‹</button>
      <h1>${esc(title)}${sub ? `<span class="sub">${esc(sub)}</span>` : ""}</h1>
    </header>`}
    ${body}
    ${bottomNav(tab, { dot: syncDot(syncState, syncing) })}`;
  growAll();
}


// Desktop: rel daftar cerita, bidang adegan besar di kiri, daftar
// papan kolom kecil di kanan. Keadaan layar yang sama dengan telepon,
// hanya susunannya yang memanfaatkan lebar.
function renderDesktop() {
  const s = screen();
  const dot = syncDot(syncState, syncing);
  const scrolls = keepScroll
    ? [...root.querySelectorAll(".desktop-side, .desktop-main, .desktop-board")]
        .map((el) => el.scrollTop)
    : null;
  keepScroll = false;

  let main = "";
  let board = "";
  let mainClass = "";

  // Kepala + tab tinggal di bidang kiri; kolom papan di kanan penuh
  // setinggi layar dan bergulir sendiri.
  const stage = (tab, inner) => {
    mainClass = `tab-${tab}`;
    return `<div class="stage-inner">${desktopHead(project)}${desktopTabs(tab)}${inner}</div>`;
  };
  const boardRail = (selected = {}) =>
    `<aside class="desktop-board" aria-label="Papan">${desktopBoardView(project, selected)}</aside>`;

  if (s.kind === "settings") {
    mainClass = "tab-pengaturan";
    main = `<div class="reading">${settingsView(syncState,
      { hasToken: Boolean(syncToken), syncing })}</div>`;
  } else if (s.kind === "projects" || !project) {
    main = projects.length ? desktopHomeView() : projectsView([]);
  } else if (s.kind === "tab") {
    const tab = s.tab || "papan";
    if (tab === "papan") {
      main = stage(tab, desktopStageView(project));
      // Bidang kiri sudah punya baris Adegan lepas baru; tombol +
      // kolom papan disembunyikan supaya tidak dobel.
      board = boardRail({ showAdd: false });
    } else if (tab === "cerita") {
      mainClass = "tab-cerita";
      main = `<div class="stage-inner">${desktopTabs(tab)}<div class="reading">${identityView(project)}</div></div>`;
    } else if (tab === "tokoh") {
      main = stage(tab, charactersView(project));
    } else {
      main = stage(tab, `<div class="reading">${checkView(project)}</div>`);
    }
  } else if (s.kind === "character") {
    const c = characterById(project, s.characterId);
    if (!c) { stack.pop(); return renderDesktop(); }
    // Detail tokoh memakai bidang besar yang sama.
    main = stage("tokoh", `<div class="reading">${characterView(project, c)}</div>`);
  } else {
    // Ketukan, daftar lepas, dan editor adegan tinggal di bidang
    // besar di kiri; papan di kanan menandai yang terpilih.
    const selected = {
      beatId: s.kind === "beat" ? s.beatId : null,
      sceneId: s.kind === "scene" ? s.sceneId : "",
    };
    let inner = "";
    if (s.kind === "beat") inner = beatView(project, beatById(s.beatId));
    else if (s.kind === "loose") inner = looseView(project);
    else if (s.kind === "scene") {
      const sc = sceneById(project, s.sceneId);
      if (!sc) { stack.pop(); return renderDesktop(); }
      inner = sceneView(project, sc);
      if (sc.beatId !== null) selected.beatId = sc.beatId;
    }
    main = stage("papan", inner);
    board = boardRail(selected);
  }

  root.innerHTML = `
    <div class="desktop${board ? " has-board" : ""}">
      ${desktopSidebar(projects, project?.id || "",
        { dot, settings: s.kind === "settings" })}
      <section class="desktop-main ${mainClass}">${main}</section>
      ${board}
      ${cadanganSheet()}
    </div>`;
  growAll();
  if (scrolls) {
    root.querySelectorAll(".desktop-side, .desktop-main, .desktop-board")
      .forEach((el, i) => { el.scrollTop = scrolls[i] || 0; });
  } else {
    // Baris terpilih di kolom papan jangan sampai di luar pandangan.
    const boardEl = root.querySelector(".desktop-board");
    const sel = boardEl?.querySelector(".is-selected");
    if (boardEl && sel) {
      const b = boardEl.getBoundingClientRect();
      const r = sel.getBoundingClientRect();
      if (r.bottom > b.bottom - 12) boardEl.scrollTop += r.bottom - b.bottom + 16;
      else if (r.top < b.top + 76) boardEl.scrollTop -= b.top + 76 - r.top;
    }
  }
}

// Bidang tulis memanjang mengikuti isi, tanpa lubang kosong.
function grow(el) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = el.scrollHeight + "px";
}
function growAll() {
  root.querySelectorAll("textarea.auto").forEach((el) => {
    if (el.offsetParent !== null) grow(el); // yang terlipat menunggu dibuka
  });
}
root.addEventListener("toggle", growAll, true);

// Lembar bawah layar Cerita. Menutupnya menggambar ulang baris ringkasnya,
 // tanpa membuang posisi gulir.
function showSheet(name) {
  const el = root.querySelector(`[data-sheet="${name}"]`);
  if (!el) return;
  el.removeAttribute("hidden");
  el.querySelectorAll("textarea.auto").forEach(grow);
  if (["janji", "perkiraan", "keinginan", "kebutuhan", "luka", "repo", "token"].includes(name))
    el.querySelector("textarea, input")?.focus();
}
function renderInPlace(sheetName = "") {
  const y = window.scrollY;
  keepScroll = true;
  render();
  window.scrollTo(0, y);
  if (sheetName) showSheet(sheetName);
}

const focusTitle = () => requestAnimationFrame(() =>
  root.querySelector("input.title, textarea.title")?.focus());

// Komentar hanya untuk isi adegan. Pilihan teks disimpan sampai lembar
// komentar disimpan/dibatalkan; tombolnya mengikuti posisi pilihan.
let pendingComment = null;
let commentFrame = 0;
let sceneBodyWasFocused = false;

const currentScene = () => screen().kind === "scene"
  ? sceneById(project, screen().sceneId) : null;

function hideCommentAdd() {
  const pill = root.querySelector(".comment-add");
  if (pill) pill.hidden = true;
}

function measureSelection(textarea, start, end) {
  const wrap = textarea.closest(".scene-body-wrap");
  if (!wrap) return null;
  const style = getComputedStyle(textarea);
  const mirror = document.createElement("div");
  mirror.setAttribute("aria-hidden", "true");
  Object.assign(mirror.style, {
    position: "absolute", left: "0", top: "0", visibility: "hidden",
    pointerEvents: "none", boxSizing: "border-box",
    width: `${textarea.offsetWidth}px`,
    fontFamily: style.fontFamily, fontSize: style.fontSize,
    fontWeight: style.fontWeight, fontStyle: style.fontStyle,
    lineHeight: style.lineHeight, letterSpacing: style.letterSpacing,
    padding: style.padding, whiteSpace: "pre-wrap",
    overflowWrap: style.overflowWrap, wordBreak: style.wordBreak,
    tabSize: style.tabSize,
  });
  const mark = document.createElement("span");
  mark.textContent = textarea.value.slice(start, end) || " ";
  mirror.append(document.createTextNode(textarea.value.slice(0, start)), mark,
    document.createTextNode(textarea.value.slice(end)));
  wrap.append(mirror);
  const box = {
    left: mark.offsetLeft + mark.offsetWidth / 2,
    top: mark.offsetTop,
    height: mark.offsetHeight || parseFloat(style.lineHeight) || 28,
    width: wrap.clientWidth,
    wrapHeight: wrap.clientHeight,
  };
  mirror.remove();
  return box;
}

function updateCommentSelection() {
  cancelAnimationFrame(commentFrame);
  commentFrame = requestAnimationFrame(() => {
    const scene = currentScene();
    const textarea = root.querySelector("[data-scene-body]");
    const pill = root.querySelector(".comment-add");
    if (!scene || !textarea || !pill || document.activeElement !== textarea) {
      hideCommentAdd();
      return;
    }
    let start = textarea.selectionStart ?? 0;
    let end = textarea.selectionEnd ?? 0;
    if (start > end) [start, end] = [end, start];
    while (start < end && /\s/.test(textarea.value[start])) start++;
    while (end > start && /\s/.test(textarea.value[end - 1])) end--;
    const quote = textarea.value.slice(start, end);
    if (!quote.trim()) {
      pendingComment = null;
      hideCommentAdd();
      return;
    }
    pendingComment = { sceneId: scene.id, start, end, quote };
    const box = measureSelection(textarea, start, end);
    if (!box) return hideCommentAdd();
    pill.hidden = false;
    pill.style.left = `${Math.min(Math.max(box.left, 58), Math.max(58, box.width - 58))}px`;
    const below = box.top + box.height + 7;
    pill.style.top = `${below + 46 <= box.wrapHeight ? below : Math.max(0, box.top - 49)}px`;
  });
}

document.addEventListener("selectionchange", updateCommentSelection);
root.addEventListener("mousedown", (event) => {
  if (event.target.closest(".comment-add")) event.preventDefault();
});
root.addEventListener("pointerdown", (event) => {
  const textarea = event.target.closest?.("[data-scene-body]");
  sceneBodyWasFocused = Boolean(textarea && document.activeElement === textarea);
}, true);

async function refresh() {
  projects = (await db.listProjects()).map(normalizeProject);
}

async function openProject(id, tab = "papan") {
  await saveNow().catch(() => {});
  project = projects.find((p) => p.id === id) || null;
  if (!project) return;
  stack = [{ kind: "projects" }, { kind: "tab", tab }];
  render();
  window.scrollTo(0, 0);
}

function download(name, text, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const stamp = () => new Date().toISOString().slice(0, 10);

async function importFile(file) {
  try {
    const incoming = importJSON(await file.text());
    const known = new Set(projects.map((p) => p.id));
    const clash = incoming.filter((p) => known.has(p.id)).length;
    const ok = confirm(
      `Impor ${incoming.length} cerita?` +
      (clash ? `\n\n${clash} di antaranya sudah ada di sini dan akan ditimpa versi berkas.` : ""));
    if (!ok) return;
    await db.saveMany(incoming);
    incoming.forEach((p) => markDirty(syncState, p.id));
    await persistSync(); scheduleSync(500);
    await refresh();
    stack = [{ kind: "projects" }];
    project = null;
    render();
    toast(`${incoming.length} cerita diimpor.`);
  } catch (e) {
    alert(e.message || "Berkasnya tidak bisa diimpor.");
  }
}

// --- Kejadian ---------------------------------------------------------------

root.addEventListener("click", async (event) => {
  const bubble = root.querySelector(".info-bubble:not([hidden])");
  if (bubble && !event.target.closest(".info-btn, .info-bubble")) {
    bubble.hidden = true;
    root.querySelector(".info-btn")?.setAttribute("aria-expanded", "false");
  }
  if (event.target.matches?.("[data-scene-body]") && !sceneBodyWasFocused) {
    const textarea = event.target;
    const scene = currentScene();
    setTimeout(() => {
      if (!scene || textarea.selectionStart !== textarea.selectionEnd) return;
      const at = textarea.selectionStart ?? -1;
      const hit = (scene.comments || [])
        .filter((c) => !c.resolved)
        .map((comment) => ({ comment, ...commentAnchor(scene, comment) }))
        .filter((a) => a.attached && at >= a.start && at < a.end)
        .sort((a, b) => (a.end - a.start) - (b.end - b.start))[0];
      if (hit) showSheet(`comment-${hit.comment.id}`);
    }, 0);
  }
  const el = event.target.closest("[data-action]");
  if (!el || el.disabled) return;
  const { action, id, beat, value } = el.dataset;
  if (action === "close-sheet") pendingComment = null;
  const tab = screen().tab || "papan";

  switch (action) {
    case "open-project": return openProject(id);
    case "new-project": {
      project = createProject("");
      projects.unshift(project);
      await db.saveProject(project);
      changed(project.id);
      stack = [{ kind: "projects" }, { kind: "tab", tab: "cerita" }];
      render(); focusTitle();
      return;
    }
    case "load-example": {
      const p = exampleProject();
      projects.unshift(p);
      await db.saveProject(p);
      changed(p.id);
      return openProject(p.id, "papan");
    }
    case "export-all":
      if (!projects.length) return toast("Belum ada cerita untuk diekspor.");
      download(`papan-cerita-${stamp()}.json`, exportJSON(projects));
      return renderInPlace();
    case "import": {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "application/json,.json";
      input.onchange = () => input.files[0] && importFile(input.files[0]);
      renderInPlace(); // lembar Cadangan tutup dulu, bila ada
      return input.click();
    }
    case "settings":
      if (screen().kind === "settings") return;
      await saveNow().catch(() => {});
      return go({ kind: "settings", tab });
    case "sync-save-repo": {
      const repo = parseRepo(root.querySelector("[data-sync-repo]")?.value);
      if (!repo) return toast("Nama reponya pemilik/nama-repo ya.");
      if (repo !== syncState.repo) {
        syncState = { ...freshSyncState(repo) };
        projects.forEach((p) => markDirty(syncState, p.id));
      }
      await persistSync();
      return renderInPlace();
    }
    case "sync-save-token": {
      const value = root.querySelector("[data-sync-token]")?.value.trim();
      if (!value) return toast("Tokennya masih kosong.");
      syncToken = value;
      await db.setMeta("sync-token", syncToken);
      syncState.error = null;
      await persistSync();
      return renderInPlace();
    }
    case "sync-connect": {
      if (!syncToken) return showSheet("token");
      syncing = true; renderInPlace();
      try {
        await githubClient({ repo: syncState.repo, token: syncToken }).verify();
        syncState.connected = true;
        syncState.error = null;
      } catch (e) {
        syncing = false;
        if (e instanceof SyncError && e.needsUser)
          syncState.error = { kind: e.kind, message: e.message };
        else syncState.notice = e.message || "Belum bisa menyambung. Coba lagi nanti.";
        await persistSync();
        return renderInPlace();
      }
      syncing = false;
      await persistSync();
      await doSync();
      return renderInPlace();
    }
    case "sync-now": await doSync(); return renderInPlace();
    case "sync-disconnect": {
      if (!confirm("Putuskan sinkronisasi? Token dihapus dari perangkat ini, ceritamu tetap di sini dan di repo.")) return;
      syncToken = "";
      await db.setMeta("sync-token", null);
      syncState.connected = false;
      syncState.error = null;
      await persistSync();
      return renderInPlace();
    }
    case "tab":
      await saveNow().catch(() => {});
      if (id === "daftar") {
        await refresh(); project = null; stack = [{ kind: "projects" }];
        render(); return window.scrollTo(0, 0);
      }
      return go({ kind: "tab", tab: id }, { replace: true });
    case "back": {
      await saveNow().catch(() => {});
      stack.pop();
      if (screen().kind === "projects") { await refresh(); project = null; }
      render(); window.scrollTo(0, 0);
      return;
    }
    case "open-beat": return go({ kind: "beat", beatId: Number(id), tab: "papan" });
    case "open-loose": return go({ kind: "loose", tab: "papan" });
    case "open-scene": return go({ kind: "scene", sceneId: id, tab });
    case "open-character": return go({ kind: "character", characterId: id, tab: "tokoh" });
    case "add-scene": {
      const s = addScene(project, beat === "" || beat == null ? null : Number(beat));
      save();
      go({ kind: "scene", sceneId: s.id, tab: "papan" });
      return focusTitle();
    }
    case "beat-info": {
      const b = root.querySelector(".info-bubble");
      if (b) { b.hidden = !b.hidden; el.setAttribute("aria-expanded", String(!b.hidden)); }
      return;
    }
    case "open-picker": root.querySelector(".picker")?.removeAttribute("hidden"); return;
    case "close-picker": root.querySelector(".picker")?.setAttribute("hidden", ""); return;
    case "pick-home": {
      const to = beat === "" || beat == null ? null : Number(beat);
      if (moveScene(project, screen().sceneId, to)) {
        save();
        toast(to === null ? "Adegannya dilepas." : `Ditempel ke ${beatById(to).name}.`);
      }
      return render();
    }
    case "scene-up":
    case "scene-down": {
      reorderScene(project, id, action === "scene-up" ? -1 : 1);
      save(); render();
      root.querySelector("details.detail")?.setAttribute("open", "");
      growAll();
      return;
    }
    case "set-emotion": {
      const s = sceneById(project, screen().sceneId);
      if (s) {
        s.emotion = value; s.updatedAt = new Date().toISOString(); save();
        root.querySelectorAll(".emo-pill").forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.value === value)));
      }
      return;
    }
    case "toggle-character": {
      const s = sceneById(project, screen().sceneId);
      if (!s) return;
      s.characterIds = s.characterIds.includes(id)
        ? s.characterIds.filter((x) => x !== id) : [...s.characterIds, id];
      save();
      el.setAttribute("aria-pressed", String(s.characterIds.includes(id)));
      return;
    }
    case "add-character": {
      const c = addCharacter(project);
      save();
      go({ kind: "character", characterId: c.id, tab: "tokoh" });
      return focusTitle();
    }
    case "delete-scene": {
      const s = sceneById(project, screen().sceneId);
      if (!confirm(`Hapus adegan "${s?.title || "tanpa judul"}"? Ini tidak bisa dibatalkan.`)) return;
      removeScene(project, s.id); await saveNow(true);
      stack.pop(); return render();
    }
    case "delete-character": {
      const c = characterById(project, screen().characterId);
      if (!confirm(`Hapus tokoh "${c?.name || "tanpa nama"}"?`)) return;
      removeCharacter(project, c.id); await saveNow(true);
      stack.pop(); return render();
    }
    case "delete-project": {
      if (!confirm(`Hapus "${project.title || "cerita ini"}" beserta semua ketukan dan adegannya?\n\nIni tidak bisa dibatalkan. Ekspor dulu kalau ragu.`)) return;
      queueDelete(syncState, project.id);
      await db.deleteProject(project.id);
      await persistSync(); scheduleSync(500);
      project = null;
      await refresh();
      stack = [{ kind: "projects" }];
      return render();
    }
    case "open-comment-new": {
      const scene = currentScene();
      if (!scene || !pendingComment || pendingComment.sceneId !== scene.id)
        return toast("Pilih kalimatnya dulu ya.");
      hideCommentAdd();
      const quote = root.querySelector("[data-comment-quote]");
      const draft = root.querySelector("[data-comment-draft]");
      if (quote) quote.textContent = `“${pendingComment.quote}”`;
      if (draft) draft.value = "";
      showSheet("comment-new");
      requestAnimationFrame(() => { grow(draft); draft?.focus(); });
      return;
    }
    case "save-comment": {
      const scene = currentScene();
      const draft = root.querySelector("[data-comment-draft]");
      const text = draft?.value.trim() || "";
      if (!scene || !pendingComment || pendingComment.sceneId !== scene.id)
        return toast("Pilih kalimatnya dulu ya.");
      if (!text) { toast("Komentarnya masih kosong."); return draft?.focus(); }
      const comment = addComment(scene, { ...pendingComment, text });
      if (!comment) return toast("Komentarnya belum bisa disimpan.");
      pendingComment = null;
      scene.updatedAt = new Date().toISOString();
      save();
      renderInPlace();
      return toast("Komentar disimpan.");
    }
    case "open-comment": return showSheet(`comment-${id}`);
    case "toggle-comment": {
      const scene = currentScene();
      const comment = scene?.comments?.find((c) => c.id === id);
      if (!scene || !comment) return;
      setCommentResolved(scene, id, !comment.resolved);
      scene.updatedAt = new Date().toISOString();
      save();
      return renderInPlace();
    }
    case "delete-comment": {
      const scene = currentScene();
      if (!scene || !confirm("Hapus komentar ini?")) return;
      if (removeComment(scene, id)) {
        scene.updatedAt = new Date().toISOString();
        save();
      }
      return renderInPlace();
    }
    case "open-sheet": return showSheet(id);
    case "close-sheet": return renderInPlace();
    case "toggle-genre": {
      project.genres = project.genres.includes(value)
        ? project.genres.filter((x) => x !== value) : [...project.genres, value];
      save();
      el.setAttribute("aria-pressed", String(project.genres.includes(value)));
      return;
    }
    case "add-genre": {
      const input = root.querySelector("[data-custom-genre]");
      const name = input?.value.trim();
      if (!name) return input?.focus();
      if (!project.genres.includes(name)) project.genres = [...project.genres, name];
      save();
      return renderInPlace("genre");
    }
    case "set-form": {
      if (value === "Lainnya") return root.querySelector("[data-custom-form]")?.focus();
      project.form = project.form === value ? "" : value;
      save();
      return renderInPlace("bentuk");
    }
    case "set-role": {
      const c = characterById(project, screen().characterId);
      if (!c) return;
      if (value === "Lainnya") return root.querySelector("[data-custom-role]")?.focus();
      c.role = c.role.trim() === value ? "" : value;
      save();
      return renderInPlace("peran");
    }
    case "export-md":
      download(`${slugify(project.title)}.md`,
        projectToMarkdown(project), "text/markdown");
      return renderInPlace();
    case "export-project":
      download(`${slugify(project.title)}-${stamp()}.json`, exportJSON([project]));
      return renderInPlace();
  }
});

// Isian tersimpan sendiri sambil mengetik, tanpa tombol simpan.
function onField(event) {
  const el = event.target;
  if (!project || !el.dataset) return;
  if (el.dataset.commentDraft !== undefined) return grow(el);
  const s = screen();

  if (el.dataset.field) project[el.dataset.field] = el.value;
  else if (el.dataset.beatField && s.kind === "beat") {
    project.beats[s.beatId][el.dataset.beatField] = el.value;
    if (el.value.trim()) markBeat(project, s.beatId);
  } else if (el.dataset.sceneField && s.kind === "scene") {
    const sc = sceneById(project, s.sceneId);
    if (sc) {
      sc[el.dataset.sceneField] = el.value;
      sc.updatedAt = new Date().toISOString();
      if (sc.beatId !== null) markBeat(project, sc.beatId, sc.updatedAt);
      const wc = root.querySelector("[data-word-count]");
      if (wc) {
        const n = sceneWordCount(sc);
        wc.textContent = `${num(n)} kata`;
        wc.classList.toggle("zero", !n);
      }
      if (el.dataset.sceneField === "what") {
        // Sorotan dan status jangkar mengikuti teks tanpa menggambar
        // ulang editor, supaya karet dan pilihan tidak terganggu.
        refreshCommentAnchors(sc);
        const backdrop = root.querySelector("[data-scene-backdrop]");
        if (backdrop) backdrop.innerHTML = sceneBodyHighlightHTML(sc);
        const region = root.querySelector("[data-comments-region]");
        if (region) region.innerHTML = commentsListHTML(sc);
        pendingComment = null;
        hideCommentAdd();
      }
    }
  } else if (el.dataset.characterField && s.kind === "character") {
    const c = characterById(project, s.characterId);
    if (c) c[el.dataset.characterField] = el.value;
  } else return;
  if (el.tagName === "TEXTAREA" && el.classList.contains("auto")) grow(el);
  save();
}
root.addEventListener("input", onField);
root.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.matches?.("[data-custom-genre]")) {
    e.preventDefault();
    root.querySelector('[data-action="add-genre"]')?.click();
  }
});
root.addEventListener("change", (e) => { if (e.target.tagName === "SELECT") onField(e); });
addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const openSheet = root.querySelector(".picker:not([hidden])");
  hideCommentAdd();
  pendingComment = null;
  root.querySelector(".info-bubble")?.setAttribute("hidden", "");
  root.querySelector(".info-btn")?.setAttribute("aria-expanded", "false");
  root.querySelectorAll(".picker").forEach((el) => el.setAttribute("hidden", ""));
  // Di desktop Esc berikutnya keluar dari detail, kembali ke bidang adegan.
  if (!openSheet && desktopQuery.matches &&
      ["beat", "loose", "scene", "character"].includes(screen().kind)) {
    saveNow().catch(() => {});
    stack.pop();
    render();
  }
});
// Melewati batas desktop/telepon menggambar ulang susunannya saja;
// data dan layar yang sedang dibuka tidak berubah.
desktopQuery.addEventListener("change", () => render());

// Jangan sampai isian terakhir hilang saat aplikasi ditutup.
addEventListener("pagehide", () => { if (project) db.saveProject(project); });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && project) db.saveProject(project);
  if (document.visibilityState === "visible") scheduleSync(500);
});
addEventListener("online", () => scheduleSync(500));

(async () => {
  try {
    await refresh();
    syncState = normalizeSyncState(await db.getMeta("sync"));
    syncToken = (await db.getMeta("sync-token")) || "";
    // Perubahan yang lolos dari antrean (mis. aplikasi ditutup paksa)
    // ketahuan dari cap waktunya.
    for (const p of projects)
      if (syncState.known[p.id] && syncState.known[p.id].updatedAt !== p.updatedAt)
        markDirty(syncState, p.id);
  } catch {
    root.innerHTML = `<div class="page-head"><h1>Papan Cerita</h1></div>
      <p class="quiet">Penyimpanan lokalnya tidak bisa dibuka di browser ini.
      Coba buka di Safari atau Chrome biasa, bukan mode privat.</p>`;
    return;
  }
  render();
  doSync();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
})();
