// The few data files that the phone apps do not carry (onSite in urls.ts; scripts/app/lean.mjs leaves them out): read from the
// website when they are asked for, and kept on the phone from then on, in its cache folder.
import { Directory } from '@capacitor/filesystem';
import { outside } from '../data/outside';
import { dataUrl } from '../data/store';
import { fileStore } from './tilefiles';
import { siteUrl } from './urls';

export async function siteFile(path: string): Promise<Blob> {
  const url = siteUrl(path, dataUrl(path)), kept = fileStore(Directory.Cache), was = await kept.match(url);
  if (was) return was;
  const r = await outside(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const b = await r.blob();
  void kept.put(url, b).catch(() => { /* no room: read again next time */ });
  return b;
}
