// The telescope's sums (v0.60.0): where to point (altitude and azimuth with the air's bending, right ascension and
// declination of the day, hour angle), when something rises, crosses the meridian and sets; what a telescope and its
// eyepieces give (magnification, the real field, the exit pupil, the faintest star) and how hard an object will be;
// which way the view is turned in a finder or an eyepiece; a star-hop from a bright star to the target; and which
// craters and mountains stand on the Moon's line of sunrise or sunset tonight. Pure functions, checked by
// scripts/test/tonight.mjs.
import { precession, mul, horizon, altAz, vec, dot, cross, norm, RAD, type V3 } from './astro';

const SIDEREAL = 360.98564736629; // degrees of sidereal time a day
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const angleBetween = (a: V3, b: V3) => Math.acos(clamp(dot(a, b), -1, 1)) / RAD;

const pad2 = (n: number) => String(n).padStart(2, '0');
/** 18h 53m 35s */
export function fmtRA(deg: number): string {
  let s = Math.round(((((deg % 360) + 360) % 360) / 15) * 3600);
  if (s >= 86400) s -= 86400;
  return `${Math.floor(s / 3600)}h ${pad2(Math.floor((s % 3600) / 60))}m ${pad2(s % 60)}s`;
}
/** +33° 01′ 45″ */
export function fmtDec(deg: number): string {
  const s = Math.round(Math.abs(deg) * 3600);
  return `${deg < 0 ? '−' : '+'}${Math.floor(s / 3600)}° ${pad2(Math.floor((s % 3600) / 60))}′ ${pad2(s % 60)}″`;
}

/** Right ascension (0–360) and declination of a unit vector, degrees. */
export function raDec(v: V3): [number, number] {
  let ra = Math.atan2(v[1], v[0]) / RAD;
  if (ra < 0) ra += 360;
  return [ra, Math.asin(clamp(v[2], -1, 1)) / RAD];
}

/** How much the air lifts something seen at a true altitude (degrees; Sæmundsson, for 10 °C and 1010 hPa). */
export function refraction(alt: number): number {
  if (alt < -1.5) return 0;
  return 1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * RAD) / 60;
}

export interface Pointing {
  /** Where it looks to be (the air's bending added), degrees; azimuth from north through east. */
  alt: number; az: number; trueAlt: number;
  /** Right ascension and declination of the day (for setting circles) and of J2000 (charts, GoTo catalogues). */
  ra: number; dec: number; ra2000: number; dec2000: number;
  /** Hour angle in hours, −12 (east, rising) … 12 (west): 0 on the meridian. */
  ha: number;
}

/** Where to point at something fixed among the stars (a J2000 direction), from a place at a moment. */
export function pointing(v: V3, jd: number, lon: number, lat: number): Pointing {
  const d = mul(precession(jd), v);
  const hz = horizon(jd, lon, lat);
  const [alt, az] = altAz(d, hz);
  const [ra, dec] = raDec(d), [ra2000, dec2000] = raDec(v);
  let ha = (hz.lst - ra) / 15;
  ha = ((ha % 24) + 36) % 24 - 12;
  return { alt: alt + refraction(alt), trueAlt: alt, az, ra, dec, ra2000, dec2000, ha };
}

export interface Passage {
  /** The moment it crosses the meridian nearest to `jd`, and how high it is then (true altitude). */
  transit: number; transitAlt: number;
  /** When it rises above and sinks below `h0` around that transit (null when it never does). */
  rise: number | null; set: number | null;
  /** Always above `h0`, or never. */
  always: boolean; never: boolean;
}

/** When a fixed direction crosses the meridian and the altitude `h0` (−0.57°: rising and setting, the air's bending
 *  included; 20°: high enough for a telescope), around the moment `jd`. */
export function passage(v: V3, jd: number, lon: number, lat: number, h0 = -0.5667): Passage {
  const [ra, dec] = raDec(mul(precession(jd), v));
  const lst = horizon(jd, lon, lat).lst;
  let dh = ra - lst;
  dh = ((dh % 360) + 540) % 360 - 180; // −180 … 180: the transit nearest the moment
  const transit = jd + dh / SIDEREAL;
  const f = lat * RAD, de = dec * RAD;
  const transitAlt = 90 - Math.abs(lat - dec);
  const cosH = (Math.sin(h0 * RAD) - Math.sin(f) * Math.sin(de)) / (Math.cos(f) * Math.cos(de));
  if (cosH <= -1) return { transit, transitAlt, rise: null, set: null, always: true, never: false };
  if (cosH >= 1) return { transit, transitAlt, rise: null, set: null, always: false, never: true };
  const H = Math.acos(cosH) / RAD;
  return { transit, transitAlt, rise: transit - H / SIDEREAL, set: transit + H / SIDEREAL, always: false, never: false };
}

/** Altitude and azimuth every `stepMin` minutes from jd0 to jd1: a pointing table. */
export function track(v: V3, jd0: number, jd1: number, lon: number, lat: number, stepMin: number): { jd: number; alt: number; az: number }[] {
  const out: { jd: number; alt: number; az: number }[] = [];
  // On round minutes of the step (counted in whole minutes, so the clock never reads a minute early), a third of a
  // second past to be safe from rounding.
  const m0 = Math.ceil(((jd0 - 0.5) * 1440) / stepMin - 1e-6) * stepMin;
  for (let k = 0; out.length < 1500; k++) {
    const jd = (m0 + k * stepMin) / 1440 + 0.5 + 0.3 / 86400;
    if (jd > jd1 + 1e-9) break;
    const p = pointing(v, jd, lon, lat);
    out.push({ jd, alt: p.alt, az: p.az });
  }
  return out;
}

// ---- the telescope --------------------------------------------------------------------------------------------------

export type Optics = 'eye' | 'binoculars' | 'refractor' | 'newton' | 'sct';
export type Finder = 'none' | 'reddot' | 'telrad' | 'finder6x30' | 'finder8x50' | 'raci9x50';
export type Mount = 'altaz' | 'eq' | 'goto';
export type SkyDark = 'city' | 'suburb' | 'rural' | 'dark';
export interface Eyepiece { f: number; afov: number }
export interface Scope {
  name: string; optics: Optics;
  /** Aperture and focal length, mm (binoculars: each lens, and their magnification as one eyepiece). */
  aperture: number; focal: number;
  eyepieces: Eyepiece[]; barlow: number;
  finder: Finder; mount: Mount;
  /** A star diagonal (refractors and Schmidt-Cassegrains): the view is mirrored. */
  diagonal: boolean;
}

/** The faintest star the eye sees overhead on a moonless night, by the sky (scope-sky.ts works it out for any sky). */
export const NELM: Record<SkyDark, number> = { city: 4.2, suburb: 5.2, rural: 6.0, dark: 6.6 };

export const magnification = (s: Scope, e: Eyepiece, barlow = 1) => (s.optics === 'binoculars' ? e.f : (s.focal * barlow) / e.f);
/** The real field of view, degrees. */
export const trueField = (s: Scope, e: Eyepiece, barlow = 1) => e.afov / magnification(s, e, barlow);
export const exitPupil = (s: Scope, e: Eyepiece, barlow = 1) => s.aperture / magnification(s, e, barlow);
/** The most magnification worth using: twice the aperture in mm, and the air rarely allows more than 300. */
export const maxUseful = (s: Scope) => Math.min(2 * s.aperture, 300);

/** The faintest star a telescope shows (overhead, moonless): the eye's limit plus what the bigger lens gathers. */
export function starLimit(aperture: number, nelm: number): number {
  return Math.min(15.5, nelm + 5 * Math.log10(Math.max(7, aperture) / 7));
}

/** A finder's field (degrees) and faintest star; a red-dot or Telrad shows the naked-eye sky. */
export function finderSpec(f: Finder, nelm: number): { field: number; limit: number; rings?: number[] } {
  switch (f) {
    case 'finder6x30': return { field: 7, limit: starLimit(30, nelm) - 0.8 };
    case 'finder8x50': return { field: 5.5, limit: starLimit(50, nelm) - 0.8 };
    case 'raci9x50': return { field: 5, limit: starLimit(50, nelm) - 0.8 };
    case 'telrad': return { field: 10, limit: nelm - 0.3, rings: [0.5, 2, 4] };
    case 'reddot': return { field: 10, limit: nelm - 0.3, rings: [0.5] };
    default: return { field: 10, limit: nelm - 0.3 };
  }
}

/** How the view is turned: rot180 (upside down), mirror (left and right swapped). A Newtonian and a straight-through
 *  finder turn it upside down; a star diagonal mirrors it; binoculars and right-angle correct-image finders show it
 *  as the eye does. */
export function viewFlip(kind: 'eye' | 'finder' | 'eyepiece', s: Scope): { rot180: boolean; mirror: boolean } {
  if (kind === 'eye') return { rot180: false, mirror: false };
  if (kind === 'finder') return { rot180: s.finder === 'finder6x30' || s.finder === 'finder8x50', mirror: false };
  if (s.optics === 'eye' || s.optics === 'binoculars') return { rot180: false, mirror: false };
  if (s.optics === 'newton') return { rot180: true, mirror: false };
  return s.diagonal ? { rot180: false, mirror: true } : { rot180: true, mirror: false };
}

export type Reach = 'easy' | 'fair' | 'hard' | 'beyond';
export interface ObjLike { t: string; mag?: number; sz?: number[]; sb?: number }

/**
 * How hard an object is in an instrument (aperture in mm; 7 is the eye) under a sky (its naked-eye limit, made worse
 * by the Moon): its brightness against what the aperture reaches, less what its spread-out light costs (a galaxy's
 * size and surface brightness, a nebula's size; more under a bright sky). A rule of thumb, set against observers'
 * experience: M31 by eye in the country, M33 by eye only under a dark sky, M51 easy in a 200 mm, NGC 891 beyond an
 * 80 mm from a suburb.
 */
export function reach(o: ObjLike, aperture: number, nelm: number): Reach {
  if (o.mag == null) return o.t === 'dark' || o.t === 'nebula' ? (nelm >= 6 && aperture >= 50 ? 'hard' : 'beyond') : 'hard';
  const lim = starLimit(aperture, nelm);
  const city = clamp((6.7 - nelm) / 2.5, 0, 1); // 0 at a dark site, 1 in a city
  const maj = o.sz?.[0] ?? 0, min = o.sz?.[1] ?? maj;
  const D = Math.max(1, Math.sqrt(maj * min)); // the object's mean width, arcminutes
  let cost = 0;
  if (o.t === 'galaxy') cost = 0.7 * Math.log10(Math.min(D, 10 * (1 + 2 * city))) + Math.max(0, (o.sb ?? 23) - 23) * (0.5 + 0.5 * city);
  else if (o.t === 'nebula' || o.t === 'snr' || o.t === 'dark') cost = 0.3 * Math.log10(Math.min(D, 30)) + 0.6 * city;
  else if (o.t === 'planetary') cost = D > 3 ? 0.4 * Math.log10(D) + 0.5 * city : 0;
  else if (o.t === 'globular') cost = 0.5;
  const margin = lim - o.mag - cost;
  return margin >= 3 ? 'easy' : margin >= 1.3 ? 'fair' : margin >= -0.3 ? 'hard' : 'beyond';
}

/** The eyepiece that frames an object best: the most magnification whose field still holds it with room around
 *  (wide fields for big, faint things; more power for small bright ones), within what the telescope can use. */
export function bestEyepiece(s: Scope, o: ObjLike): { e: Eyepiece; mag: number; field: number; barlow: boolean } | null {
  const opts: { e: Eyepiece; mag: number; field: number; barlow: boolean }[] = [];
  for (const e of s.eyepieces) {
    for (const b of s.barlow > 1 && s.optics !== 'binoculars' ? [false, true] : [false]) {
      const m = magnification(s, e, b ? s.barlow : 1);
      if (m > maxUseful(s) * 1.05) continue;
      opts.push({ e, mag: m, field: trueField(s, e, b ? s.barlow : 1), barlow: b });
    }
  }
  if (!opts.length) return null;
  const size = (o.sz?.[0] ?? 2) / 60; // degrees
  // The field should be about two and a half times the object (small things: at least a tenth of a degree).
  const want = Math.max(size * 2.5, o.t === 'planetary' || o.t === 'star' ? 0.12 : 0.3);
  const fits = opts.filter((x) => x.field >= want).sort((a, b) => b.mag - a.mag);
  return fits[0] ?? opts.sort((a, b) => b.field - a.field)[0];
}

/** A filter that helps: a nebula's glow passes, the sky's light is cut. */
export function filterFor(o: { t: string; k?: string }): 'uhc' | 'oiii' | null {
  if (o.t === 'planetary') return 'oiii';
  if (o.t === 'snr') return 'oiii';
  if (o.t === 'nebula' && o.k !== 'reflection') return 'uhc';
  return null;
}

// ---- directions in the sky ------------------------------------------------------------------------------------------

/** From one point of the sky to another, as you see it facing the sky with the zenith up: the angle (degrees,
 *  counter-clockwise from "right") and the distance (degrees); and the way on the sky (0 north, 90 east). */
export function stepDir(a: V3, b: V3, zenith: V3, pole: V3 = [0, 0, 1]): { screen: number; dist: number; compass: number } {
  const t = norm([b[0] - dot(b, a) * a[0], b[1] - dot(b, a) * a[1], b[2] - dot(b, a) * a[2]]);
  let up: V3 = [zenith[0] - dot(zenith, a) * a[0], zenith[1] - dot(zenith, a) * a[1], zenith[2] - dot(zenith, a) * a[2]];
  if (Math.hypot(...up) < 1e-6) up = [pole[0] - dot(pole, a) * a[0], pole[1] - dot(pole, a) * a[1], pole[2] - dot(pole, a) * a[2]];
  up = norm(up);
  const right = cross(a, up);
  const north = norm([pole[0] - dot(pole, a) * a[0], pole[1] - dot(pole, a) * a[1], pole[2] - dot(pole, a) * a[2]]);
  const east = cross(north, a);
  let compass = Math.atan2(dot(t, east), dot(t, north)) / RAD;
  if (compass < 0) compass += 360;
  return { screen: Math.atan2(dot(t, up), dot(t, right)) / RAD, dist: angleBetween(a, b), compass };
}

export interface HopStar { v: V3; mag: number; i: number }

/**
 * A star-hop: from a bright star near the target, through stars the finder shows, a field at a time, to the target.
 * `stars` are the candidates (any order); `seen(v)`: can it be used now (above the horizon). Returns the stars'
 * indexes in `stars`, the bright start first; empty when there is no way.
 */
export function starHop(target: V3, stars: HopStar[], o: { hop: number; faintest: number; startMax?: number; reach?: number; seen?: (v: V3) => boolean }): number[] {
  const startMax = o.startMax ?? 3.2, reachDeg = o.reach ?? 35, seen = o.seen ?? (() => true);
  const near = stars.filter((s) => angleBetween(s.v, target) <= reachDeg && seen(s.v));
  // The start: a star the eye finds at once, as close as can be (a brighter one may be a little farther).
  const starts = near.filter((s) => s.mag <= startMax);
  if (!starts.length) return [];
  // Stars on the way: bright enough for the finder, not too far from the line between a start and the target.
  const nodes = near.filter((s) => s.mag <= o.faintest);
  let best: { path: number[]; cost: number } | null = null;
  for (const st of starts.sort((a, b) => angleBetween(a.v, target) + a.mag * 2 - (angleBetween(b.v, target) + b.mag * 2)).slice(0, 4)) {
    const d0 = angleBetween(st.v, target);
    const corridor = nodes.filter((s) => s === st || (angleBetween(s.v, target) < d0 + 2 && angleBetween(s.v, st.v) < d0 + 2));
    // Dijkstra over hops no longer than `hop` degrees; each hop costs its length and a degree more, fainter stars a
    // little more (they are harder to be sure of).
    const n = corridor.length;
    const dist = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
    const si = corridor.indexOf(st);
    dist[si] = 0;
    let endCost = Infinity, endFrom = -1;
    for (;;) {
      let u = -1;
      for (let k = 0; k < n; k++) if (!done[k] && dist[k] < Infinity && (u < 0 || dist[k] < dist[u])) u = k;
      if (u < 0 || dist[u] >= endCost) break;
      done[u] = true;
      const du = angleBetween(corridor[u].v, target);
      if (du <= o.hop * 0.9) { const c = dist[u] + du + 0.5; if (c < endCost) { endCost = c; endFrom = u; } }
      for (let k = 0; k < n; k++) {
        if (done[k]) continue;
        const d = angleBetween(corridor[u].v, corridor[k].v);
        if (d > o.hop || d < 0.15) continue;
        const c = dist[u] + d + 1 + Math.max(0, corridor[k].mag - 4) * 0.35;
        if (c < dist[k]) { dist[k] = c; prev[k] = u; }
      }
    }
    if (endFrom < 0) continue;
    const path: number[] = [];
    for (let k = endFrom; k >= 0; k = prev[k]) path.unshift(stars.indexOf(corridor[k]));
    const cost = endCost + st.mag * 0.8;
    if (!best || cost < best.cost) best = { path, cost };
  }
  return best?.path ?? [];
}

// ---- the Moon in a telescope ----------------------------------------------------------------------------------------

export interface MoonFeature { lon: number; lat: number; name: string; type: string; km: number }
export interface TerminatorPick extends MoonFeature { sunAlt: number; rising: boolean }

/** The Moon's point under the Sun (selenographic longitude east, latitude; degrees) from the Moon's axes and the
 *  direction from the Moon to the Sun. Its colongitude is 90° less that longitude. */
export function subSolar(axes: { pole: V3; X: V3; Y: V3 }, sunward: V3): [number, number] {
  return [Math.atan2(dot(sunward, axes.Y), dot(sunward, axes.X)) / RAD, Math.asin(clamp(dot(sunward, axes.pole), -1, 1)) / RAD];
}

/**
 * The craters, mountains, valleys and seas the line of sunrise or sunset crosses tonight: the Sun low over them
 * (−1° to 12°) and long shadows that show their shape; on the side facing us and not squeezed against the edge.
 * `toMoon`: from us to the Moon (J2000).
 */
export function terminatorFeatures(fs: MoonFeature[], axes: { pole: V3; X: V3; Y: V3 }, sunward: V3, toMoon: V3, n = 14): TerminatorPick[] {
  const [sl, sb] = subSolar(axes, sunward);
  const ss = vec(sl, sb) as V3; // in the Moon's own frame: x to 0°, y to 90° E, z north
  const picks: TerminatorPick[] = [];
  for (const f of fs) {
    if (!['cr', 'mo', 'ma', 'ri', 'va', 'do', 'pr', 'ru', 'la', 'si', 'oc', 'pl', 'ca'].includes(f.type)) continue;
    if (f.km < (f.type === 'cr' ? 30 : 60)) continue;
    const p = vec(f.lon, f.lat);
    // In the sky's frame, to see whether it faces us (and is not too near the edge, where it is foreshortened).
    const P: V3 = [0, 1, 2].map((k) => p[0] * axes.X[k] + p[1] * axes.Y[k] + p[2] * axes.pole[k]) as V3;
    if (-dot(P, toMoon) < 0.35) continue;
    const sunAlt = Math.asin(clamp(dot(p, ss), -1, 1)) / RAD;
    if (sunAlt < -1 || sunAlt > 12) continue;
    // The Sun moves west across the Moon: where it lies east of the feature, morning is coming.
    const rising = (((sl - f.lon) % 360) + 360) % 360 < 180;
    picks.push({ ...f, sunAlt, rising });
  }
  // The biggest first, with the seas and mountain ranges among them.
  const w = (f: MoonFeature) => f.km * (f.type === 'cr' ? 1 : 0.7);
  return picks.sort((a, b) => w(b) - w(a)).slice(0, n);
}
