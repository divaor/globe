// Languages through time (v0.108.0): what people spoke at home in each zone of Europe and North Africa's coast, and of the
// Americas (v0.111.0), at any date from 500 BC, what the court spoke, what was written, and who lived there (public/data/tongues/, written from historians'
// estimates; scripts/data/tongues/). The filter (layer.ts) and the section (panel.ts) both read from here.
import { geoArea, geoContains } from 'd3-geo';
import { neighbors } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { loadJSON, shapesFrom, type Shape } from '../data/store';
import { firstLook } from './parts';
import { L, fmtNumber, lang, tx } from '../app/i18n';
import { LC } from '../layers/context';

export type T2 = { en: string; es: string };
export type T5 = { en: string; es: string; pt: string; fr: string; de: string };
export interface Branch { id: string; family: string; color: string; name: T5 }
export interface Lang { id: string; branch: string; color: string; from: number; to?: number; name: T5; /** For the map, where the name is long. */ short?: T5; stages?: { y: number; name: T5 }[] }
export interface Dialect { id: string; of: string; name: T5 }
/** Per cent of a zone's people by language (or dialect) at a date; `x`: nobody lived there yet. */
export type Mix = Record<string, number>;
export interface Zone { id: string; set: string; name: T2; home: [number, Mix][]; court: [number, string[]][]; written: [number, string[]][] }
/** A part of the world the map tells, with the box its places are in: each has its own files, loaded one after another. */
export interface Part { id: string; box: [number, number, number, number] }
interface Index { branches: Branch[]; langs: Lang[]; dialects: Dialect[]; parts: Part[] }
/** How a language said the twelve words at a stage, and a line somebody wrote in it. */
export interface Said {
  /** `now`: the words are today's, the only ones known, though the language is older. */
  y: number; sure: 'attested' | 'rebuilt'; now?: true; w: Record<string, string>; lat?: Record<string, string>; say?: Record<string, string>;
  line?: { text: string; lat?: string; means: T2; from: T2 }; note?: T2;
}
interface Words { words: { id: string; name: T5 }[]; said: Record<string, Said[]> }
export type View = 'home' | 'court' | 'written';
/** Sisters shown together in the family tree, and what each language grew out of; which ones have a page. */
export interface Family { views: { id: string; name: T5; branches: string[] }[]; groups: { id: string; branch: string; name: T5; langs: string[]; note?: T2 }[]; of: Record<string, string>; pages: string[] }
/** The life of one language, for "Follow a language" (scripts/data/tongues/pages/). */
export interface LangPage {
  intro: T2; before: T2; began: T2; court: T2; today: T2;
  changes: { a: string; an?: T2; b: string; bn?: T2; x: T2 }[];
  steps: { y: number; at: [number, number]; zoom?: number; view?: View; icon: string; t: T2; x: T2 }[];
  works: { y: number; t: T2; by?: T2; x: T2; line?: { text: string; means: T2 } }[];
  dialects: { n: T2; x: T2 }[]; sources: string[];
}

export const FIRST = -500;
/** The newest date the zones have: what "today" shows. */
export const LAST = 2020;

let kin: Family | null = null;
const pages = new Map<string, Promise<LangPage>>();
let index: Index | null = null, words: Words | null = null, shapes: Shape<{ id: string }>[] = [], told: Zone[] = [];
const PART_OF = new Map<string, string>(), partLoads = new Map<string, Promise<void>>();
/** Called when another part of the world is in. */
export const grown: { then: () => void } = { then: () => {} };
const who: Record<string, [number, T2][]> = {}, notes = new Map<string, Promise<void>>();
let loading: Promise<void> | null = null;
const BRANCH = new Map<string, Branch>(), LANG = new Map<string, Lang>(), DIALECT = new Map<string, Dialect>(), ZONE = new Map<string, Zone>(), SHAPE = new Map<string, Shape<{ id: string }>>(), ISLES = new Set<string>();

/** Of a part's zones, those made of small islands: no land border with another, and under some 15,000 km² in all. */
function islesIn(topo: Topology, list: Shape<{ id: string }>[]): string[] {
  const g = (topo.objects.zones as GeometryCollection).geometries, near = neighbors(g as never), alone = new Set(g.filter((_, i) => !near[i].length).map((x) => (x.properties as { id: string }).id));
  return list.filter((s) => alone.has(s.id) && geoArea(s.feature as never) < 3.7e-4).map((s) => s.id);
}
function loadPart(id: string): Promise<void> {
  let p = partLoads.get(id);
  if (!p) partLoads.set(id, p = Promise.all([loadJSON<{ zones: Zone[] }>(`tongues/map-${id}.json`), loadJSON<Topology>(`tongues/zones-${id}.json`)]).then(([m, z]) => {
    for (const x of m.zones) { ZONE.set(x.id, x); PART_OF.set(x.id, id); }
    const more = shapesFrom<{ id: string }>(z, 'zones', (x) => x.id);
    for (const s of more) SHAPE.set(s.id, s);
    for (const i of islesIn(z, more)) ISLES.add(i);
    told = [...told, ...m.zones]; shapes = [...shapes, ...more];
    grown.then(); LC.notify?.(); LC.requestRender();
  }, (e) => { partLoads.delete(id); throw e; }));
  return p;
}
/** The languages and the part of the world in view; the other parts follow (or are waited for, with `all`: a place or a language may be in any). */
export async function loadTongues(all = false): Promise<void> {
  await (loading ??= Promise.all([loadJSON<Index>('tongues/index.json'), loadJSON<Words>('tongues/words.json'), loadJSON<Family>('tongues/tree.json')]).then(([i, w, t]) => {
    kin = t;
    for (const b of i.branches) BRANCH.set(b.id, b);
    for (const l of i.langs) LANG.set(l.id, l);
    for (const d of i.dialects) DIALECT.set(d.id, d);
    words = w; index = i;
  }, (e) => { loading = null; throw e; }));
  await loadPart(partInView());
  const rest = Promise.all(parts().map((p) => loadPart(p.id)));
  if (all) await rest; else rest.catch(() => { /* asked for again the next time */ });
}
export const parts = (): Part[] => index?.parts ?? [];
export const partOfZone = (id: string): string => PART_OF.get(id) ?? 'europe';
/** In a box of longitudes and latitudes; one that starts east of where it ends goes over the 180° line, as the Pacific's does. */
const within = (b: Part['box'], x: number, y: number) => (b[0] < b[2] ? x > b[0] && x < b[2] : x > b[0] || x < b[2]) && y > b[1] && y < b[3];
/** The part a point is in: its zone's, or the one whose box it is in; two boxes can overlap, as Europe's and Africa's do around the Mediterranean. */
export function partAt(lon: number, lat: number): string | null {
  const in_ = parts().filter((p) => within(p.box, lon, lat));
  if (in_.length < 2) return in_[0]?.id ?? null;
  const z = zoneAt(lon, lat), f = firstLook(lon, lat);
  return z ? partOfZone(z) : in_.find((p) => p.id === f)?.id ?? in_[0].id;
}
/**
 * The part of the world the map is looking at; Europe from anywhere else. From far out (the globe as the app opens) Europe and
 * Africa are both in sight: Europe, where the section's story starts, unless the map looks south of the Sahara.
 */
export function partInView(): string {
  const v = window.atlas?.app.renderer.view, c = v?.center(), p = c && partAt(c[0], c[1]);
  return !p || (p === 'africa' && v!.zoom < 2 && c[1] > 10) ? 'europe' : p;
}
export const ready = () => !!index && told.length > 0;
/** Who lived in each zone: the longest texts, loaded when a place is first asked for. */
export function loadNotes(id: string): Promise<void> {
  const set = ZONE.get(id)?.set ?? '';
  let p = notes.get(set);
  if (!p) notes.set(set, p = loadJSON<Record<string, [number, T2][]>>(`tongues/who-${set}.json`).then((n) => { Object.assign(who, n); }, (e) => { notes.delete(set); throw e; }));
  return p;
}

export const tree = () => kin;
export const hasPage = (id: string) => !!kin?.pages.includes(id);
export function loadPage(id: string): Promise<LangPage> {
  let p = pages.get(id);
  if (!p) pages.set(id, p = loadJSON<LangPage>(`tongues/pages/${id}.json`).catch((e) => { pages.delete(id); throw e; }));
  return p;
}

export const t5 = (n: T5 | undefined): string => (n ? n[lang() as keyof T5] ?? n.en : '');
export const zones = (): Zone[] => told;
export const zone = (id: string) => ZONE.get(id) ?? null;
export const zoneName = (id: string) => tx(ZONE.get(id)?.name);
export const zoneShapes = () => shapes;
export const shapeOf = (id: string) => SHAPE.get(id) ?? null;
/** Zones made of small islands only (Tonga, the Azores, the Maldives), found when their part's shapes come. */
export const isIsles = (id: string) => ISLES.has(id);
export const branches = (): Branch[] => index?.branches ?? [];
export const languages = (): Lang[] => index?.langs ?? [];
export const language = (id: string) => LANG.get(id) ?? null;
export const branch = (id: string) => BRANCH.get(id) ?? null;
/** A dialect's language; a language's own code. */
export const rolled = (c: string) => DIALECT.get(c)?.of ?? c;
export const isDialect = (c: string) => DIALECT.has(c);
export const branchOf = (c: string) => LANG.get(rolled(c))?.branch ?? 'old';

/** What a language was called at a date: Old English in 900, Middle English in 1300. Without a date, its own name.
 * Latin as it was spoken has names of its own; at court and in writing (`home` false) it is plain Latin. */
export function langName(c: string, y?: number, home = true): string {
  const d = DIALECT.get(c);
  if (d) return t5(d.name);
  const l = LANG.get(c);
  if (!l) return c;
  let n = l.name;
  if (y != null && (home || c !== 'latin')) for (const s of l.stages ?? []) if (s.y <= y) n = s.name;
  return t5(n);
}
/** A name short enough to be written on the map: its own short one, or without the brackets, or its first two of several. */
export function mapName(c: string, y?: number, home = true): string {
  const l = LANG.get(c), full = langName(c, y, home);
  if (l?.short && full === t5(l.name)) return t5(l.short);
  if (full.length <= 28) return full;
  const bare = full.replace(/\s*\([^)]*\)/g, '');
  if (bare.length <= 28) return bare;
  const all = bare.split(/,\s*|\s+(?:and|y|e|et|und)\s+/), bits = all.filter((b) => !/^(other|otras|outras|autres|andere|their|its|sus|leurs|ses|ihre|seine|parientes|vizinhas|aparentadas|apparentées|Verwandte)(\s|$)/i.test(b));
  if (all.length < 3 && bits.length === all.length) return bare; // "Celtic of the Danube and the Alps" is one name.
  return bits.length > 1 ? `${bits[0]}, ${bits[1]}…` : `${bits[0]}…`;
}
export const branchName = (id: string) => t5(BRANCH.get(id)?.name);
export const langColor = (c: string) => LANG.get(rolled(c))?.color ?? '#999999';
export const branchColor = (id: string) => BRANCH.get(id)?.color ?? '#999999';

/** The date shown: today is the newest one the zones have. */
export const yearNow = (when: number | null = LC.when()): number => (when == null ? LAST : Math.min(LAST, when));

/** What a zone's people spoke at home at a year, by language and dialect ({ x: 100 }: nobody lived there). */
export function homeAt(id: string, y: number): Mix {
  const k = ZONE.get(id)?.home;
  if (!k || y < FIRST) return {};
  let i = 1;
  while (i < k.length && y > k[i][0]) i++;
  if (y <= k[0][0]) return k[0][1];
  if (i >= k.length) return k[k.length - 1][1];
  const [a, u] = k[i - 1], [b, w] = k[i];
  // Settlers come on a date, not little by little.
  if ('x' in u || 'x' in w) return y >= b ? w : u;
  const t = (y - a) / (b - a), o: Mix = {};
  for (const c of new Set([...Object.keys(u), ...Object.keys(w)])) { const v = (u[c] ?? 0) * (1 - t) + (w[c] ?? 0) * t; if (v >= 0.5) o[c] = v; }
  return o;
}
/** What the court spoke, or what was written, from a date on. */
export function stepAt(id: string, view: 'court' | 'written', y: number): string[] {
  let out: string[] = [];
  if (y >= FIRST) for (const [d, l] of ZONE.get(id)?.[view] ?? []) if (d <= y) out = l;
  return out;
}
export const byLanguage = (m: Mix): Mix => { const o: Mix = {}; for (const [c, v] of Object.entries(m)) { const k = rolled(c); o[k] = (o[k] ?? 0) + v; } return o; };
export const byBranch = (m: Mix): Mix => { const o: Mix = {}; for (const [c, v] of Object.entries(m)) { const k = branchOf(c); o[k] = (o[k] ?? 0) + v; } return o; };
export const ranked = (m: Mix): [string, number][] => Object.entries(m).sort((a, b) => b[1] - a[1]);
export const lived = (m: Mix) => !('x' in m) && Object.keys(m).length > 0;
/** The dialect most of a language's speakers had in a mix, when the zone names one. */
export const dialectIn = (m: Mix, c: string): string | null => ranked(m).find(([k]) => k !== c && rolled(k) === c)?.[0] ?? null;

/** Who lived in a zone and what happened to its languages, in order. */
export const notesOf = (id: string): [number, T2][] => who[id] ?? [];

/** The zone at a point, or the nearest within a sliver of the coast. */
export function zoneAt(lon: number, lat: number): string | null {
  const hit = (x0: number, y: number) => {
    const x = ((x0 + 540) % 360) - 180;
    for (const s of shapes) { const b = s.bbox; if ((b[0] <= b[2] ? x >= b[0] && x <= b[2] : x >= b[0] || x <= b[2]) && y >= b[1] && y <= b[3] && geoContains(s.feature as never, [x, y])) return s.id; }
    return null;
  };
  const here = hit(lon, lat);
  if (here) return here;
  for (const r of [0.04, 0.09]) for (let i = 0; i < 8; i++) { const id = hit(lon + (r * Math.cos(i * Math.PI / 4)) / Math.cos((lat * Math.PI) / 180), lat + r * Math.sin(i * Math.PI / 4)); if (id) return id; }
  return null;
}

// ---- Words ---------------------------------------------------------------------------------------------------------
export const wordList = () => words?.words ?? [];
/** How a language said the words at a date: its stage of then (its first one, for a date before it). */
export function saidAt(c: string, y: number): Said | null {
  const l = words?.said[rolled(c)];
  if (!l?.length) return null;
  let out = l[0];
  for (const s of l) if (s.y <= y) out = s;
  return out;
}
export const saidIn = (c: string): Said[] => words?.said[rolled(c)] ?? [];

/** Every language spoken at home somewhere at a date, with the number of zones where it was the main one and where it was heard. */
export function heardAt(y: number, view: View, part?: string): Map<string, { main: number; all: number }> {
  const out = new Map<string, { main: number; all: number }>();
  const add = (c: string, main: boolean) => { const o = out.get(c) ?? { main: 0, all: 0 }; o.all++; if (main) o.main++; out.set(c, o); };
  for (const z of zones()) {
    if (part && partOfZone(z.id) !== part) continue;
    if (view === 'home') { const m = homeAt(z.id, y); if (lived(m)) ranked(byLanguage(m)).forEach(([c, v], i) => { if (v >= 2) add(c, i === 0); }); }
    else [...new Set(stepAt(z.id, view, y).map(rolled))].forEach((c, i) => add(c, i === 0));
  }
  return out;
}

/** The first and the last date at which a language was spoken, for its own line: "500 BC – 1750", "since 1150". */
export const lifeOf = (c: string): [number, number | null] => { const l = LANG.get(rolled(c)); return l ? [Math.max(FIRST, l.from), l.to ?? null] : [FIRST, null]; };

export const percent = (v: number): string => (v < 1 ? L('under {0}%', 'menos del {0} %', 1) : L('{0}%', '{0} %', fmtNumber(Math.round(v))));

// ---- Words that travelled ------------------------------------------------------------------------------------------
/** A word followed from mouth to mouth (scripts/data/tongues/TRIPS.md): `of` is the stop it came from, the one before when left out. */
export interface Stop { y: number; lang: string; w: string; native?: string; at: [number, number]; place: T2; means?: T2; x?: T2; of?: number; sure?: false }
export interface Trip { id: string; icon: string; kind: 'heir' | 'loan'; name: T5; story: T2; stops: Stop[]; src: string[] }
export interface Gift { to: string; from: string; y: [number, number]; how: T2; many?: T2; words: { w: string; of: string; native?: string; m: T2; x?: T2 }[]; src: string[] }
export interface OldText { id: string; icon: string; name: T2; about: T2; means: T2; versions: TextVersion[] }
export interface TextVersion { y: number; lang: string; name?: T5; at: [number, number]; place: T2; text: string; lat?: string; from: T2; x?: T2; src: string }

let trips: Trip[] = [], gifts: Gift[] = [], texts: OldText[] = [], wordsLoad: Promise<void> | null = null;
/** Languages from outside this map that words came from or went to: Sanskrit, Nahuatl… */
const BEYOND = new Map<string, { name: T5; color: string }>();
export function loadTrips(): Promise<void> {
  return (wordsLoad ??= Promise.all([loadJSON<{ beyond: Record<string, { name: T5; color: string }>; trips: Trip[] }>('tongues/trips.json'), loadJSON<Gift[]>('tongues/gifts.json'), loadJSON<OldText[]>('tongues/texts.json')]).then(([t, g, x]) => {
    for (const [k, v] of Object.entries(t.beyond)) BEYOND.set(k, v);
    trips = t.trips; gifts = g; texts = x;
  }, (e) => { wordsLoad = null; throw e; }));
}
export const allTrips = () => trips;
export const allGifts = () => gifts;
/** What a code is kin to, for a fair question: its branch; a language from outside this map stands by itself. */
export const kinOf = (c: string): string => (BRANCH.has(c) || BEYOND.has(c) ? c : branchOf(c));
export const tripOf = (id: string) => trips.find((t) => t.id === id) ?? null;
export const allTexts = () => texts;
export const textOf = (id: string) => texts.find((t) => t.id === id) ?? null;
/** What a language took from others, and what others took from it, the oldest first. */
export const taken = (id: string) => gifts.filter((g) => rolled(g.to) === id).sort((a, b) => a.y[0] - b.y[0]);
export const given = (id: string) => gifts.filter((g) => rolled(g.from) === id).sort((a, b) => a.y[0] - b.y[0]);
/** The journeys a language had a part in. */
export const tripsWith = (id: string) => trips.filter((t) => t.stops.some((s) => rolled(s.lang) === id));
/** Any language's name, this map's or not, a branch's too. */
export const anyName = (c: string, y?: number): string => (BEYOND.has(c) ? t5(BEYOND.get(c)!.name) : BRANCH.has(c) && !LANG.has(c) ? branchName(c) : LANG.get(c)?.short ? t5(LANG.get(c)!.short!) : langName(c, y));
export const anyColor = (c: string): string => BEYOND.get(c)?.color ?? (LANG.has(rolled(c)) ? langColor(c) : branchColor(c));
/** The stop a stop came from: the first has none. */
export const cameFrom = (t: Trip, i: number): number | null => (i === 0 ? null : t.stops[i].of ?? i - 1);
