// Small helpers shared by the add-on packs' builds (addons/*/build.mjs): a seeded random source, ids, years, distractors.
import crypto from 'node:crypto';

/** mulberry32: the same pack every build. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
export const hashStr = (s) => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193); } return x >>> 0; };
export const shortHash = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 8);

export function shuffle(xs, r) { const a = xs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function pick(xs, r) { return xs[Math.floor(r() * xs.length)]; }
export function sample(xs, n, r) { return shuffle(xs, r).slice(0, n); }

export const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
export const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** The year of a date string ("1685-03-21" → 1685, "-500" → -500), or null. */
export function yearOf(d) {
  if (d == null) return null;
  const m = /^(-?\d{1,4})/.exec(String(d));
  return m ? parseInt(m[1], 10) : null;
}
/** A valid add-on date ("YYYY", "YYYY-MM", "YYYY-MM-DD", minus for BC), or null. */
export function cleanDate(d) {
  if (d == null) return null;
  const s = String(d).trim();
  if (/^-?\d{1,4}(-\d{2}(-\d{2})?)?$/.test(s)) {
    const [y, mo, da] = s.replace(/^-/, '').split('-');
    const neg = s.startsWith('-');
    const yy = y.padStart(4, '0');
    if (mo && (+mo < 1 || +mo > 12)) return (neg ? '-' : '') + yy;
    if (da && (+da < 1 || +da > 31)) return (neg ? '-' : '') + yy + '-' + mo;
    return (neg ? '-' : '') + [yy, mo, da].filter(Boolean).join('-');
  }
  const m = /(-?\d{3,4})/.exec(s);
  return m ? m[1].padStart(4, '0') : null;
}
export const okLonLat = (p) => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === 'number' && Number.isFinite(x)) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
export const round4 = (p) => p.map((x) => Math.round(x * 1e4) / 1e4);

/** Plain one-line text (no HTML or Markdown). */
export function plain(s) {
  if (s == null) return '';
  return String(s).replace(/<[^>]+>/g, '').replace(/\*\*|__/g, '').replace(/\s+/g, ' ').trim();
}
export function cap(s, n) { s = plain(s); if (s.length <= n) return s; const cut = s.slice(0, n); const k = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; ')); return (k > n * 0.5 ? cut.slice(0, k + 1) : cut.replace(/\s+\S*$/, '') + '…'); }

/**
 * Wrong answers for a choice: from `pool` (values different from the answer), nearest by `dist` first, then random,
 * no repeats. Returns up to n.
 */
export function distractors(answer, pool, n, r, dist) {
  const seen = new Set([fold(answer)]);
  const cands = shuffle(pool, r).filter((x) => { const k = fold(x.value ?? x); if (!k || seen.has(k)) return false; seen.add(k); return true; });
  if (dist) cands.sort((a, b) => dist(a) - dist(b));
  const near = cands.slice(0, Math.max(n * 2, n + 2));
  return shuffle(near, r).slice(0, n).map((x) => x.value ?? x);
}

export function by(key) { return (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0); }
export function groupBy(xs, f) { const m = new Map(); for (const x of xs) { const k = f(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; }
export function uniq(xs) { return [...new Set(xs)]; }

/** A date's place in time, months and days counted ("1688" before "1688-02-28"), for putting steps in order. */
export function dateKey(d) {
  const m = /^(-?\d{1,4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(String(d ?? ''));
  if (!m) return 0;
  return parseInt(m[1], 10) + (m[2] ? (parseInt(m[2], 10) - 1) / 12 : 0) + (m[3] ? (parseInt(m[3], 10) - 1) / 372 : 0);
}
