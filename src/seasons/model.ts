// How the seasons work (v0.81.0): what the panel and the globe's Seasons filter share. The moment (a Julian Day: its
// place in the year, and its time of day when the Sun is drawn at the clock), the tilt of the Earth's axis (the
// reader can change it to see what it does), what the globe colours, where the Sun is drawn, and the place chosen.
import { julianOf, sunYear, declination, subsolarLon, wrapLon, TILT, type SunYear } from './sun';

export type Show = 'seasons' | 'sun' | 'temp';
/** The Sun beside the globe (as in the books: half of it lit, the line between day and night down the middle), or
 *  where it really is at the moment's time of day. */
export type SunMode = 'side' | 'clock';

export interface Place { lon: number; lat: number; label: string }

export const model = {
  jd: julianOf(Date.now()),
  /** Following today (false once the reader moves the date or plays the year). */
  live: true,
  tilt: TILT,
  show: 'seasons' as Show,
  sun: 'side' as SunMode,
  place: null as Place | null,
  /** Called when anything above changes (the panel redraws, the filter's legend too). */
  listeners: new Set<() => void>(),
};

export function changed() { for (const f of model.listeners) f(); }

/** The Sun now: the orbit, the latitude where it is overhead (for the tilt), and the longitude it is drawn over. */
export function sunNow(viewLon: number): SunYear & { dec: number; lon: number } {
  const y = sunYear(model.jd);
  const dec = declination(y.L, model.tilt);
  // Beside the globe: the Sun a quarter of the way round from the middle of the view, to the east (on the right, clear
  // of the panel), so the line between day and night runs down the middle of the globe.
  const lon = model.sun === 'side' ? wrapLon(viewLon + 90) : subsolarLon(model.jd, y.L, model.tilt);
  return { ...y, dec, lon };
}

/** The day of the year (0 on 1 January, UTC) and the year, of the moment. */
export function dayOfYear(jd = model.jd): { year: number; day: number; days: number } {
  const d = new Date((jd - 2440587.5) * 86400000);
  const year = d.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const days = (Date.UTC(year + 1, 0, 1) - start) / 86400000;
  return { year, day: (d.getTime() - start) / 86400000, days };
}

/** Whether the tilt is the Earth's own (the temperatures are only the real Earth's). */
export const realTilt = () => Math.abs(model.tilt - TILT) < 0.05;
