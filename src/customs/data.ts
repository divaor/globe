// Customs of the world (v0.95.0): the levels of every country (public/data/customs/customs.json) and one country's notes,
// things to know and sources (public/data/customs/c/<ISO>.json), made by scripts/data/customs/build-customs.mjs.
import { loadJSON } from '../data/store';
import { L, lang, tx } from '../app/i18n';
import { LEVELS, SUBJECTS, type Level, type Subject } from './subjects';

/** A country's answer: a level ("f"), a level the law adds to ("xu": against the law, but common), "~" when it varies inside
 *  the country; or the ways of doing it, the most usual first. */
export type Answer = string | string[];
type Two = [string, string];
export type Kind = 'law' | 'dont' | 'do' | 'odd';
export interface Country {
  know: [Kind, string, string, string][];
  varies?: Two;
  notes: Record<string, Two>;
  /** Key: name, address, month it was checked. */
  src: Record<string, [string, string, string]>;
  by: Record<string, string[]>;
}

let data: Record<string, Record<string, Answer>> = {};
let loading: Promise<void> | null = null;
export const loadCustoms = () => (loading ??= loadJSON<{ data: typeof data }>('customs/customs.json').then((d) => { data = d.data; }, (e) => { loading = null; throw e; }));
export const ready = () => Object.keys(data).length > 0;
export const countries = () => Object.keys(data);
export const answersOf = (iso: string): Record<string, Answer> | undefined => data[iso];
export const answer = (iso: string, id: string): Answer | undefined => data[iso]?.[id];

const pages = new Map<string, Promise<Country | null>>(), loaded = new Map<string, Country>();
export function loadCountry(iso: string): Promise<Country | null> {
  let p = pages.get(iso);
  if (!p) {
    p = data[iso] || !ready() ? loadJSON<Country>(`customs/c/${iso}.json`).then((c) => { loaded.set(iso, c); return c; }, () => { pages.delete(iso); return null; }) : Promise.resolve(null);
    pages.set(iso, p);
  }
  return p;
}
/** A country's page, when it has been loaded already. */
export const countryNow = (iso: string) => loaded.get(iso);

export const subject = (id: string): Subject => SUBJECTS.find((s) => s.id === id) ?? SUBJECTS[0];
export const two = (v: Two) => (lang() === 'es' ? v[1] : v[0]);

/** What colours a country: the level, or the first way of doing it. The law comes first: "xu" is against the law. */
export const levelOf = (a: Answer): Level => (a[0] as Level);
/** What people do whatever the law says ("xu": they do it; "xa": it is tolerated). */
export const despite = (a: Answer): 'u' | 'a' | null => (typeof a === 'string' && a[0] === 'x' && (a[1] === 'u' || a[1] === 'a') ? a[1] : null);
export const varies = (a: Answer) => typeof a === 'string' && a.endsWith('~');

/** From usual to against the law: blue to red, apart for readers who confuse red and green. */
export const COLOR: Record<Level, string> = { u: '#1f6fb2', a: '#8ecae6', f: '#f7a23b', x: '#c22f2f' };
/** The ways of greeting. */
export const CHOICE_COLOR: Record<string, string> = { shake: '#1f6fb2', kiss: '#e64980', hug: '#f7a23b', bow: '#7048e8', palms: '#f2c200', heart: '#2f9e44', nose: '#8d5524', clap: '#12b8b0', words: '#94a3b8' };
export const colorOf = (s: Subject, a: Answer) => (s.choices ? CHOICE_COLOR[a[0]] : COLOR[levelOf(a)]);

export const levelName = (s: Subject, l: Level) => tx(s.levels?.[l] ?? LEVELS[l]);
/** An answer in words. */
export function answerText(s: Subject, a: Answer): string {
  if (s.choices) return (a as string[]).map((k) => tx(s.choices![k])).join(' · ');
  const d = despite(a);
  const base = d === 'u' ? L('Against the law, but common', 'Prohibido por ley, pero común') : d === 'a' ? L('Against the law, but tolerated', 'Prohibido por ley, pero se tolera') : levelName(s, levelOf(a));
  return varies(a) ? L('{0} (it varies)', '{0} (varía)', base) : base;
}
