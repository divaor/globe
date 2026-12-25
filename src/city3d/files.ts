// The files of a 3D city: from the app's own data, or, for those the phone apps leave out (onSite in src/native/urls.ts), from
// the website when they are first asked for; the phone keeps them from then on.
import { bridged } from '../native/platform';
import { onSite } from '../native/urls';
import { dataUrl } from '../data/store';

/** A file by its path under data/. */
export async function cityFile(path: string): Promise<Blob> {
  if (bridged() && onSite(path)) return (await import('../native/sitefile')).siteFile(path, path.endsWith('.json'));
  const r = await fetch(dataUrl(path));
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.blob();
}
