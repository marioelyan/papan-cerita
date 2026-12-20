// db.js — penyimpanan lokal di IndexedDB.
//
// Satu proyek disimpan sebagai satu objek utuh di store `projects`
// (kunci: id proyek). Store `meta` untuk hal kecil seperti versi skema.
// Tidak ada server, tidak ada akun: data hidup di perangkat ini saja,
// jadi ekspor JSON di aplikasi adalah cadangannya.

const DB_NAME = "papan-cerita";
const DB_VERSION = 1;

let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = req.result;
      const from = event.oldVersion;
      if (from < 1) {
        const projects = db.createObjectStore("projects", { keyPath: "id" });
        projects.createIndex("updatedAt", "updatedAt");
        db.createObjectStore("meta", { keyPath: "key" });
      }
      // Migrasi berikutnya ditambahkan di sini sebagai `if (from < 2) { ... }`
      // dan DB_VERSION dinaikkan. Jangan pernah menghapus store lama.
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("Database sedang dipakai tab lain."));
  });
  return dbPromise;
}

function tx(store, mode, run) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = run(t.objectStore(store));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error("Penyimpanan dibatalkan."));
  }));
}

export async function listProjects() {
  const all = await tx("projects", "readonly", (s) => s.getAll());
  return (all || []).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export const getProject = (id) => tx("projects", "readonly", (s) => s.get(id));
export const saveProject = (project) => tx("projects", "readwrite", (s) => s.put(project));
export const deleteProject = (id) => tx("projects", "readwrite", (s) => s.delete(id));

export async function saveMany(projects) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction("projects", "readwrite");
    const s = t.objectStore("projects");
    projects.forEach((p) => s.put(p));
    t.oncomplete = () => resolve(projects.length);
    t.onerror = () => reject(t.error);
  });
}

export const getMeta = async (key) =>
  (await tx("meta", "readonly", (s) => s.get(key)))?.value;
export const setMeta = (key, value) =>
  tx("meta", "readwrite", (s) => s.put({ key, value }));
