// What the filters need to follow the Time machine's date (v0.65.0). A filter that knows dates sets LayerDef.then and
// reads the date the map shows with LC.when() (or rc.when while drawing): null is today, else a historical year
// (negative BC, fractions in the deep past; then/when.ts). These helpers keep every filter saying it the same way.
import { L, Lc, fmtNumber } from '../app/i18n';
import { LC } from '../layers/context';
import { partsOf, bucketOf, agoOf, thisYear, ageOf } from './when';
import type { LayerDef } from '../layers/types';

/** A date in words: "Today", "1492", "500 BC", "21,000 years ago", "66 million years ago". */
export function dateText(y: number | null): string {
  const p = partsOf(y);
  switch (p.k) {
    case 'today': return L('Today', 'Hoy');
    case 'ad': return p.n < 100 ? L('AD {0}', '{0} d. C.', p.n) : String(p.n);
    case 'bc': return L('{0} BC', '{0} a. C.', p.n < 10000 ? String(p.n) : fmtNumber(p.n)); // years have no thousands mark: 1500 BC
    case 'ka': return L('{0} years ago', 'hace {0} años', fmtNumber(p.n));
    case 'ma': return Lc('in a sentence', '{0} million years ago', 'hace {0} millones de años', fmtNumber(p.n, p.n < 10 ? 1 : 0));
    case 'ga': return Lc('in a sentence', '{0} billion years ago', 'hace {0} mil millones de años', fmtNumber(p.n, Number.isInteger(p.n * 10) ? 1 : 2));
  }
}

/** The date on its own (a title, a button): "Hace 66 millones de años", not "hace…". */
export function dateTitle(y: number | null): string {
  const t = dateText(y);
  return t.charAt(0).toLocaleUpperCase() + t.slice(1);
}

/**
 * Where a place of today was at the date, for a filter's dots: itself in the last few million years; in the deep past
 * carried by its plate (Deep time's model), or null when it was on none of them or the model is still loading. The
 * Time machine fills this in (then/machine.ts).
 */
export const thenPlace: { at: (lon: number, lat: number) => [number, number] | null } = { at: (lon, lat) => [lon, lat] };

/**
 * Filters with a card of their own for a place at the date (Life in the past): each opens it and returns true, or false
 * when it is off or knows nothing of that place then. The Time machine asks them before showing its own (openPlace).
 */
export const placeCards: ((lon: number, lat: number) => boolean)[] = [];

/**
 * What a filter shows at the date the map shows (v0.66.0), for the marks in the Filters panel and the chips: its data
 * of the date ('then'), today's ('today'), or nothing, because its data starts later ('early') or because before the
 * ice ages a filter that knows no dates is not drawn ('none'). Null today, and for tools (Compare two filters).
 */
export type DateStatus = 'then' | 'today' | 'early' | 'none';
export function dateStatus(def: Pick<LayerDef, 'then' | 'id' | 'featured'>, y: number | null = LC.when()): DateStatus | null {
  // A tool that works with the other filters (Compare two filters) shows what they show.
  if (y == null || def.featured) return null;
  if (def.then) return def.then.from != null && y < def.then.from ? 'early' : 'then';
  return ageOf(y) === 'deep' ? 'none' : 'today';
}

/** The date the map shows (null: today). */
export const thenYear = (): number | null => LC.when();

/** A short key for a filter's cache: the same for dates that show the same thing (whole years, rounded ages). */
export const thenKey = (y: number | null = LC.when()): string => bucketOf(y);

/**
 * Whether something that began in `year` (a historical year; null or undefined when unknown) is there at the date.
 * Today everything is; at a past date only what began by then, and nothing whose start is unknown.
 */
export function begunBy(year: number | null | undefined, y: number | null = LC.when()): boolean {
  if (y == null) return true;
  return year != null && Number.isFinite(year) && year <= y;
}

/** Whether something that lasted from `from` to `to` (null `to`: still there) was there at the date. */
export function aliveAt(from: number | null | undefined, to: number | null | undefined, y: number | null = LC.when()): boolean {
  if (y == null) return to == null;
  return begunBy(from, y) && (to == null || to >= y);
}

/**
 * How near in time counts as "then" for an event (an eruption, a quake, a wreck): a year for the last two centuries,
 * a decade back to AD 1, half a century to 10,000 BC, and a fiftieth of the time ago before.
 */
export function windowOf(y: number, now = thisYear()): number {
  if (y >= 1800) return 1;
  if (y >= 1) return 10;
  if (y >= -10000) return 50;
  return agoOf(y, now) / 50;
}

/** Whether an event from `from` to `to` (null `to`: a moment) happened at the date, give or take windowOf. */
export function happeningAt(from: number, to: number | null | undefined, y: number | null = LC.when()): boolean {
  if (y == null) return false;
  const w = windowOf(y);
  return from <= y + w && (to ?? from) >= y - w;
}
