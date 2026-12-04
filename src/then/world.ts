// The world's numbers at a date (v0.65.0): people, CO₂, temperature and sea level from public/data/then/world.json,
// which border map and which ice-sheet outlines a date shows. No page needed (scripts/test/then.mjs).
// The data's time axis is the astronomical year (0 = 1 BC); dates here are historical years (when.ts).
import { astro, agoOf, thisYear } from './when';

export type Pt = [number, number];
export interface WorldData {
  about?: string;
  /** People in the world. */
  pop: Pt[];
  /** CO₂ in the air, ppm. */
  co2: Pt[];
  /** Global temperature against 1850–1900, °C. */
  temp: Pt[];
  /** Sea level against today, m. */
  sea: Pt[];
  tempNote?: [number, number, string][];
}
export type SeriesId = 'pop' | 'co2' | 'temp' | 'sea';

/**
 * A series at a date: between its points on a straight line (population on a curve: it grows by a share each year),
 * the last value after its end, nothing before its start.
 */
export function seriesAt(w: Partial<Record<SeriesId, Pt[]>>, id: SeriesId, y: number): number | null {
  const pts = w[id];
  if (!pts?.length) return null;
  const x = astro(y);
  if (x < pts[0][0]) return null;
  if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  let lo = 0, hi = pts.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][0] <= x) lo = m; else hi = m; }
  const [x0, v0] = pts[lo], [x1, v1] = pts[hi];
  const f = x1 === x0 ? 0 : (x - x0) / (x1 - x0);
  if (id === 'pop' && v0 > 0 && v1 > 0) return v0 * (v1 / v0) ** f;
  return v0 + (v1 - v0) * f;
}

/** The oldest date a series reaches (a historical year), or null. */
export function seriesStart(w: Partial<Record<SeriesId, Pt[]>>, id: SeriesId): number | null {
  const p = w[id]?.[0];
  return p ? (p[0] > 0 ? p[0] : p[0] - 1) : null;
}

// ---- Which border map ---------------------------------------------------------------------------------------------------

/** The oldest map (123,000 BC: Neanderthals and other humans) stands for this stretch of the past, in years ago. */
export const OLD_HUMANS: [number, number] = [300e3, 45e3];

/**
 * The border map a date shows: the newest one at or before it, from 10,000 BC; the map of 123,000 BC for the time of
 * the other humans (300,000 to 45,000 years ago); none otherwise (null). `years` oldest first.
 */
export function mapYearFor(years: number[], y: number | null, now = thisYear()): number | null {
  if (y == null || !years.length) return null;
  if (y >= -10000) {
    let best: number | null = null;
    for (const m of years) if (m <= y && m >= -10000) best = m;
    return best ?? years.find((m) => m >= -10000) ?? null;
  }
  const a = agoOf(y, now);
  if (a <= OLD_HUMANS[0] && a >= OLD_HUMANS[1]) return years.find((m) => m < -10000) ?? null;
  return null;
}

// ---- Ice sheets -------------------------------------------------------------------------------------------------------

export interface IceSlice { id: string; region: string; ka: number; x: number }

/**
 * The ice outlines a date shows, one per region at most. Within the slices' time (the last ice age's maximum to
 * today), each region's newest slice at or before the date (the youngest: for a thousand years, or to today when it is
 * today's ice); before the oldest slice, the slice whose sea level was
 * nearest the date's (an earlier ice age, roughly the same size), only when the sea was at least 30 m lower.
 */
export function iceFor(slices: IceSlice[], w: Partial<Record<SeriesId, Pt[]>> | null, y: number | null): IceSlice[] {
  if (y == null) return [];
  const x = astro(y);
  const out: IceSlice[] = [];
  const regions = [...new Set(slices.map((s) => s.region))];
  for (const r of regions) {
    const mine = slices.filter((s) => s.region === r).sort((a, b) => a.x - b.x);
    if (!mine.length) continue;
    if (x >= mine[0].x) {
      let best: IceSlice | null = null;
      for (const s of mine) if (s.x <= x) best = s;
      // A region's youngest slice holds for a thousand years after it; when it is under two thousand years old it is
      // today's ice (Greenland's) and holds to today.
      const last = mine[mine.length - 1];
      if (best && (best !== last || last.ka < 2 || x - last.x < 1000)) out.push(best);
      continue;
    }
    const sea = w ? seriesAt(w, 'sea', y) : null;
    if (sea == null || sea > -30) continue;
    let best: IceSlice | null = null, bd = Infinity;
    for (const s of mine) {
      const sv = w ? seriesAt(w, 'sea', s.x > 0 ? s.x : s.x - 1) : null;
      if (sv == null) continue;
      const d = Math.abs(sv - sea);
      if (d < bd) { bd = d; best = s; }
    }
    if (best) out.push(best);
  }
  return out;
}

// ---- Numbers in words ----------------------------------------------------------------------------------------------------

/** How many times more (or a share as much) a value is today than at the date: "19×", "×0.5". */
export function timesSince(then: number | null, now: number | null): number | null {
  if (then == null || now == null || then <= 0) return null;
  return now / then;
}

/** People per country (then/population.json): `years` astronomical, values per year (null: none). */
export interface PopThen { years: number[]; c: Record<string, (number | null)[]> }

/**
 * The people in each country at a historical year, between the data's years on a curve (the same share a year). Before
 * a country's first number: nothing; after the last year: its numbers.
 */
export function populationIn(d: PopThen, y: number): Record<string, number | null> {
  const x = astro(y), ys = d.years;
  let i = ys.findIndex((v) => v > x);
  if (i < 0) i = ys.length;
  const out: Record<string, number | null> = {};
  for (const [id, vals] of Object.entries(d.c)) {
    const a = i > 0 ? vals[i - 1] : null, b = i < ys.length ? vals[i] : null;
    if (a == null) { out[id] = null; continue; }
    if (i >= ys.length) { out[id] = a; continue; }
    if (b == null) { out[id] = null; continue; }
    const f = (x - ys[i - 1]) / (ys[i] - ys[i - 1]);
    out[id] = a > 0 && b > 0 ? a * (b / a) ** f : a + (b - a) * f;
  }
  return out;
}
