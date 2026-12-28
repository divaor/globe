// Where is it from? (Fill the map, v0.86.0): the rules, with no browser code (scripts/test/fill.mjs checks them with
// Node). A thing is shown (a breed, a painting, a book, music, a person, an invention, a building, a dish, a legend, a folk creature, a tale) and the
// country it is from is tapped. Each category has two maps: Easy asks each country's best-known thing (rank 1), Hard
// a less-known one (rank 2 and on, picked at random), and leaves out the countries that have none. A bit of
// everything mixes the categories, one at random for each country. A country with nothing in a category is not in its
// map.

export type WList = 'breeds' | 'art' | 'books' | 'music' | 'people' | 'inventions' | 'buildings' | 'dishes' | 'legends' | 'creatures' | 'tales';
export type WCat = WList | 'mixed';
export const WLISTS: WList[] = ['breeds', 'art', 'books', 'music', 'people', 'inventions', 'buildings', 'dishes', 'legends', 'creatures', 'tales'];
export const WCATS: WCat[] = [...WLISTS, 'mixed'];
export type WLevel = 'easy' | 'hard';
export const WLEVELS: WLevel[] = ['easy', 'hard'];
/** A map of Where is it from?: its category and level ("books:hard"). */
export type WKey = `${WCat}:${WLevel}`;

/** A thing from a country (public/data/fill/where-<list>.json). */
export interface WItem {
  /** Its country, and its rank there (1: the best known). */
  c: string; r: number;
  id: string;
  /** Its kind (a painting, a dog breed, a mosque…; for people, their field). */
  k: string;
  /** Its name in English and Spanish, and in Portuguese, French and German where it differs. */
  n: { en: string; es: string; pt?: string; fr?: string; de?: string };
  /** Who made it, and when (negative: BC); for people, born and died. */
  by?: string; y?: number; d?: number;
  /** For people: where they were born [English, Spanish]. */
  at?: [string, string];
  /** A clue in the five languages, and a note in English and Spanish. */
  cl?: { en: string; es: string; pt: string; fr: string; de: string };
  no?: { en: string; es: string };
  /** A picture on Wikimedia Commons, and its Wikidata item (a person's portrait). */
  i?: string; q?: string;
  /** A legend or a folk creature: its own icon, and the other countries that tell it too (a tap on one of them is not a miss). */
  e?: string; al?: string[];
  /** A folk creature: what it looks like (the clue after a miss). */
  lo?: { en: string; es: string };
  /** Its list (set when loaded). */
  cat?: WList;
}
export type WData = Partial<Record<WList, WItem[]>>;

export const isWKey = (c: string): c is WKey => {
  const [cat, level, more] = c.split(':');
  return more == null && (WCATS as string[]).includes(cat) && (WLEVELS as string[]).includes(level);
};
export function splitW(k: WKey): { cat: WCat; level: WLevel } {
  const [cat, level] = k.split(':') as [WCat, WLevel];
  return { cat, level };
}
/** The lists a category plays. */
export const listsOf = (cat: WCat): WList[] => (cat === 'mixed' ? WLISTS : [cat]);

/** Whether a thing is asked at a level: Easy its country's best known, Hard the others. */
export const atLevel = (it: WItem, level: WLevel) => (level === 'easy' ? it.r === 1 : it.r >= 2);

/** Each country's things that a map can ask. */
export function byCountry(data: WData, key: WKey): Map<string, WItem[]> {
  const { cat, level } = splitW(key);
  const out = new Map<string, WItem[]>();
  for (const l of listsOf(cat)) {
    for (const it of data[l] ?? []) {
      if (!atLevel(it, level)) continue;
      if (!out.has(it.c)) out.set(it.c, []);
      out.get(it.c)!.push(it);
    }
  }
  return out;
}

/** The countries a map can ask. */
export const whereIds = (data: WData, key: WKey): string[] => [...byCountry(data, key).keys()];

/**
 * The thing asked for a country: in Easy its best known (for a bit of everything, one category's at random); in Hard
 * one of the less known at random (for a bit of everything, a category at random first, so that a list with many
 * of them does not crowd out the others).
 */
export function pickItem(data: WData, key: WKey, country: string, r: () => number): WItem | null {
  const all = byCountry(data, key).get(country) ?? [];
  if (!all.length) return null;
  const cats = [...new Set(all.map((x) => x.cat))];
  const cat = cats[Math.floor(r() * cats.length)];
  const some = all.filter((x) => x.cat === cat);
  return some[Math.floor(r() * some.length)];
}
