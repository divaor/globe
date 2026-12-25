// The few data files that the phone apps do not carry (onSite in urls.ts; scripts/app/lean.mjs leaves them out): read from the
// website when they are asked for, and kept on the phone from then on, in its cache folder.
import { Directory } from '@capacitor/filesystem';
import { outside } from '../data/outside';
import { dataUrl } from '../data/store';
import { fileStore } from './tilefiles';
import { siteUrl } from './urls';

/** `fresh`: a list of a city's files, whose names change with what is in them, is read anew each time, and from the phone only
 * without a connection: an older list would name files the website no longer has. */
export async function siteFile(path: string, fresh = false): Promise<Blob> {
  const url = siteUrl(path, dataUrl(path)), kept = fileStore(Directory.Cache), was = await kept.match(url);
  if (was && !fresh) return was;
  let b: Blob;
  try {
    const r = await outside(url, { timeout: 60_000 });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    b = await r.blob();
  } catch (e) {
    if (was) return was;
    throw e;
  }
  void kept.put(url, b).catch(() => { /* no room: read again next time */ });
  return b;
}
