// Add-ons (v0.58.0): installed packs are kept in this browser's IndexedDB (they can be large: recordings, pictures),
// apart from the localStorage settings: the pack's JSON and its state in "packs", its zip's files in "files".
import type { Pack } from './format';

export interface StoredPack {
  id: string;
  pack: Pack;
  enabled: boolean;
  installed: number;
  updated: number;
  /** Where it came from: a file, a link (its address, for updates and sharing), or the sample in the app. */
  source: 'file' | 'link' | 'sample';
  url?: string;
  /** The file's name and size, and the paths of its zip's files. */
  fileName: string;
  size: number;
  paths: string[];
}

const DB = 'atlas-addons';
let opened: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  opened ??= new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('packs', { keyPath: 'id' });
      r.result.createObjectStore('files');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => { opened = null; rej(r.error); };
  });
  return opened;
}
function req<T>(r: IDBRequest<T>): Promise<T> { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function done(t: IDBTransaction): Promise<void> { return new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); }
const fileKey = (id: string, path: string) => `${id}\u0000${path}`;

export async function allPacks(): Promise<StoredPack[]> {
  const d = await db();
  return req(d.transaction('packs').objectStore('packs').getAll() as IDBRequest<StoredPack[]>);
}

/** A pack's files (Blobs: read from disk only when used). */
export async function packFiles(s: StoredPack): Promise<Map<string, Blob>> {
  const d = await db();
  const st = d.transaction('files').objectStore('files');
  const out = new Map<string, Blob>();
  await Promise.all(s.paths.map(async (p) => { const b = await req(st.get(fileKey(s.id, p)) as IDBRequest<Blob | undefined>); if (b) out.set(p, b); }));
  return out;
}

/** Saves a pack and its files, in place of any earlier version (whose files are dropped). */
export async function putPack(s: StoredPack, files: Map<string, Blob>, old?: StoredPack | null) {
  const d = await db();
  const t = d.transaction(['packs', 'files'], 'readwrite');
  const fs = t.objectStore('files');
  for (const p of old?.paths ?? []) if (!files.has(p)) fs.delete(fileKey(s.id, p));
  for (const [p, b] of files) fs.put(b, fileKey(s.id, p));
  t.objectStore('packs').put(s);
  await done(t);
}

/** Changes a pack's state (on or off) without touching its files. */
export async function savePack(s: StoredPack) {
  const d = await db();
  const t = d.transaction('packs', 'readwrite');
  t.objectStore('packs').put(s);
  await done(t);
}

export async function deletePack(s: StoredPack) {
  const d = await db();
  const t = d.transaction(['packs', 'files'], 'readwrite');
  for (const p of s.paths) t.objectStore('files').delete(fileKey(s.id, p));
  t.objectStore('packs').delete(s.id);
  await done(t);
}
