// Asteroids passing close (v0.62.0): the data (public/data/sky/neo.json) and the words about each one, shared by
// Tonight's sky and the space view round the Earth: how close, how big, and its other close passes from 1900 to 2200
// (the last one, the next one, how often it comes back), from NASA JPL. The sums are scope-neo.ts.
import { L, Lc, fmtNumber, appLocale } from '../app/i18n';
import { loadJSON } from '../data/store';
import { utc, sizeOf, AU_KM, LD_KM, type Approach } from './scope-neo';

/** A pass within 0.05 au between 1900 and 2200: its moment (JD, TDB), its distance (au), 1 when either is uncertain. */
export type Pass = [number, number, number];
export interface NeoData { approaches: Approach[]; passes: Record<string, Pass[]> }

let loading: Promise<NeoData> | null = null;
let got: NeoData | null = null;
/** neo.json, loaded once. */
export function loadNeoData(): Promise<NeoData> {
  return (loading ??= loadJSON<NeoData>('sky/neo.json').then((d) => (got = { approaches: d.approaches, passes: d.passes ?? {} })).catch((e) => { loading = null; throw e; }));
}
/** neo.json if already loaded. */
export const neoData = (): NeoData | null => got;

/** Closer than this a pass counts as close (au): 7.5 million km, 19.5 times the Moon's distance. */
export const CLOSE_AU = 0.05;

const round = (km: number) => fmtNumber(km < 1e5 ? Math.round(km / 100) * 100 : Math.round(km / 1000) * 1000);
/** A distance in few words: km, or millions of km. */
export function kmWords(au: number): string {
  const km = au * AU_KM;
  return km < 1e6 ? L('{0} km', '{0} km', round(km)) : L('{0} million km', '{0} millones de km', fmtNumber(km / 1e6, 1));
}
/** How close: km, and against the Moon's distance. */
export function closeWords(a: Approach): string {
  const km = a.au * AU_KM, ld = km / LD_KM;
  if (km < LD_KM) return L('{0} km: closer than the Moon ({1}× its distance)', '{0} km: más cerca que la Luna ({1} veces su distancia)', round(km), fmtNumber(ld, 2));
  if (km < 1e6) return L('{0} km ({1}× the Moon’s distance)', '{0} km ({1} veces la distancia a la Luna)', round(km), fmtNumber(ld, 1));
  return L('{0} million km ({1}× the Moon’s distance)', '{0} millones de km ({1} veces la distancia a la Luna)', fmtNumber(km / 1e6, 1), fmtNumber(ld, 0));
}
/** How big: measured, else a range from its brightness. */
export function sizeWords(a: Approach): string {
  const s = sizeOf(a);
  const one = (km: number) => (km >= 1 ? L('{0} km', '{0} km', fmtNumber(km, km < 10 ? 1 : 0)) : L('{0} m', '{0} m', fmtNumber(km < 0.1 ? Math.round(km * 1000) : Math.round(km * 100) * 10)));
  return s.known ? L('{0} across', '{0} de lado a lado', one(s.min)) : L('{0} to {1} across', 'de {0} a {1} de ancho', one(s.min), one(s.max));
}
/** A pass's day (UTC, with the year). */
export const passDate = (jdTdb: number) => new Intl.DateTimeFormat(appLocale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date((utc(jdTdb) - 2440587.5) * 86400000));

/** Its other close passes (1900 to 2200): the last one before this approach, the next one after, and how many close
 *  passes in all (this one too when it is close). Null until neo.json is in. */
export function historyOf(a: Approach, d: NeoData | null = got): { last: Pass | null; next: Pass | null; count: number } | null {
  const ps = d?.passes[a.id];
  if (!ps) return null;
  const others = ps.filter((q) => Math.abs(q[0] - a.jd) > 2);
  return {
    last: [...others].reverse().find((q) => q[0] < a.jd) ?? null,
    next: others.find((q) => q[0] > a.jd) ?? null,
    count: others.length + (a.au <= CLOSE_AU ? 1 : 0),
  };
}
/** A pass in a few words: its day ("about" when uncertain) and how far. */
export const passWords = (q: Pass) => `${q[2] ? Lc('a date', 'about {0}', 'hacia el {0}', passDate(q[0])) : passDate(q[0])}, ${kmWords(q[1])}`;

/** Its other close passes in words: the last one and the next one (each only if there is one), and how often it comes
 *  back when it does again and again. None for an asteroid with no other close pass. */
export function historyWords(a: Approach): string[] {
  const hs = historyOf(a);
  if (!hs) return [];
  const one = passWords;
  const out: string[] = [];
  if (hs.last) out.push(L('Last close pass: {0}', 'Último paso cercano: {0}', one(hs.last)));
  if (hs.next) out.push(L('Next close pass: {0}', 'Próximo paso cercano: {0}', one(hs.next)));
  if (hs.count >= 3) out.push(L('It comes back: {0} close passes between 1900 and 2200', 'Vuelve una y otra vez: {0} pasos cercanos entre 1900 y 2200', hs.count));
  return out;
}
