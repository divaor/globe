// Religions through time (v0.88.0): the world by religion at any date. What part of each place's people followed what
// (public/data/religions/shares.json, written from historians' estimates; scripts/data/religions/), the people living
// there then (then/population.json, with Maddison's figures for China and India), and a page about each religion
// (religions/p/<id>.json). The filter (layer.ts) and the section (panel.ts) both read from here.
import { geoContains } from 'd3-geo';
import type { Topology } from 'topojson-specification';
import { loadJSON, shapesFrom, type Shape } from '../data/store';
import { populationIn, type PopThen } from '../then/world';
import { L, Lc, fmtCompactLong, fmtNumber, lang, nm, tx } from '../app/i18n';
import { dateText } from '../then/filters';
import { LC } from '../layers/context';
import { UNITS, type T2 } from './names';

/** "In 1300: Hinduism". i18n: by hand (French puts a non-breaking space before the colon) */
export const pair = (a: string, b: string) => `${a}${lang() === 'fr' ? '\u00a0: ' : ': '}${b}`;
/** Two dates: "2800–2200 BC", "1200 BC – 100", "750–1300". */
export function spanText(a: number, b: number): string {
  if (a < 0 && b < 0) return `${-a}–${dateText(b)}`;
  return a >= 100 && b >= 100 ? `${a}–${b}` : `${dateText(a)} – ${dateText(b)}`;
}

export type { T2 };
export interface Family { c: string; icon: string; color: string; name: T2; profile?: string; many?: boolean; past?: boolean; none?: boolean; born?: number }
export interface Branch { c: string; fam: string; color: string; name: T2; born?: number }
export interface ProfileRef { id: string; name: T2; icon: string; kind: 'living' | 'ancient' | 'many'; codes: string[]; short: T2; y: number; about?: boolean; at: [number, number]; place: T2; people: number | null; links: [string, 'from' | 'shaped'][] }
interface Index {
  families: Family[]; branches: Branch[]; units: Record<string, { w: [number, number][] }>;
  people: Record<string, [number, number][]>; add: Record<string, [number, number][]>; followers: { years: number[]; all: number[]; by: Record<string, number[]> }; profiles: ProfileRef[];
}
export interface BookBy { believers?: T2; historians: T2 }
export interface Profile {
  id: string; name: T2; icon: string; kind: 'living' | 'ancient' | 'many'; codes: string[]; wiki: T2; short: T2;
  began: { y: number; about?: boolean; at: [number, number]; place: T2; text: T2 };
  how: { believers: T2; historians: T2 };
  beliefs: { t: T2; x: T2 }[]; life: { t: T2; x: T2 }[];
  books: { name: T2; lang: T2; when: T2; by: BookBy; about: T2; wiki?: T2; item?: string }[];
  people: { name: T2; life?: [number | null, number | null]; about?: boolean; role: T2; text: T2; at?: [number, number]; wiki?: T2; item?: string; nopic?: boolean }[];
  branches: { id: string; name: T2; from: number; to?: number; of?: string; why: T2; where: T2; people?: number; code?: string }[];
  grew: { y: number; t: T2; x: T2; at: [number, number]; from?: [number, number] }[];
  places: { name: T2; at: [number, number]; x: T2; wiki?: T2 }[];
  today: { people: number | null; y: number; x: T2 };
  links: { id: string; how: 'from' | 'shaped'; x: T2 }[];
  story?: string; src: string[];
}
/** Per cent of a place's people by code, at a date. */
export type Mix = Record<string, number>;

/** The newest date the shares have: what "today" shows. */
export const LAST = 2020;
export const FIRST = -3000;

let index: Index | null = null, shares: Record<string, [number, Mix][]> | null = null, pop: PopThen | null = null, units: Shape<{ id: string }>[] = [];
let loading: Promise<void> | null = null;
const FAM = new Map<string, Family>(), CODE = new Map<string, Branch | Family>(), famOf = new Map<string, string>();
const unitsOf = new Map<string, string[]>(), unitShape = new Map<string, Shape<{ id: string }>>();

export function loadReligions(): Promise<void> {
  return (loading ??= Promise.all([
    loadJSON<Index>('religions/index.json'), loadJSON<{ p: Record<string, [number, Mix][]> }>('religions/shares.json'),
    loadJSON<PopThen>('then/population.json'), loadJSON<Topology>('religions/units.json'),
  ]).then(([i, s, p, u]) => {
    for (const f of i.families) { FAM.set(f.c, f); CODE.set(f.c, f); famOf.set(f.c, f.c); }
    for (const b of i.branches) { if (b.c !== b.fam) CODE.set(b.c, b); famOf.set(b.c, b.fam); }
    units = shapesFrom<{ id: string }>(u, 'units', (x) => x.id);
    for (const x of units) { unitShape.set(x.id, x); const c = x.id.slice(0, 3); if (!unitsOf.has(c)) unitsOf.set(c, []); unitsOf.get(c)!.push(x.id); }
    index = i; shares = s.p; pop = p;
    LC.notify?.(); LC.requestRender();
  }, (e) => { loading = null; throw e; }));
}
export const ready = () => !!index;
const pages = new Map<string, Promise<Profile>>();
export const loadPage = (id: string): Promise<Profile> => { let p = pages.get(id); if (!p) { p = loadJSON<Profile>(`religions/p/${id}.json`); p.catch(() => pages.delete(id)); pages.set(id, p); } return p; };

export const families = (): Family[] => index?.families ?? [];
export const branches = (): Branch[] => index?.branches ?? [];
export const profiles = (): ProfileRef[] => index?.profiles ?? [];
export const profileRef = (id: string): ProfileRef | null => index?.profiles.find((p) => p.id === id) ?? null;
export const family = (c: string): Family => FAM.get(famOf.get(c) ?? c) ?? FAM.get('oth')!;
/** The name of a religion or a branch. A branch with its religion's own code is that religion's first centuries. */
export const codeName = (c: string, asBranch = false): string => {
  const own = asBranch ? index?.branches.find((b) => b.c === c) : null;
  return tx((own ?? CODE.get(c))?.name ?? { en: c, es: c });
};
export const codeColor = (c: string, asBranch = false): string => (asBranch ? index?.branches.find((b) => b.c === c)?.color : null) ?? CODE.get(c)?.color ?? '#999';
export const famCode = (c: string) => famOf.get(c) ?? c;
/** The branches of a religion, as the shares write them (its own code first when it had centuries before them). */
export const branchesOf = (fam: string) => (index?.branches ?? []).filter((b) => b.fam === fam);

const lerp = (list: [number, number][], x: number) => {
  if (x <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (x <= list[i][0]) { const [a, u] = list[i - 1], [b, w] = list[i]; return u + ((w - u) * (x - a)) / (b - a); }
  return list[list.length - 1][1];
};

/** What the map's date is here: today is the newest date there is, and nothing is known before the first. */
export const yearNow = (when: number | null = LC.when()): number => (when == null ? LAST : Math.min(LAST, when));

/** What a place's people followed at a year ({}: nobody lived there; null: not in the data, or before it starts). */
export function mixAt(place: string, y: number): Mix | null {
  const keys = shares?.[place];
  if (!keys || y < FIRST) return null;
  if (y <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (y <= keys[i][0]) {
    const [a, u] = keys[i - 1], [b, w] = keys[i], t = (y - a) / (b - a), o: Mix = {};
    for (const k of new Set([...Object.keys(u), ...Object.keys(w)])) { const v = (u[k] ?? 0) * (1 - t) + (w[k] ?? 0) * t; if (v > 0.02) o[k] = v; }
    return o;
  }
  return keys[keys.length - 1][1];
}
export const byFamily = (m: Mix): Mix => { const o: Mix = {}; for (const [k, v] of Object.entries(m)) { const f = famCode(k); o[f] = (o[f] ?? 0) + v; } return o; };
export const ranked = (m: Mix): [string, number][] => Object.entries(m).sort((a, b) => b[1] - a[1]);
/** Whether people lived in a place, by its shares (they are empty before the first settlers). */
export const settled = (m: Mix | null): m is Mix => !!m && sumOf(m) >= 50;
export const sumOf = (m: Mix) => Object.values(m).reduce((a, b) => a + b, 0);

/** The places of a country: its regions, or itself. */
export const placesOf = (iso: string): string[] => unitsOf.get(iso) ?? [iso];
export const allPlaces = (): string[] => (shares ? Object.keys(shares) : []);
export const isUnit = (id: string) => unitShape.has(id);
export const shapeOfUnit = (id: string) => unitShape.get(id) ?? null;
export const unitShapes = () => units;
export const placeName = (id: string): string => {
  const u = UNITS[id];
  if (u) return tx(u);
  const m = LC.data.meta[id];
  return m ? nm(m.n, m.es) : id;
};

let popKey = NaN, popNow: Record<string, number | null> = {};
/** People in a place at a year. */
export function peopleIn(place: string, y: number): number {
  if (!pop || !index) return 0;
  if (popKey !== y) { popKey = y; popNow = populationIn(pop, y); }
  const c = place.slice(0, 3), f = index.people[c], more = index.add[c];
  const n = more && y < more[more.length - 1][0] ? lerp(more, y) * 1e6 : (popNow[c] ?? 0) * (f && y <= f[f.length - 1][0] ? lerp(f, y) : 1);
  const u = index.units[place];
  if (!u) return n;
  let sum = 0;
  for (const x of placesOf(c)) sum += lerp(index.units[x].w, y);
  return (n * lerp(u.w, y)) / sum;
}

/** The place at a point: the country, or its region. */
export function placeAt(iso: string | null, lon: number, lat: number): string | null {
  if (!iso || !shares) return null;
  const list = unitsOf.get(iso);
  if (!list) return shares[iso] ? iso : null;
  for (const id of list) if (geoContains(unitShape.get(id)!.feature as never, [lon, lat])) return id;
  // A sliver between the simplified shapes: the nearest region by its box.
  let best = list[0], d = Infinity;
  for (const id of list) { const b = unitShape.get(id)!.bbox, x = b[0] > b[2] ? Math.max(0, Math.min(b[0] - lon, lon - b[2])) : Math.max(b[0] - lon, 0, lon - b[2]), yy = Math.max(b[1] - lat, 0, lat - b[3]); if (x + yy < d) { d = x + yy; best = id; } }
  return best;
}

// ---- The whole world -----------------------------------------------------------------------------------------------
export const years = () => index?.followers.years ?? [];
/** Millions following each religion at a year (by family, or by branch), and everybody. */
export function worldAt(y: number, byBranch = false): { all: number; by: Mix } {
  if (!index) return { all: 0, by: {} };
  const Y = index.followers.years, i = Math.max(1, Y.findIndex((v) => v >= y) < 0 ? Y.length - 1 : Y.findIndex((v) => v >= y)), t = Math.max(0, Math.min(1, (y - Y[i - 1]) / (Y[i] - Y[i - 1])));
  const at = (a: number[]) => a[i - 1] + (a[i] - a[i - 1]) * t, by: Mix = {};
  for (const [c, a] of Object.entries(index.followers.by)) { const v = at(a); if (v > 0.0005) { const k = byBranch ? c : famCode(c); by[k] = (by[k] ?? 0) + v; } }
  return { all: at(index.followers.all), by };
}
/** A religion's (or a branch's) followers at every year of the data, in millions. */
export function seriesOf(codes: string[]): number[] {
  if (!index) return [];
  const out = index.followers.years.map(() => 0);
  for (const [c, a] of Object.entries(index.followers.by)) if (codes.includes(c) || codes.includes(famCode(c))) a.forEach((v, i) => { out[i] += v; });
  return out;
}
export const everyone = () => index?.followers.all ?? [];

/** From what part of the largest's followers another one counts as too close to call: how sure the numbers are. */
export const closeTo = (y: number) => (y < -1000 ? 0.5 : y < 1800 ? 0.85 : y < 1950 ? 0.93 : 0.98);
/** The largest religions through time: spans of dates with one ahead, or with two or three too close to call. Groups of thousands of local religions and "no religion" are left out. */
export interface Span { from: number; to: number; who: string[] }
export function leaders(): Span[] {
  const out: Span[] = [];
  for (const y of years()) {
    const r = ranked(worldAt(y).by).filter(([c]) => { const f = FAM.get(c)!; return !f.many && !f.none; });
    if (!r.length) continue;
    const who = r.filter(([, v]) => v >= r[0][1] * closeTo(y)).map(([c]) => c), last = out[out.length - 1];
    if (last && last.who.length === who.length && who.every((c) => last.who.includes(c))) last.to = y; else out.push({ from: last ? last.to : y, to: y, who });
  }
  // A span of one date only between two others joins the one before.
  return out.filter((s, i) => s.to > s.from || i === 0);
}

// ---- Numbers in words ----------------------------------------------------------------------------------------------
/** Millions as people: "about 2.3 billion", "about 450,000". Estimates, so two figures. */
export function manyPeople(millions: number): string {
  const v = millions * 1e6;
  if (v < 500) return L('fewer than a thousand', 'menos de mil');
  const k = 10 ** (Math.floor(Math.log10(v)) - 1), r = Math.round(v / k) * k;
  return Lc('a number', 'about {0}', 'unos {0}', r >= 1e6 ? fmtCompactLong(r) : fmtNumber(r));
}
/** The same with the word: "about 2.3 billion people", "unos 2.3 mil millones de personas", "unos 450,000 personas". */
export function peopleText(millions: number): string {
  const n = manyPeople(millions);
  return millions * 1e6 >= 995_000 ? Lc('millions of', '{0} people', '{0} de personas', n) : Lc('counted', '{0} people', '{0} personas', n);
}
export const percent = (v: number): string => (v < 0.1 ? L('under {0}%', 'menos del {0} %', fmtNumber(0.1, 1)) : L('{0}%', '{0} %', fmtNumber(v, v < 10 && v % 1 >= 0.05 ? 1 : 0)));
