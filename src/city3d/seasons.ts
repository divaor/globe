// The farming year round the 3D city (Phase 4, step 4, docs/pompeii-3d-plan.md): five days of one year, each with its own Sun
// and its own work in the fields. The day the town was made for (the 15 October of cities.ts) is one of them. Plain numbers:
// scripts/data/city3d/light.mjs works out the town's light for the other four from here, and the app picks one.
//
// What was done when: Columella's farm calendar (On Agriculture 11.2) and the farmers' almanacs cut in stone (CIL VI 2305 and
// 2306), for the mild coast of Campania. All five days are before the eruption, in the same year.

// @ts-expect-error TS5097: Node reads this file as it is (light.mjs), and there an import needs its ending.
import { PX, REACH, TURN, cropCode, field } from './fields.ts';
// @ts-expect-error TS5097
import { chance } from './site.ts';

export type DateId = 'january' | 'april' | 'july' | 'september' | 'october';
export interface FarmDate {
  id: DateId; month: number; day: number;
  /** The hours the Sun's light thrown back by the town is worked out for (local mean time), from soon after sunrise till
   * shortly before sunset. October's are in light.json itself. */
  hours: number[];
}
/** In the order of the year. */
export const DATES: FarmDate[] = [
  { id: 'january', month: 1, day: 15, hours: [8, 9, 10, 11, 12, 13, 14, 15, 16] },
  { id: 'april', month: 4, day: 15, hours: [6, 7, 8, 9, 10.5, 12, 13.5, 15, 16, 17, 18] },
  { id: 'july', month: 7, day: 5, hours: [5, 6, 7, 8, 9, 10.5, 12, 13.5, 15, 16, 17, 18, 19] },
  { id: 'september', month: 9, day: 25, hours: [6.5, 7.5, 8.5, 9.5, 10.5, 11.75, 13, 14, 15, 16, 17] },
  { id: 'october', month: 10, day: 15, hours: [] },
];
/** The day the town's people, its shops and its lamps are worked out for. */
export const USUAL: DateId = 'october';

/** The file of the Sun's bounced light on one of the other dates, in a time and at an hour. */
export const sunFile = (time: 'then' | 'now', date: DateId, hour: number) => `sun-${time}-${date === USUAL ? String(hour).padStart(2, '0') : `${date}-${String(Math.round(hour * 100)).padStart(4, '0')}`}.jpg`;

export interface Daylight { rise: number; set: number }
/** An hour of a day as the people of the usual day would have it, and back. The Romans parted the daylight into twelve hours
 * whatever its length, so that all of a town's day stretches in summer and shrinks in winter; before sunrise it is counted
 * back from there, and after sunset what is left of the evening is shared out. */
export function townHour(h: number, day: Daylight, usual: Daylight): number {
  if (h <= day.rise) return h + usual.rise - day.rise;
  if (h >= day.set) return usual.set + ((h - day.set) * (24 - usual.set)) / (24 - day.set);
  return usual.rise + ((h - day.rise) * (usual.set - usual.rise)) / (day.set - day.rise);
}
export const dayHour = (h: number, day: Daylight, usual: Daylight) => townHour(h, usual, day);

// ================================================================== the fields
const STUBBLE = cropCode('stubble'), PLOUGHED = cropCode('ploughed'), WHEAT = cropCode('wheat'), FALLOW = cropCode('fallow');
type Field = ReturnType<typeof field>;
/** How far along a field of grain the reapers have come on 5 July (m; 0: not begun, its length: done). */
export function reaped(f: Pick<Field, 'id' | 'long'>): number {
  const c = chance(f.id[0], f.id[1], 19);
  return c < 0.3 ? f.long : c < 0.75 ? f.long * (0.2 + 1.2 * (c - 0.3)) : 0;
}
/** What is on a square of the map of the crops, which is October's (`code`), on another date. A field that lies in stubble in
 * October had its grain sown the autumn before; one that is ploughed then had lain fallow, and was broken up in spring. */
export function cropOn(date: DateId, code: number, x: number, z: number): number {
  if (code !== STUBBLE && code !== PLOUGHED) return code;
  if (date === 'october' || date === 'september') return code;
  if (date === 'january') return code === STUBBLE ? WHEAT : FALLOW;
  const f = field(x, z);
  if (date === 'april') return code === STUBBLE ? WHEAT : chance(f.id[0], f.id[1], 20) < 0.5 ? PLOUGHED : FALLOW;
  return code === PLOUGHED || f.iv < reaped(f) ? code : WHEAT;
}
/** The whole map on a date, a few rows at a time (it has four million squares). */
export function* cropsOn(date: DateId, map: Uint8Array): Generator<void, Uint8Array> {
  if (date === 'october' || date === 'september') return map;
  const out = map.slice(), M = (2 * REACH) / PX;
  for (let j = 0; j < PX; j++) {
    const z = -REACH + (j + 0.5) * M;
    for (let i = 0; i < PX; i++) { const c = map[j * PX + i]; if (c === STUBBLE || c === PLOUGHED) out[j * PX + i] = cropOn(date, c, -REACH + (i + 0.5) * M, z); }
    if (j % 64 === 63) yield;
  }
  return out;
}

type RGB = [number, number, number];
/** The ground's colours on a date, in linear light: what grain, resting land, pasture and stubble look like from afar (and how
 * much of that covers the map's own colour, October's), what the earth between the vines and under the trees is multiplied
 * by, the rows of vines seen from far off, and all the land beyond the fields. */
export interface Soil { wheat: [...RGB, number]; fallow: [...RGB, number]; pasture: [...RGB, number]; stubble: [...RGB, number]; earth: RGB; vines: RGB; land: RGB }
export const SOIL: Record<DateId, Soil> = {
  january: { wheat: [0.098, 0.118, 0.034, 0.8], fallow: [0.12, 0.128, 0.05, 0.85], pasture: [0.125, 0.165, 0.045, 0.8], stubble: [0, 0, 0, 0], earth: [0.8, 0.84, 0.86], vines: [0.72, 0.7, 0.72], land: [0.82, 0.9, 0.86] },
  april: { wheat: [0.078, 0.148, 0.026, 0.92], fallow: [0.12, 0.165, 0.045, 0.85], pasture: [0.11, 0.19, 0.036, 0.85], stubble: [0, 0, 0, 0], earth: [0.84, 0.98, 0.8], vines: [0.72, 0.95, 0.5], land: [0.76, 1.02, 0.74] },
  july: { wheat: [0.43, 0.3, 0.1, 0.92], fallow: [0.25, 0.2, 0.08, 0.7], pasture: [0.27, 0.22, 0.085, 0.8], stubble: [0.46, 0.35, 0.14, 0.75], earth: [1.12, 1.04, 0.94], vines: [0.48, 0.84, 0.34], land: [1.1, 1.02, 0.84] },
  september: { wheat: [0, 0, 0, 0], fallow: [0, 0, 0, 0], pasture: [0.23, 0.2, 0.078, 0.7], stubble: [0, 0, 0, 0], earth: [1.06, 1.02, 0.95], vines: [0.55, 0.82, 0.38], land: [1.07, 1.01, 0.88] },
  october: { wheat: [0, 0, 0, 0], fallow: [0, 0, 0, 0], pasture: [0, 0, 0, 0], stubble: [0, 0, 0, 0], earth: [1, 1, 1], vines: [0.62, 0.8, 0.42], land: [1, 1, 1] },
};
/** The way the fields lie, for those who work along their rows (radians). */
export const LIE = TURN;
