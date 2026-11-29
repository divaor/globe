// Add-ons (v0.58.0): the packs installed on this device. A pack is read from a file (.json or .zip) or a link,
// checked (validate.ts), shown before it is installed, kept in IndexedDB (store.ts), and turned on or off. The
// features that show pack content (quizzes, tours, stories, Fill the map, Master, filters, Today, achievements)
// listen for changes and read the packs that are on.
import type { App } from '../app/app';
import type { Category, Era, Item, MediaRef, Pack, Place, Text, WorldId } from './format';
import { checkPack, yearOf, type Checked } from './validate';
import { readZip, writeZip } from './zip';
import { PackMedia } from './media';
import { allPacks, packFiles, putPack, savePack, deletePack, type StoredPack } from './store';
import { record as recordEvent, award, type Earned, type Event } from './progress';
import { ptx } from './text';

/** A pack that is on, ready for the features: its lookups and media. */
export interface Live {
  id: string;
  pack: Pack;
  stored: StoredPack;
  media: PackMedia;
  items: Map<string, Item>;
  places: Map<string, Place>;
  cats: Map<string, Category>;
  eras: Era[];
}

/** A pack read from a file or a link, checked, before it is installed. */
export interface Preview {
  pack: Pack | null;
  checked: Checked;
  files: Map<string, Blob>;
  size: number;
  fileName: string;
  url?: string;
  /** The installed version it would replace. */
  replaces: StoredPack | null;
  /** The file could not be read at all (not JSON, not a zip). */
  failed?: string;
}

const MAX_JSON = 40 * 1024 * 1024, MAX_ZIP = 400 * 1024 * 1024, MAX_FILE = 80 * 1024 * 1024;
const isZip = async (b: Blob) => { const h = new Uint8Array(await b.slice(0, 4).arrayBuffer()); return h[0] === 0x50 && h[1] === 0x4b && h[2] === 0x03 && h[3] === 0x04; };

/** "1.10.0" after "1.9.2". */
export function newer(a: string, b: string): boolean {
  const pa = a.split(/[.+-]/).map((x) => parseInt(x, 10) || 0), pb = b.split(/[.+-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0); }
  return false;
}

export class Addons {
  /** Every installed pack, on or off. */
  stored: StoredPack[] = [];
  /** The packs that are on. */
  live = new Map<string, Live>();
  private subs = new Set<() => void>();
  private ready: Promise<void> | null = null;
  /** Shows achievements earned (set by features.ts: a toast). */
  onEarned: (live: Live, got: Earned[]) => void = () => {};
  /** How each feature opens a pack's content from the pack's page (set by the features as they load). */
  open: Partial<Record<'quiz' | 'tour' | 'story' | 'fill' | 'deck' | 'filter' | 'daily', (live: Live, id: string) => void>> = {};
  /** Shows a step (from 0) of a pack's story under a tour's stop (set by the stories feature); `end` puts it away. */
  storyStep: { show: (live: Live, id: string, step: number) => Promise<void>; end: () => void } | null = null;
  /** Shows these filters of a pack on the world on screen, or none (set by the filters feature; tours' stops on other worlds). */
  worldFilters: ((live: Live | null, ids: string[]) => void) | null = null;
  /** A pack filter's layer id on the Earth (tours and quizzes switch them on by the pack's own ids). */
  layerId(live: Live, id: string) { return `addon:${live.id}:${id}`; }

  constructor(private app: App) {}

  init(): Promise<void> {
    this.ready ??= (async () => {
      try { this.stored = await allPacks(); } catch (e) { console.warn('add-ons storage', e); this.stored = []; }
      for (const s of this.stored) if (s.enabled) await this.goLive(s);
      this.emit();
    })();
    return this.ready;
  }
  whenReady() { return this.init(); }

  onChange(fn: () => void): () => void { this.subs.add(fn); return () => this.subs.delete(fn); }
  private emit() { for (const f of [...this.subs]) { try { f(); } catch (e) { console.warn('add-on listener', e); } } }

  private async goLive(s: StoredPack) {
    let files = new Map<string, Blob>();
    try { files = await packFiles(s); } catch (e) { console.warn('add-on files', e); }
    const p = s.pack;
    this.live.get(s.id)?.media.free();
    this.live.set(s.id, {
      id: s.id, pack: p, stored: s, media: new PackMedia(p, files),
      items: new Map((p.items ?? []).map((x) => [x.id, x])),
      places: new Map((p.places ?? []).map((x) => [x.id, x])),
      cats: new Map((p.categories ?? []).map((x) => [x.id, x])),
      eras: (p.eras ?? []).slice().sort((a, b) => a.start - b.start),
    });
  }

  /** The packs that are on, in the order they were installed. */
  packs(): Live[] { return [...this.live.values()].sort((a, b) => a.stored.installed - b.stored.installed); }

  // ---- reading and installing

  /** Reads a pack from a file (or a download): its JSON and files, checked. */
  async read(blob: Blob, fileName: string, url?: string): Promise<Preview> {
    const base = { files: new Map<string, Blob>(), size: blob.size, fileName, url, replaces: null, pack: null };
    const fail = (msg: string): Preview => ({ ...base, checked: { ok: false, errors: [{ path: '', msg }], warnings: [], counts: {} }, failed: msg });
    let json: unknown;
    const files = new Map<string, Blob>();
    if (await isZip(blob)) {
      if (blob.size > MAX_ZIP) return fail(`The file is too large (${Math.round(blob.size / 1048576)} MB; at most ${MAX_ZIP / 1048576} MB).`);
      let entries;
      try { entries = await readZip(blob); } catch (e) { return fail(`This zip could not be read: ${(e as Error).message}.`); }
      // addon.json at the top, or in the one folder that holds everything.
      let main = entries.find((f) => f.path === 'addon.json');
      let prefix = '';
      if (!main) {
        main = entries.find((f) => /^[^/]+\/addon\.json$/.test(f.path));
        if (main) prefix = main.path.slice(0, -'addon.json'.length);
      }
      if (!main) return fail('The zip has no addon.json at its top.');
      try { json = JSON.parse((await main.blob.text()).replace(/^﻿/, '')); } catch (e) { return fail(`addon.json is not valid JSON: ${(e as Error).message}`); }
      for (const f of entries) {
        if (f === main || !f.path.startsWith(prefix) || /(^|\/)(__MACOSX|\.DS_Store)/.test(f.path)) continue;
        if (f.size > MAX_FILE) return fail(`${f.path} is too large (at most ${MAX_FILE / 1048576} MB a file).`);
        files.set(f.path.slice(prefix.length), f.blob);
      }
    } else {
      if (blob.size > MAX_JSON) return fail(`The file is too large for a JSON pack (at most ${MAX_JSON / 1048576} MB; put media in a .zip).`);
      try { json = JSON.parse((await blob.text()).replace(/^﻿/, '')); } catch (e) { return fail(`Not a Mundora add-on: the file is neither a .zip nor valid JSON (${(e as Error).message}).`); }
    }
    const countries = new Set(Object.keys(this.app.data.meta));
    const checked = checkPack(json, { countries, files: new Set(files.keys()) });
    const pack = checked.ok ? (json as Pack) : (json && typeof json === 'object' ? (json as Pack) : null);
    await this.init();
    const replaces = pack && typeof pack.id === 'string' ? this.stored.find((s) => s.id === pack.id) ?? null : null;
    return { ...base, pack, checked, files, replaces };
  }

  /** Downloads a pack from a link (its host must let other sites read it, as GitHub and most file hosts do). */
  async fetchUrl(url: string): Promise<Preview> {
    const fileName = decodeURIComponent(url.split(/[?#]/)[0].split('/').pop() || 'addon');
    const fail = (msg: string): Preview => ({ pack: null, files: new Map(), size: 0, fileName, url, replaces: null, checked: { ok: false, errors: [{ path: '', msg }], warnings: [], counts: {} }, failed: msg });
    // https, or the app's own address (the sample pack, a local test server).
    let own = false;
    try { own = new URL(url, location.href).origin === location.origin; } catch { /* not an address */ }
    if (!/^https:\/\//.test(url) && !own) return fail('Only https:// links can be installed.');
    let res: Response;
    try { res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch { return fail('The link could not be reached (offline, or its site does not let other sites download it).'); }
    if (!res.ok) return fail(`The link answered ${res.status}.`);
    return this.read(await res.blob(), fileName, url);
  }

  /** Installs (or updates) a checked pack, on. */
  async install(pv: Preview): Promise<StoredPack> {
    if (!pv.pack || !pv.checked.ok) throw new Error('not a valid pack');
    await this.init();
    const old = this.stored.find((s) => s.id === pv.pack!.id) ?? null;
    const now = Date.now();
    const s: StoredPack = {
      id: pv.pack.id, pack: pv.pack, enabled: true, installed: old?.installed ?? now, updated: now,
      source: pv.url ? 'link' : 'file', url: pv.url ?? (old?.source === 'link' ? old.url : undefined) ?? pv.pack.update,
      fileName: pv.fileName, size: pv.size, paths: [...pv.files.keys()],
    };
    await putPack(s, pv.files, old);
    this.stored = [...this.stored.filter((x) => x.id !== s.id), s];
    await this.goLive(s);
    this.emit();
    const got = award(s.pack);
    if (got.length) this.onEarned(this.live.get(s.id)!, got);
    return s;
  }

  async setEnabled(id: string, on: boolean) {
    const s = this.stored.find((x) => x.id === id);
    if (!s || s.enabled === on) return;
    s.enabled = on;
    await savePack(s);
    if (on) await this.goLive(s);
    else { this.live.get(id)?.media.free(); this.live.delete(id); }
    this.emit();
  }

  async remove(id: string) {
    const s = this.stored.find((x) => x.id === id);
    if (!s) return;
    await deletePack(s);
    this.live.get(id)?.media.free();
    this.live.delete(id);
    this.stored = this.stored.filter((x) => x.id !== id);
    this.emit();
  }

  /** The pack as a file to share: its JSON alone, or a zip with its files. */
  async exportFile(id: string): Promise<File> {
    const s = this.stored.find((x) => x.id === id);
    if (!s) throw new Error('no such pack');
    const json = new Blob([JSON.stringify(s.pack, null, 1)], { type: 'application/json' });
    if (!s.paths.length) return new File([json], `${s.id}.json`, { type: 'application/json' });
    const files = await packFiles(s);
    const zip = await writeZip([{ path: 'addon.json', blob: json }, ...[...files].map(([path, blob]) => ({ path, blob }))]);
    return new File([zip], `${s.id}.zip`, { type: 'application/zip' });
  }

  /** A newer version at the pack's address, if any. */
  async checkUpdate(id: string): Promise<Preview | null> {
    const s = this.stored.find((x) => x.id === id);
    const url = s?.url ?? s?.pack.update;
    if (!s || !url) return null;
    const pv = await this.fetchUrl(url);
    return pv.pack && pv.checked.ok && pv.pack.id === s.id && newer(pv.pack.version, s.pack.version) ? pv : null;
  }

  // ---- helpers for the features

  /** Records what the reader did with a pack, and shows the achievements it earned. */
  record(live: Live, e: Event) {
    const got = recordEvent(live.pack, e);
    if (got.length) this.onEarned(live, got);
  }

  /** The pack's name in the reader's language. */
  name(live: Live) { return ptx(live.pack.name); }

  /** Where a thing is: its point and world (and zoom), from `at` or a place's id. */
  where(live: Live, x: { at?: [number, number]; place?: string; world?: WorldId; zoom?: number }): { at: [number, number]; world: WorldId; zoom?: number } | null {
    const pl = x.place ? live.places.get(x.place) : null;
    const at = x.at ?? pl?.at;
    if (!at) return null;
    return { at, world: x.world ?? pl?.world ?? 'earth', zoom: x.zoom ?? pl?.zoom };
  }

  /** An item's era: the one it names, or the one its date falls in. */
  eraOf(live: Live, it: Item): Era | null {
    if (it.era) return live.eras.find((e) => e.id === it.era) ?? null;
    const y = yearOf(it.date);
    return y == null ? null : live.eras.find((e) => y >= e.start && y < e.end) ?? null;
  }

  /** An item's maker's name: the item it points to, or the name given. */
  byName(live: Live, it: Item): string | null {
    if (!it.by) return null;
    const by = live.items.get(it.by);
    return by ? ptx(by.name) : it.by;
  }

  /** A picture's address. */
  img(live: Live, ref: MediaRef | undefined, width = 640) { return live.media.url(ref, width); }

  text(t: Text | undefined) { return ptx(t); }
}
