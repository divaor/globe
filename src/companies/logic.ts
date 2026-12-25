// Companies of the world (v0.64.0): the companies as the app holds them (public/data/companies, built by
// scripts/data/companies/build-companies.mjs), who owns whom, and the questions of the three company quizzes. No
// texts here: the words are in companies.ts; this file is checked with Node (scripts/test/companies.mjs).

/** Where a company is based: its headquarters' town (or the place it lies in), or its country's capital. */
export interface CoPlace { i: number; name: [string, string]; at: [number, number]; country: string; exact: boolean }
export type Own = 'listed' | 'private' | 'state' | 'coop' | 'group';
export type Reach = 'global' | 'international' | 'regional' | 'national' | 'local';
export interface Owner { name: [string, string]; share: number | null; state: boolean; id: string | null }
export interface Company {
  id: string; sl: number; name: [string, string];
  /** What it is, in a few words ("German automobile manufacturer"), from Wikidata; empty when it says nothing. */
  what: [string, string];
  place: CoPlace; country: string;
  /** The year it was founded (null when Wikidata does not say); `approx` when only the decade or century is known. */
  founded: number | null; approx: boolean;
  sector: string; own: Own; reach: Reach;
  /** Its main industry, as Wikidata names it ("automotive industry"); empty when it says nothing. */
  industry: [string, string];
  /** The company that owns it (P749), when it is in the lists. */
  parent: Company | null; parentId: string | null;
  /** Who else owns it (P127): a state, a family, a fund, another company. */
  owners: Owner[];
  /** Listed on a stock exchange now. */
  listed: boolean;
  staff: number | null;
  /** Its subsidiaries on Wikidata, all of them (the lists hold the best known: `kids`). */
  subsAll: number;
  kids: Company[];
}

/** The sectors, in the order the files number them. */
export const SECTORS = ['finance', 'tech', 'media', 'vehicles', 'transport', 'energy', 'industry', 'consumer', 'food', 'health', 'services', 'other'] as const;
export const OWNS: Own[] = ['listed', 'private', 'state', 'coop', 'group'];
export const REACHES: Reach[] = ['global', 'international', 'regional', 'national', 'local'];
const OWN_CODE: Record<string, Own> = { l: 'listed', p: 'private', s: 'state', c: 'coop', g: 'group' };
const REACH_CODE: Record<string, Reach> = { g: 'global', i: 'international', r: 'regional', n: 'national', l: 'local' };

/** A file as built: companies.json or more.json (each with places of its own). */
export interface CoFile {
  places: [string, string | 0, number, number, string, 0 | 1][];
  /** [id, Wikipedias, name, name in Spanish, what, what in Spanish, place, country, founded, approx, sector, ownership,
   *  reach, parent, owners, listed, staff, subsidiaries on Wikidata, industry, industry in Spanish] */
  rows: [string, number, string, string | 0, string | 0, string | 0, number, string, number | null, 0 | 1, number, string, string, string | 0, [string, string | 0, number | null, 0 | 1, string | 0][] | 0, 0 | 1, number | 0, number, string | 0, string | 0][];
}
export interface CoData {
  companies: Company[]; places: CoPlace[]; byId: Map<string, Company>;
  /** Each place's companies, the best known first. */
  byPlace: Map<number, Company[]>;
  /** Goes up each time companies join the lists (the second file). */
  version: number;
}

export const emptyData = (): CoData => ({ companies: [], places: [], byId: new Map(), byPlace: new Map(), version: 0 });

/** Adds a file's companies to the lists: its places join those already there with the same name and point; owners and
 *  subsidiaries are linked again across both files. */
export function join(d: CoData, f: CoFile): void {
  const key = (name: string, at: [number, number]) => `${name}@${at[0]},${at[1]}`;
  const known = new Map(d.places.map((p) => [key(p.name[0], p.at), p]));
  const places = f.places.map((r) => {
    const at: [number, number] = [r[2], r[3]];
    let pl = known.get(key(r[0], at));
    if (!pl) { pl = { i: d.places.length, name: [r[0], r[1] || r[0]], at, country: r[4], exact: r[5] === 1 }; d.places.push(pl); known.set(key(r[0], at), pl); }
    return pl;
  });
  for (const r of f.rows) {
    if (d.byId.has(r[0])) continue;
    const c: Company = {
      id: r[0], sl: r[1], name: [r[2], r[3] || r[2]], what: [r[4] || '', r[5] || r[4] || ''], place: places[r[6]], country: r[7],
      founded: r[8], approx: r[9] === 1, sector: SECTORS[r[10]] ?? 'other', own: OWN_CODE[r[11]] ?? 'private', reach: REACH_CODE[r[12]] ?? 'national',
      parent: null, parentId: r[13] || null, owners: (r[14] || []).map((o) => ({ name: [o[0], o[1] || o[0]], share: o[2], state: o[3] === 1, id: o[4] || null })),
      listed: r[15] === 1, staff: r[16] || null, subsAll: r[17], industry: [r[18] || '', r[19] || r[18] || ''], kids: [],
    };
    d.companies.push(c);
    d.byId.set(c.id, c);
  }
  d.companies.sort((a, b) => b.sl - a.sl);
  d.byPlace.clear();
  for (const c of d.companies) {
    (d.byPlace.get(c.place.i) ?? d.byPlace.set(c.place.i, []).get(c.place.i)!).push(c);
    c.kids = [];
  }
  for (const c of d.companies) {
    c.parent = c.parentId ? d.byId.get(c.parentId) ?? null : null;
    if (c.parent) c.parent.kids.push(c);
  }
  d.version++;
}

/** The owners above a company, nearest first (a chain that loops stops). */
export function chainOf(c: Company): Company[] {
  const out: Company[] = [];
  for (let p = c.parent; p && !out.includes(p) && p !== c; p = p.parent) out.push(p);
  return out;
}
/** The company at the top of its group (itself when nothing owns it). */
export const topOf = (c: Company): Company => chainOf(c).pop() ?? c;
/** Everything a company owns in the lists, its subsidiaries' subsidiaries too. */
export function groupOf(c: Company): Company[] {
  const out: Company[] = [], seen = new Set<Company>([c]);
  const walk = (x: Company) => { for (const k of x.kids) if (!seen.has(k)) { seen.add(k); out.push(k); walk(k); } };
  walk(c);
  return out;
}

/** The founding period a year falls in (the filter's "Founded" colours). */
export const PERIODS: [string, number, number][] = [['old', -Infinity, 1800], ['1800s', 1800, 1900], ['early', 1900, 1946], ['postwar', 1946, 1980], ['late', 1980, 2000], ['new', 2000, Infinity]];
export const periodOf = (y: number | null) => (y == null ? null : PERIODS.find((p) => y >= p[1] && y < p[2])![0]);

// ---- The quizzes.
type Rand = () => number;
const shuffle = <T,>(a: T[], rand: Rand) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** The best known, for the quizzes: in this many Wikipedias or more. */
export const QUIZ_MIN = 25;

/** Where is it from?: a company, and four countries (the right one and three of the same part of the world first).
 *  A company whose name says its country ("Air France", "Bank of China", "Deutsche Bahn") is left out: `names(c)`
 *  gives the words that would give a country away. */
export function fromQuestions(d: CoData, n: number, rand: Rand, near: (country: string) => string[], names: (country: string) => string[]): { id: string; country: string; options: string[] }[] {
  const countries = [...new Set(d.companies.map((c) => c.country))];
  const pool = shuffle(d.companies.filter((c) => c.sl >= QUIZ_MIN && !names(c.country).some((w) => w.length >= 4 && (norm(c.name[0]).includes(norm(w)) || norm(c.name[1]).includes(norm(w))))), rand);
  const out: { id: string; country: string; options: string[] }[] = [];
  const used = new Set<string>();
  for (const c of pool) {
    if (out.length >= n) break;
    if (used.has(c.country) && out.length < countries.length / 2) continue; // a mix of countries
    used.add(c.country);
    const close = shuffle(near(c.country).filter((x) => x !== c.country && countries.includes(x)), rand);
    const far = shuffle(countries.filter((x) => x !== c.country && !close.includes(x)), rand);
    const wrong = [...close.slice(0, 2), ...far].slice(0, 3);
    if (wrong.length < 3) continue;
    out.push({ id: c.id, country: c.country, options: shuffle([c.country, ...wrong], rand) });
  }
  return out;
}

/** Which is the oldest?: four companies founded years apart (each year known to the year); the oldest is the answer. */
export function olderQuestions(d: CoData, n: number, rand: Rand): { ids: string[]; answer: string }[] {
  const pool = shuffle(d.companies.filter((c) => c.sl >= QUIZ_MIN && c.founded != null && !c.approx), rand);
  const out: { ids: string[]; answer: string }[] = [];
  const used = new Set<string>();
  for (let i = 0; i < pool.length && out.length < n; i++) {
    const set: Company[] = [];
    for (const c of pool.slice(i)) {
      if (used.has(c.id) || set.some((x) => Math.abs(x.founded! - c.founded!) < 5 || x.parent === c || c.parent === x)) continue;
      set.push(c);
      if (set.length === 4) break;
    }
    if (set.length < 4) break;
    for (const c of set) used.add(c.id);
    const oldest = set.reduce((a, b) => (b.founded! < a.founded! ? b : a));
    out.push({ ids: set.map((c) => c.id), answer: oldest.id });
  }
  return out;
}

/** Who owns it?: a company owned by another in the lists, and four owners (the right one and three others, of the same
 *  sector first). None of the wrong ones owns it further up. */
export function ownerQuestions(d: CoData, n: number, rand: Rand): { id: string; owner: string; options: string[] }[] {
  const owners = d.companies.filter((c) => c.kids.length && c.sl >= 15);
  const pool = shuffle(d.companies.filter((c) => c.parent && c.sl >= 15 && c.parent.sl >= 15 && norm(c.name[0]) !== norm(c.parent.name[0])
    // "Google" is not asked as "Who owns Google LLC?" when the owner's name gives it away.
    && !norm(c.name[0]).includes(norm(c.parent.name[0]).split(' ')[0])), rand);
  const out: { id: string; owner: string; options: string[] }[] = [];
  const usedOwner = new Map<string, number>();
  for (const c of pool) {
    if (out.length >= n) break;
    const p = c.parent!;
    if ((usedOwner.get(p.id) ?? 0) >= 1) continue;
    const up = new Set([p, ...chainOf(p)].map((x) => x.id));
    const others = owners.filter((o) => !up.has(o.id) && o.id !== c.id && !groupOf(c).includes(o));
    const wrong = [...shuffle(others.filter((o) => o.sector === c.sector), rand), ...shuffle(others.filter((o) => o.sector !== c.sector), rand)].slice(0, 3);
    if (wrong.length < 3) continue;
    usedOwner.set(p.id, 1);
    out.push({ id: c.id, owner: p.id, options: shuffle([p.id, ...wrong.map((o) => o.id)], rand) });
  }
  return out;
}
