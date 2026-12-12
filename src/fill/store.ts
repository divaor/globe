// Fill the map (v0.35.0): what is kept on this device (and in the backup of v0.31.2): one world map per category
// (each filled country and its stars, 0 when it was shown after three misses), the regions of the day played, and
// the last choices. Where is it from? (v0.86.0) keeps a map per category and level too ("books:hard").
import type { FillCat, Theme } from './logic';
import type { WKey, WLevel } from './where-logic';
import type { StateCat } from './states-logic';

export const FILL_KEY = 'atlas-globe:fill';

/** A map's category: one of Fill the map's own, or a Where is it from? category and level. */
export type AnyCat = FillCat | WKey;

export interface FillState {
  maps: Record<FillCat, Record<string, number>> & Partial<Record<WKey, Record<string, number>>>;
  /** The region of the day: stars out of the most, and a mark per country (3 2 1 0). */
  dailies: Record<string, { s: number; n: number; m: string; scope: string; cat: FillCat }>;
  settings: { cat: AnyCat; scope: string; theme: Theme; mode: 'world' | 'states'; a3: string; scat: StateCat; wlevel: WLevel };
  /** Fill the states (v0.38.0): one map per country and category ("MEX:capitals"), each state's stars. */
  states: Record<string, Record<string, number>>;
  /** The country of the day: stars out of the most, a mark per state, which country and category. */
  stateDailies: Record<string, { s: number; n: number; m: string; a3: string; cat: StateCat }>;
  /** Add-ons' sets (v0.58.0): "pack/set" → each target's stars, by its key ("POL|chopin"; see fill/packs.ts). The
   *  add-on's own progress keeps each country's best, for its achievements. */
  packs: Record<string, Record<string, number>>;
}

const fresh = (): FillState => ({
  maps: { countries: {}, capitals: {}, flags: {}, people: {}, area: {}, clues: {}, languages: {} },
  dailies: {},
  settings: { cat: 'countries', scope: 'r:South America', theme: 'all', mode: 'world', a3: 'MEX', scat: 'names', wlevel: 'easy' },
  states: {},
  stateDailies: {},
  packs: {},
});

let cache: FillState | null = null;
export function fillState(): FillState {
  if (cache) return cache;
  const f = fresh();
  try {
    const s = JSON.parse(localStorage.getItem(FILL_KEY) || '{}') as Partial<FillState>;
    cache = { ...f, ...s, maps: { ...f.maps, ...s.maps }, settings: { ...f.settings, ...s.settings }, dailies: { ...s.dailies }, states: { ...s.states }, stateDailies: { ...s.stateDailies }, packs: { ...s.packs } };
  } catch { cache = f; }
  return cache!;
}
export function saveFill() { try { localStorage.setItem(FILL_KEY, JSON.stringify(fillState())); } catch { /* private mode: kept for this visit */ } }
/** A category's map (made empty the first time). */
export function fillMap(cat: AnyCat): Record<string, number> { const m = fillState().maps as Record<string, Record<string, number>>; return (m[cat] ??= {}); }
/** Start one category's map again. */
export function resetFillMap(cat: AnyCat) { (fillState().maps as Record<string, Record<string, number>>)[cat] = {}; saveFill(); }
/** Forget everything (Settings → Reset progress); the choices stay. */
export function resetFill() { const s = fillState().settings; cache = { ...fresh(), settings: s }; saveFill(); }
/** For a backup brought back from another device. */
export function reloadFill() { cache = null; }
