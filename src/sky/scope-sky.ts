// Your sky (v0.60.0): how bright the sky is where and when you look. Four lights add up: the natural sky, the glow of
// the towns and cities around (estimated from their populations by Walker's law, or measured by the reader), the Moon
// (the model of Krisciunas & Schaefer, 1991) and twilight; and the air near the horizon both brightens the sky and dims
// what is behind it. The result as a sky meter reads it (magnitudes per square arcsecond, larger is darker) and as the
// faintest star the eye sees there, which the telescope sums (scope-astro.ts) take from there.
// Everything here is plain arithmetic, tested in Node (scripts/test/scope.mjs).
import type { V3 } from './astro';
import type { SkyDark } from './scope-astro';

const RAD = Math.PI / 180;
/** The natural sky overhead on a moonless night far from any town (V magnitudes per square arcsecond). */
export const NATURAL = 22.0;
/** Light lost passing once straight up through the air (V band, a typical low site). */
export const EXTINCTION = 0.22;
/** A sky meter's typical reading under each kind of sky; the four match NELM in scope-astro.ts. */
export const SQM_OF: Record<SkyDark, number> = { city: 18.3, suburb: 19.6, rural: 20.8, dark: 21.95 };

/** The faintest star the eye sees against a sky of this brightness, and back (the usual sky meter conversion). */
export const nelmFromSqm = (s: number) => 7.93 - 5 * Math.log10(10 ** (4.316 - s / 5) + 1);
export const sqmFromNelm = (m: number) => 5 * (4.316 - Math.log10(10 ** ((7.93 - Math.min(7.4, m)) / 5) - 1));
/** A sky's brightness in units of the natural sky overhead, and back. */
export const fromSqm = (s: number) => 10 ** (-0.4 * (s - NATURAL));
export const toSqm = (b: number) => NATURAL - 2.5 * Math.log10(Math.max(1e-6, b));

/** The kind of sky a reading is, in step with the Bortle scale: a city 7–9, a suburb 5–6, the countryside 3–4, truly
 *  dark 1–2. */
export function kindOf(s: number): SkyDark {
  return s < 18.94 ? 'city' : s < 20.49 ? 'suburb' : s < 21.89 ? 'rural' : 'dark';
}
/** Its class on the Bortle scale (1, the darkest, to 9, an inner city), by the usual sky meter ranges. */
export function bortleOf(s: number): number {
  const steps = [21.99, 21.89, 21.69, 20.49, 19.5, 18.94, 18.38, 17.8];
  const k = steps.findIndex((x) => s >= x);
  return k < 0 ? 9 : k + 1;
}

/** How much air the light crosses at a height, as times the air straight up (Krisciunas & Schaefer: 5 at the horizon). */
export function airmass(alt: number): number {
  const z = (90 - Math.max(0, Math.min(90, alt))) * RAD;
  return 1 / Math.sqrt(1 - 0.96 * Math.sin(z) ** 2);
}
/** The natural sky at a height, against overhead: more air glows (and dims a little of it). */
export const naturalAt = (alt: number, k = EXTINCTION) => { const X = airmass(alt); return X * 10 ** (-0.4 * k * (X - 1)); };

// ---- the towns' glow ------------------------------------------------------------------------------------------------

export interface Town { lon: number; lat: number; name: string; es?: string | null; pop: number; /** Light per person (1: a rich country's). */ light: number }
export interface Dome { name: string; es?: string | null; az: number; km: number; b: number }
export interface Glow {
  /** The towns' light overhead, in units of the natural sky. */
  art: number;
  /** The biggest glows that lie in one direction (towns farther than their own size), brightest first. */
  domes: Dome[];
  /** The town the place is inside, if any: its light is all around. */
  inside: Town | null;
}

/** Kilometres between two places, and the direction from the first to the second (degrees from north, east = 90). */
export function distAz(lon1: number, lat1: number, lon2: number, lat2: number): { km: number; az: number } {
  const p1 = lat1 * RAD, p2 = lat2 * RAD, dl = (lon2 - lon1) * RAD;
  const a = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
  const az = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / RAD;
  return { km, az: (az + 360) % 360 };
}

/**
 * The glow of the towns around a place, by Walker's law (1977): a town of P people r km away brightens the sky by
 * about 0.01·P·r^-2.5 times the natural sky. Here 0.8 of that, times the light per person (less in poorer countries),
 * with the town's own size as the nearest distance and a fade beyond 200 km. Checked against the sky meter readings
 * of a world atlas of night-sky brightness (scripts/test/scope.mjs): within half a magnitude in cities, suburbs and
 * dark sites; places with many small towns missing from the list come out a little darker than they are.
 */
export function townGlow(towns: Town[], lon: number, lat: number): Glow {
  let art = 0, inside: Town | null = null, insideB = 0;
  const domes: Dome[] = [];
  for (const t of towns) {
    if (!(t.pop > 0) || Math.abs(t.lat - lat) > 3) continue;
    const { km, az } = distAz(lon, lat, t.lon, t.lat);
    if (km > 300) continue;
    const r = Math.max(1, 0.006 * Math.sqrt(t.pop));
    const b = 0.008 * t.pop * t.light * Math.max(km, r) ** -2.5 * Math.exp(-km / 200);
    art += b;
    if (km < r * 1.5) { if (b > insideB) { inside = t; insideB = b; } }
    else if (b > 0.02) domes.push({ name: t.name, es: t.es, az, km, b });
  }
  domes.sort((a, b) => b.b - a.b);
  return { art, domes: domes.slice(0, 4), inside };
}

/** The towns' light toward a height and direction: more toward the horizon, and much more low over a bright town. */
export function glowAt(g: Glow, alt: number, az: number): number {
  const X = airmass(alt);
  const domed = g.domes.reduce((s, d) => s + d.b, 0);
  let b = (g.art - domed) * (1 + 0.5 * (X - 1)) + domed * (1 + 0.3 * (X - 1));
  const low = Math.exp(-Math.max(0, alt) / 10);
  for (const d of g.domes) b += d.b * 6 * low * ((1 + Math.cos((az - d.az) * RAD)) / 2) ** 4;
  return b;
}

/** A glow scaled to a measured sky (the reader's reading overhead), keeping the estimate's directions. */
export function measuredGlow(est: Glow, sqm: number): Glow {
  const art = Math.max(0, fromSqm(sqm) - 1);
  const k = est.art > 0 ? art / est.art : 0;
  return { art, domes: est.domes.map((d) => ({ ...d, b: d.b * k })), inside: est.inside };
}

// ---- the Moon and twilight ------------------------------------------------------------------------------------------

/** The natural sky's brightness in nanolamberts, the unit of Krisciunas & Schaefer's model. */
const NATURAL_NL = 34.08 * Math.exp(20.7233 - 0.92104 * NATURAL);

/** What the Moon above the horizon gives before the angle to the target: its light by phase (alpha, the Sun–Moon–Earth
 *  angle: 0 full, 180 new), dimmed by the air in front of it. */
export function moonLight(moonAlt: number, alpha: number, k = EXTINCTION): number {
  if (moonAlt <= 0) return 0;
  const a = Math.abs(alpha);
  return 10 ** (-0.4 * (3.84 + 0.026 * a + 4e-9 * a ** 4)) * 10 ** (-0.4 * k * airmass(moonAlt));
}
/** The Moon's light scattered toward a target sep degrees from it at a height, in units of the natural sky. */
export function moonSkyAt(light: number, sep: number, alt: number, k = EXTINCTION): number {
  if (light <= 0) return 0;
  const r = Math.max(3, sep);
  const f = 10 ** 5.36 * (1.06 + Math.cos(r * RAD) ** 2) + 10 ** (6.15 - r / 40);
  return (f * light * (1 - 10 ** (-0.4 * k * airmass(alt)))) / NATURAL_NL;
}
/** Twilight's light overhead with the Sun at a height, in units of the natural sky (none once it is 18° down). */
export function twilightAt(sunAlt: number): number {
  const u = Math.min(12, sunAlt + 18);
  return u <= 0 ? 0 : 10 ** (0.15 * u + 0.012 * u * u) - 1;
}

// ---- all together ---------------------------------------------------------------------------------------------------

export interface SkyPart { natural: number; towns: number; moon: number; twilight: number }
export interface SkyHere { sqm: number; nelm: number; parts: SkyPart }

/**
 * The sky at a height and direction: its brightness (sky meter reading) and the faintest star the eye sees there,
 * the air's dimming of that star included. moon: the Moon's light (moonLight) and its angle from the target.
 */
export function skyAt(g: Glow, alt: number, az: number, moon: { light: number; sep: number } | null, sunAlt: number, k = EXTINCTION): SkyHere {
  const parts: SkyPart = {
    natural: naturalAt(alt, k), towns: glowAt(g, alt, az),
    moon: moon ? moonSkyAt(moon.light, moon.sep, alt, k) : 0, twilight: twilightAt(sunAlt) * (1 + 0.5 * (airmass(alt) - 1)),
  };
  const sqm = toSqm(parts.natural + parts.towns + parts.moon + parts.twilight);
  return { sqm, nelm: nelmFromSqm(sqm) - k * (airmass(alt) - 1), parts };
}

/**
 * A count of stars turned into the sky overhead without the Moon: the faintest star seen (mag) at a height and
 * direction, at a moment with the Moon and twilight as they are; their light and the natural sky's are taken off, and
 * what is left is the towns' (spread as the estimate spreads it).
 */
export function sqmFromCount(mag: number, alt: number, az: number, est: Glow, moon: { light: number; sep: number } | null, sunAlt: number, k = EXTINCTION): number {
  const X = airmass(alt);
  const seen = fromSqm(sqmFromNelm(mag + k * (X - 1)));
  const others = naturalAt(alt, k) + (moon ? moonSkyAt(moon.light, moon.sep, alt, k) : 0) + twilightAt(sunAlt) * (1 + 0.5 * (X - 1));
  const unit = est.art > 0 ? glowAt(est, alt, az) / est.art : 1 + 0.5 * (X - 1);
  const art = Math.max(0, (seen - others) / unit);
  return Math.min(NATURAL, toSqm(1 + art));
}

// ---- a night of it ----------------------------------------------------------------------------------------------------

/** What the sky needs at each moment of a night: the horizon's directions, the Sun's height, the Moon. */
export interface SkyMoment { jd: number; z: V3; n: V3; e: V3; sun: number; moonAlt: number; moonDir: V3; moonLight: number }
export interface Seen { jd: number; alt: number; az: number; sqm: number; nelm: number; moonSep: number; moon: number; towns: number }

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** The horizon's frame from the zenith (J2000; north is toward the J2000 pole, close enough for the sky's light). */
export function frameOf(z: V3): { z: V3; n: V3; e: V3 } {
  const ex = -z[1], ey = z[0], el = Math.hypot(ex, ey) || 1;
  const e: V3 = [ex / el, ey / el, 0];
  return { z, n: [z[1] * e[2] - z[2] * e[1], z[2] * e[0] - z[0] * e[2], z[0] * e[1] - z[1] * e[0]], e };
}

/** The sky at one target (a J2000 unit vector) at one moment of the night. */
export function seenAt(m: SkyMoment, v: V3, g: Glow, k = EXTINCTION): Seen {
  const alt = Math.asin(Math.max(-1, Math.min(1, dot(v, m.z)))) / RAD;
  const az = ((Math.atan2(dot(v, m.e), dot(v, m.n)) / RAD) + 360) % 360;
  const sep = Math.acos(Math.max(-1, Math.min(1, dot(v, m.moonDir)))) / RAD;
  const s = skyAt(g, alt, az, m.moonLight > 0 ? { light: m.moonLight, sep } : null, m.sun, k);
  const dark = naturalAt(alt, k) + glowAt(g, alt, az);
  return { jd: m.jd, alt, az, sqm: s.sqm, nelm: s.nelm, moonSep: sep, moon: s.parts.moon / dark, towns: s.parts.towns / Math.max(1e-6, s.parts.natural) };
}

/** The moment between from and to with the darkest sky behind a target, as the eye's faintest star there (the Moon,
 *  the towns, twilight and the target's height all count). Only moments with the target above minAlt. */
export function bestSeen(night: SkyMoment[], v: V3, g: Glow, from: number, to: number, minAlt = 10): Seen | null {
  let best: Seen | null = null;
  for (const m of night) {
    if (m.jd < from - 1e-6 || m.jd > to + 1e-6) continue;
    const s = seenAt(m, v, g);
    if (s.alt < minAlt) continue;
    // Clearly darker wins; about as dark, the higher moment.
    if (!best || s.nelm > best.nelm + 0.05 || (s.nelm > best.nelm - 0.05 && s.alt > best.alt)) best = s;
  }
  return best;
}
