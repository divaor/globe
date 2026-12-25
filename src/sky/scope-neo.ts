// Close approaches (v0.61.0): asteroids passing near the Earth, from NASA JPL (public/data/sky/neo.json, built by
// scripts/data/sky/build-neo.mjs). Each comes with its place and velocity seen from the Earth's centre at closest
// approach; from them the flyby is a hyperbola round the Earth (two bodies: the Earth's pull bends a close one, as for
// Apophis in 2029), good for a few days either side (the Sun's pull, left out, moves it by under a percent then:
// scripts/test/scope.mjs checks it against JPL Horizons). Its brightness by the H–G system, its size from H, its path
// across the sky from a place. Plain arithmetic, no page: tested in Node.
import type { V3 } from './astro';
import { sunDir, zenithJ2000, altAzAt } from './tonight-astro';

/** One close approach, as in neo.json. */
export interface Approach {
  id: string; name: string;
  /** The moment of closest approach (Julian Day, TDB), the distance (au; nominal, and its 3-sigma range). */
  jd: number; au: number; auMin: number; auMax: number;
  /** Speed relative to the Earth (km/s), absolute magnitude, measured diameter (km) if any, the moment's uncertainty. */
  v: number; h: number; km?: number; sig: string;
  /** Seen from the Earth's centre at closest approach: place (km) and velocity (km/s), ICRF (J2000). */
  r: V3; vel: V3;
}

export const AU_KM = 149597870.7;
/** The Moon's mean distance (km): "lunar distances". */
export const LD_KM = 384400;
const MU = 398600.4418; // the Earth's GM, km³/s²
const EARTH_KM = 6378.137;
/** TDB − UTC, near enough for these years (seconds). */
const TDB_UTC = 69.184;
/** A JD in UTC (the app's clock) from JPL's TDB, and back. */
export const utc = (jdTdb: number) => jdTdb - TDB_UTC / 86400;
export const tdb = (jdUtc: number) => jdUtc + TDB_UTC / 86400;

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3) => Math.sqrt(dot(a, a));

function stumpff(psi: number): [number, number] {
  if (psi > 1e-6) { const s = Math.sqrt(psi); return [(1 - Math.cos(s)) / psi, (s - Math.sin(s)) / (s * s * s)]; }
  if (psi < -1e-6) { const s = Math.sqrt(-psi); return [(1 - Math.cosh(s)) / psi, (Math.sinh(s) - s) / (s * s * s)]; }
  return [1 / 2, 1 / 6];
}

/**
 * Where a body moving freely round the Earth is `dt` seconds after it was at r0 with velocity v0 (km, km/s): Kepler's
 * problem in universal variables (any orbit: a flyby's hyperbola, or an ellipse).
 */
export function kepler(r0: V3, v0: V3, dt: number): { r: V3; v: V3 } {
  if (dt === 0) return { r: [...r0] as V3, v: [...v0] as V3 };
  const sm = Math.sqrt(MU), r0m = len(r0), v0m = len(v0);
  const alpha = 2 / r0m - (v0m * v0m) / MU, s0 = dot(r0, v0) / sm;
  let x: number;
  if (alpha > 1e-9) x = sm * dt * alpha;
  else if (alpha < -1e-9) {
    const a = 1 / alpha, sgn = Math.sign(dt);
    x = sgn * Math.sqrt(-a) * Math.log((-2 * MU * alpha * dt) / (dot(r0, v0) + sgn * Math.sqrt(-MU * a) * (1 - r0m * alpha)));
  } else x = sm * dt / r0m;
  let c2 = 0.5, c3 = 1 / 6, psi = 0, r = r0m;
  for (let k = 0; k < 60; k++) {
    psi = x * x * alpha;
    [c2, c3] = stumpff(psi);
    r = x * x * c2 + s0 * x * (1 - psi * c3) + r0m * (1 - psi * c2);
    const dx = (sm * dt - x * x * x * c3 - s0 * x * x * c2 - r0m * x * (1 - psi * c3)) / r;
    x += dx;
    if (Math.abs(dx) < 1e-9 * Math.max(1, Math.abs(x))) break;
  }
  psi = x * x * alpha; [c2, c3] = stumpff(psi);
  r = x * x * c2 + s0 * x * (1 - psi * c3) + r0m * (1 - psi * c2);
  const f = 1 - (x * x / r0m) * c2, g = dt - (x * x * x / sm) * c3;
  const fd = (sm / (r * r0m)) * x * (psi * c3 - 1), gd = 1 - (x * x / r) * c2;
  return { r: [0, 1, 2].map((k) => f * r0[k] + g * v0[k]) as V3, v: [0, 1, 2].map((k) => fd * r0[k] + gd * v0[k]) as V3 };
}

/** Where the asteroid is seen from the Earth's centre at a moment (JD, UTC): km, ICRF. */
export function geoAt(a: Approach, jdUtc: number): V3 {
  return kepler(a.r, a.vel, (tdb(jdUtc) - a.jd) * 86400).r;
}

/** Its path from the Earth's centre between two moments (JD, UTC), closer together near closest approach. */
export function path(a: Approach, from: number, to: number, n = 160): { jd: number; r: V3 }[] {
  const ca = utc(a.jd), out: { jd: number; r: V3 }[] = [];
  for (let k = 0; k <= n; k++) {
    // Evenly in an angle, so the points crowd round the closest approach where the path bends.
    const u = -1 + (2 * k) / n, t = Math.sign(u) * Math.abs(u) ** 2;
    const jd = t < 0 ? ca + t * (ca - from) : ca + t * (to - ca);
    if (jd < from - 1e-9 || jd > to + 1e-9) continue;
    out.push({ jd, r: geoAt(a, jd) });
  }
  return out;
}

/** Its size (km): measured, else from H for a dark to a bright surface (albedo 0.05–0.25). */
export function sizeOf(a: Approach): { min: number; max: number; known: boolean } {
  if (a.km) return { min: a.km, max: a.km, known: true };
  return { min: (1329 / Math.sqrt(0.25)) * 10 ** (-a.h / 5), max: (1329 / Math.sqrt(0.05)) * 10 ** (-a.h / 5), known: false };
}

/**
 * How bright it looks (magnitude) with the Sun in a direction (unit vector from the Earth, J2000) at a distance (au):
 * the H–G system with G = 0.15, from its distances to the Sun and to us and the phase angle.
 */
export function magnitude(a: Approach, geo: V3, sunDir: V3, sunAu: number): number {
  const p: V3 = [geo[0] / AU_KM, geo[1] / AU_KM, geo[2] / AU_KM];
  const toSun: V3 = [sunDir[0] * sunAu - p[0], sunDir[1] * sunAu - p[1], sunDir[2] * sunAu - p[2]];
  const r = len(toSun), d = len(p);
  const cosA = Math.max(-1, Math.min(1, dot(toSun, [-p[0], -p[1], -p[2]]) / (r * d)));
  const t = Math.tan(Math.acos(cosA) / 2), G = 0.15;
  const phi = (1 - G) * Math.exp(-3.33 * t ** 0.63) + G * Math.exp(-1.87 * t ** 1.22);
  return a.h + 5 * Math.log10(r * d) - 2.5 * Math.log10(Math.max(1e-9, phi));
}

/** Seen from a place: the direction (J2000 unit vector) of a geocentric position, the observer `up` (zenith, J2000)
 *  being EARTH_KM out from the centre — close asteroids shift by degrees between places. */
export function fromPlace(geo: V3, zenith: V3): { dir: V3; km: number } {
  const t: V3 = [geo[0] - zenith[0] * EARTH_KM, geo[1] - zenith[1] * EARTH_KM, geo[2] - zenith[2] * EARTH_KM];
  const km = len(t);
  return { dir: [t[0] / km, t[1] / km, t[2] / km], km };
}

/** Its short name: "Apophis" for "99942 Apophis (2004 MN4)", "1993 EA" for "5693 (1993 EA)", else as it is. */
export function neoName(a: { name: string }): string {
  const m = /^\d+\s+(.*?)\s*\((.+)\)$/.exec(a.name);
  return m ? m[1] || m[2] : a.name;
}

/** Seen from a place: the best moment in the dark (the Sun 12° or more below the horizon, the asteroid 15° or more up),
 *  how high and which way then, how bright, how far, and what it takes to see it. */
export interface Seen { jd: number; alt: number; az: number; mag: number; km: number; with: ReturnType<typeof seenWith> }

/**
 * When an approach is best seen from a place (lon, lat in degrees): the brightest moment in the dark within `days`
 * either side of closest approach, sampled closer together near it (a close one crosses the sky in hours). Null when it
 * is never up in the dark there; `with` 'none' when it is up but too faint.
 */
export function seenFrom(a: Approach, lon: number, lat: number, days = 3, n = 120): Seen | null {
  const ca = utc(a.jd);
  let best: Seen | null = null;
  for (let k = -n; k <= n; k++) {
    const u = k / n, jd = ca + Math.sign(u) * u * u * days;
    const geo = geoAt(a, jd);
    const sun = sunDir(jd);
    if (altAzAt(sun.dir, jd, lon, lat)[0] > -12) continue;
    const here = fromPlace(geo, zenithJ2000(jd, lon, lat));
    const [alt, az] = altAzAt(here.dir, jd, lon, lat);
    if (alt < 15) continue;
    const mag = magnitude(a, geo, sun.dir, sun.au) + 5 * Math.log10(here.km / Math.hypot(...geo));
    if (!best || mag < best.mag) best = { jd, alt, az, mag, km: here.km, with: seenWith(mag) };
  }
  return best;
}

/** What it takes to see it at a magnitude: the eye (dark sky), binoculars, a small telescope, a big one, or none. */
export function seenWith(mag: number): 'eye' | 'binoculars' | 'telescope' | 'big' | 'none' {
  return mag <= 5.5 ? 'eye' : mag <= 9 ? 'binoculars' : mag <= 13 ? 'telescope' : mag <= 15.5 ? 'big' : 'none';
}
