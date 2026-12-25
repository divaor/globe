// The Time machine's extras (v0.67.0): the year you were born (kept in this browser only), and the sky of a date: this
// night in another year, as Tonight's sky's view shows it, with the star nearest the north pole of the time.
import { L, fmtNumber } from '../app/i18n';
import { julian, precession } from '../sky/astro';
import { astro, thisYear } from './when';

const KEY = 'atlas-born';
/** The year the reader was born, if they gave it (1900 to this year). */
export function bornYear(): number | null {
  try { const v = Number(localStorage.getItem(KEY)); return Number.isInteger(v) && v >= 1900 && v <= thisYear() ? v : null; } catch { return null; }
}
export function keepBorn(y: number | null) {
  try { if (y == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, String(y)); } catch { /* not kept */ }
}

/** The sky goes back to 3000 BC: the planets' orbits hold from 3000 BC to AD 3000. */
export const SKY_FROM = -3000;
export const skyReaches = (y: number | null | undefined) => y != null && y >= SKY_FROM && y <= thisYear();

/** This night at 10 pm (local mean time at a longitude) in another year, as a Julian day: the same hour, the same season. */
export function nightOf(y: number, lon: number, now = new Date()): number {
  const base = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 22) - (lon / 15) * 3600000;
  const days = Math.round((astro(y) - astro(now.getUTCFullYear())) * 365.2422);
  return julian(new Date(base)) + days;
}

/** Bright stars that have been near the north pole of the sky in the last 5,000 years: name, Hipparcos number, RA and
 *  Dec (J2000, °). */
const POLE_STARS: [string, number, number, number][] = [
  ['Polaris', 11767, 37.9546, 89.2641],
  ['Kochab', 72607, 222.6764, 74.1555],
  ['Pherkad', 75097, 230.1822, 71.834],
  ['Thuban', 68756, 211.0973, 64.3759],
];

/** The bright star nearest the north pole of the sky in a year, and how far from it (°). */
export function poleStar(y: number): { name: string; hip: number; deg: number } {
  const P = precession(julian(new Date(Date.UTC(2000, 0, 1, 12))) + (astro(y) - 2000) * 365.25);
  // The pole of the date in J2000: the third row of the precession matrix.
  const pole = [P[6], P[7], P[8]];
  let best = { name: '', hip: 0, deg: 180 };
  for (const [name, hip, ra, dec] of POLE_STARS) {
    const r = (ra * Math.PI) / 180, d = (dec * Math.PI) / 180;
    const v = [Math.cos(d) * Math.cos(r), Math.cos(d) * Math.sin(r), Math.sin(d)];
    const deg = (Math.acos(Math.max(-1, Math.min(1, v[0] * pole[0] + v[1] * pole[1] + v[2] * pole[2]))) * 180) / Math.PI;
    if (deg < best.deg) best = { name, hip, deg };
  }
  return best;
}

/** "Thuban, 1.6° from the pole" or "None: the nearest, Kochab, was 7° away". */
export function poleText(y: number): string {
  const p = poleStar(y);
  const deg = fmtNumber(p.deg, p.deg < 3 ? 1 : 0);
  return p.deg < 5 ? L('{0}, {1}° from the pole', '{0}, a {1}° del polo', p.name, deg) : L('None: the nearest bright one, {0}, was {1}° away', 'Ninguna: la brillante más cercana, {0}, estaba a {1}°', p.name, deg);
}
