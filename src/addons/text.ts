// Add-ons (v0.58.0): a pack's text in the reader's language (the English, or the first language given, otherwise).
import { lang } from '../app/i18n';
import type { Text } from './format';

export function ptx(t: Text | null | undefined): string {
  if (t == null) return '';
  if (typeof t === 'string') return t;
  const l = lang();
  return t[l] ?? t.en ?? Object.values(t).find((x) => typeof x === 'string' && x) ?? '';
}

/** A pack's text with {name}-style values filled in. */
export function pfill(t: Text | null | undefined, vals: Record<string, string>): string {
  return ptx(t).replace(/\{(\w+)\}/g, (m, k: string) => (k in vals ? vals[k] : m));
}

/** A pack's text in English and Spanish, as the app's own texts are kept ({en, es}). */
export function pboth(t: Text | null | undefined): { en: string; es: string } {
  if (t == null) return { en: '', es: '' };
  if (typeof t === 'string') return { en: t, es: t };
  const en = t.en ?? Object.values(t).find((x) => typeof x === 'string' && x) ?? '';
  return { en, es: t.es ?? en };
}

/** Every language of a text, for search. */
export function pall(t: Text | null | undefined): string[] {
  if (t == null) return [];
  return typeof t === 'string' ? [t] : Object.values(t).filter((x): x is string => typeof x === 'string');
}

/**
 * A pack's list in the order of its `group` headings (v0.59.0): the ones with no group first, then each group where it
 * first appears, with its heading's words ('' for no group).
 */
export function byGroup<T extends { group?: Text }>(xs: readonly T[]): { name: string; xs: T[] }[] {
  const out: { name: string; xs: T[] }[] = [{ name: '', xs: [] }];
  const at = new Map<string, number>([['', 0]]);
  for (const x of xs) {
    const g = ptx(x.group);
    if (!at.has(g)) { at.set(g, out.length); out.push({ name: g, xs: [] }); }
    out[at.get(g)!].xs.push(x);
  }
  return out.filter((g) => g.xs.length);
}
