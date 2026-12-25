// Coming up in the sky (v0.60.0): eclipses of the Moon and the Sun (how they look from the place), the Moon passing
// planets and bright stars, planets meeting, oppositions, Mercury's and Venus's greatest elongations, the meteor
// showers' peaks (the radiant's height and the Moon's light), supermoons, equinoxes and solstices. Worked out with
// astronomy-engine (Don Cross, MIT licence), loaded only when this list is opened. Checked by scripts/test/scope.mjs.
import * as AE from 'astronomy-engine';

export type EventKind = 'lunar-eclipse' | 'solar-eclipse' | 'conjunction' | 'opposition' | 'elongation' | 'shower' | 'season' | 'supermoon' | 'asteroid';
export interface SkyEvent {
  kind: EventKind;
  /** The moment (Julian Day, UT): greatest eclipse, closest approach, the peak. */
  jd: number;
  /** The bodies (moon, venus …), a star's or cluster's id (regulus, M45), a shower's id, or a season. */
  a: string; b?: string;
  /** Eclipse: penumbral, partial, total, annular; elongation: morning or evening; season: the event. */
  sub?: string;
  /** Degrees apart (conjunction), elongation (degrees), part of the Sun covered (0–1), ZHR, km away (supermoon,
   *  asteroid: added by scope-extras.ts from neo.json, `a` its id). */
  value?: number;
  /** From the place: can it be seen, when best (jd) and how high (degrees) then. */
  visible: boolean; best?: number; alt?: number;
  /** An eclipse's start and end (jd) as seen from the place, the Moon's light on a shower's night (0–1). */
  from?: number; to?: number; moonLit?: number;
  /** Where on the Earth a solar eclipse is greatest (lon, lat). */
  at?: [number, number];
}
export interface Shower { id: string; peakSL: number; ra: number; dec: number; zhr: number | string; drift?: number[] }

const JD_UNIX = 2440587.5;
const toJd = (t: AE.AstroTime) => t.ut + 2451545;
const fromJd = (jd: number) => AE.MakeTime(new Date((jd - JD_UNIX) * 86400000));

/** The bright stars and clusters the Moon passes (J2000 right ascension in hours, declination). */
export const MOON_MARKS: Record<string, [number, number]> = {
  regulus: [10.1395, 11.9672], spica: [13.4199, -11.1613], antares: [16.4901, -26.4320], aldebaran: [4.5987, 16.5093],
  pollux: [7.7553, 28.0262], M45: [3.7914, 24.1051], M44: [8.6740, 19.6667],
};
const PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'] as const;
const bodyId = (b: string) => b.toLowerCase();

function altAt(body: AE.Body | null, jd: number, obs: AE.Observer, radec?: [number, number]): number {
  const t = fromJd(jd);
  if (body) { const e = AE.Equator(body, t, obs, true, true); return AE.Horizon(t, obs, e.ra, e.dec, 'normal').altitude; }
  // A fixed star (J2000 → of the day).
  const v = AE.VectorFromSphere(new AE.Spherical(radec![1], radec![0] * 15, 1), t);
  const r = AE.RotateVector(AE.Rotation_EQJ_EQD(t), v);
  const s = AE.EquatorFromVector(r);
  return AE.Horizon(t, obs, s.ra, s.dec, 'normal').altitude;
}
const sunAlt = (jd: number, obs: AE.Observer) => altAt(AE.Body.Sun, jd, obs);

/** The best moment within half a day of `jd` to see something (highest while the Sun is 6° or more below the horizon). */
function bestNear(jd: number, obs: AE.Observer, alt: (jd: number) => number, span = 0.5, minAlt = 5, sunBelow = -6): { jd: number; alt: number } | null {
  let best: { jd: number; alt: number } | null = null;
  for (let t = jd - span; t <= jd + span; t += 1 / 48) {
    if (sunAlt(t, obs) > sunBelow) continue;
    const a = alt(t);
    if (a > minAlt && (!best || a > best.alt)) best = { jd: t, alt: a };
  }
  return best;
}

/** Local minima of a function sampled every `step` days below `limit`, refined by golden sections. */
function minima(f: (jd: number) => number, jd0: number, jd1: number, step: number, limit: number): { jd: number; v: number }[] {
  const out: { jd: number; v: number }[] = [];
  let a = f(jd0), b = f(jd0 + step);
  for (let t = jd0 + step; t + step <= jd1; t += step) {
    const c = f(t + step);
    if (b <= a && b <= c && b < limit + 1) {
      let lo = t - step, hi = t + step;
      for (let i = 0; i < 30; i++) {
        const m1 = hi - (hi - lo) / 1.618, m2 = lo + (hi - lo) / 1.618;
        if (f(m1) < f(m2)) hi = m2; else lo = m1;
      }
      const tm = (lo + hi) / 2, v = f(tm);
      if (v < limit) out.push({ jd: tm, v });
    }
    a = b; b = c;
  }
  return out;
}

/**
 * The sky's events from `jd0` for `days` days, from a place (lon, lat in degrees). Eclipses are looked for over a
 * year (they are rare and planned for), the rest over the window.
 */
export function skyEvents(jd0: number, days: number, lon: number, lat: number, showers: Shower[] = []): SkyEvent[] {
  const obs = new AE.Observer(lat, lon, 0);
  const jd1 = jd0 + days, jdY = jd0 + 366;
  const out: SkyEvent[] = [];

  // Eclipses of the Moon: seen wherever the Moon is up.
  for (let e = AE.SearchLunarEclipse(fromJd(jd0)); toJd(e.peak) < jdY; e = AE.NextLunarEclipse(e.peak)) {
    const peak = toJd(e.peak);
    const half = (e.sd_partial || e.sd_penum) / 1440;
    const alts = [peak - half, peak, peak + half].map((t) => altAt(AE.Body.Moon, t, obs));
    out.push({ kind: 'lunar-eclipse', jd: peak, a: 'moon', sub: e.kind, value: e.obscuration, visible: alts.some((x) => x > 0), alt: alts[1], from: peak - half, to: peak + half });
  }
  // Eclipses of the Sun: as seen from the place, else where on the Earth.
  const locals: AE.LocalSolarEclipseInfo[] = [];
  try {
    for (let l = AE.SearchLocalSolarEclipse(fromJd(jd0), obs); toJd(l.peak.time) < jdY; l = AE.NextLocalSolarEclipse(l.peak.time, obs)) locals.push(l);
  } catch { /* none found */ }
  for (let g = AE.SearchGlobalSolarEclipse(fromJd(jd0)); toJd(g.peak) < jdY; g = AE.NextGlobalSolarEclipse(g.peak)) {
    const peak = toJd(g.peak);
    const here = locals.find((l) => Math.abs(toJd(l.peak.time) - peak) < 1 && l.peak.altitude > 0) ?? null;
    out.push({
      kind: 'solar-eclipse', jd: here ? toJd(here.peak.time) : peak, a: 'sun', sub: here ? here.kind : g.kind,
      value: here ? here.obscuration : g.obscuration, visible: !!here, alt: here?.peak.altitude,
      from: here ? toJd(here.partial_begin.time) : undefined, to: here ? toJd(here.partial_end.time) : undefined,
      at: g.longitude != null && g.latitude != null ? [g.longitude, g.latitude] : undefined,
    });
  }

  // The Moon by the planets and bright stars (within 4°), and planets meeting (within 3°), seen from the Earth's centre.
  const geo = (b: AE.Body, jd: number) => AE.GeoVector(b, fromJd(jd), true);
  for (const p of PLANETS) {
    const body = AE.Body[p];
    const sep = (jd: number) => AE.AngleBetween(geo(AE.Body.Moon, jd), geo(body, jd));
    for (const m of minima(sep, jd0, jd1, 3 / 24, 4)) {
      // From the place the Moon is up to a degree off (parallax): the separation at the best moment.
      const best = bestNear(m.jd, obs, (t) => Math.min(altAt(AE.Body.Moon, t, obs), altAt(body, t, obs)));
      const elong = AE.AngleFromSun(body, fromJd(m.jd));
      if (elong < 12) continue; // lost in the Sun's glare
      out.push({ kind: 'conjunction', jd: m.jd, a: 'moon', b: bodyId(p), value: m.v, visible: !!best, best: best?.jd, alt: best?.alt });
    }
  }
  for (const [id, [ra, dec]] of Object.entries(MOON_MARKS)) {
    const star = AE.VectorFromSphere(new AE.Spherical(dec, ra * 15, 1), fromJd(jd0));
    const sep = (jd: number) => AE.AngleBetween(geo(AE.Body.Moon, jd), star);
    for (const m of minima(sep, jd0, jd1, 3 / 24, id === 'M45' || id === 'M44' ? 2.5 : 2)) {
      const best = bestNear(m.jd, obs, (t) => Math.min(altAt(AE.Body.Moon, t, obs), altAt(null, t, obs, [ra, dec])));
      out.push({ kind: 'conjunction', jd: m.jd, a: 'moon', b: id, value: m.v, visible: !!best, best: best?.jd, alt: best?.alt });
    }
  }
  for (let i = 0; i < PLANETS.length; i++) for (let k = i + 1; k < PLANETS.length; k++) {
    const A = AE.Body[PLANETS[i]], B = AE.Body[PLANETS[k]];
    const sep = (jd: number) => AE.AngleBetween(geo(A, jd), geo(B, jd));
    for (const m of minima(sep, jd0, jd1, 0.5, 3)) {
      if (Math.min(AE.AngleFromSun(A, fromJd(m.jd)), AE.AngleFromSun(B, fromJd(m.jd))) < 12) continue;
      const best = bestNear(m.jd, obs, (t) => Math.min(altAt(A, t, obs), altAt(B, t, obs)), 1);
      out.push({ kind: 'conjunction', jd: m.jd, a: bodyId(PLANETS[i]), b: bodyId(PLANETS[k]), value: m.v, visible: !!best, best: best?.jd, alt: best?.alt });
    }
  }

  // Oppositions: the outer planets at their closest and brightest, up all night.
  for (const p of ['Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'] as const) {
    const t = toJd(AE.SearchRelativeLongitude(AE.Body[p], 0, fromJd(jd0)));
    if (t > jd1) continue;
    const best = bestNear(t, obs, (x) => altAt(AE.Body[p], x, obs));
    out.push({ kind: 'opposition', jd: t, a: bodyId(p), visible: !!best, best: best?.jd, alt: best?.alt });
  }
  // Mercury and Venus at their greatest distance from the Sun: the best time to see them, at dusk or dawn.
  for (const p of ['Mercury', 'Venus'] as const) {
    for (let t = jd0; t < jd1;) {
      const e = AE.SearchMaxElongation(AE.Body[p], fromJd(t));
      const at = toJd(e.time);
      if (at > jd1) break;
      const best = bestNear(at, obs, (x) => altAt(AE.Body[p], x, obs), 0.5, 3, -4);
      out.push({ kind: 'elongation', jd: at, a: bodyId(p), sub: e.visibility, value: e.elongation, visible: !!best, best: best?.jd, alt: best?.alt });
      t = at + 20;
    }
  }

  // The meteor showers' peaks: the radiant's height in the dark hours of that night, and the Moon's light.
  for (const s of showers) {
    let t: number;
    try { const at = AE.SearchSunLongitude(s.peakSL, fromJd(jd0 - 1), 370); if (!at) continue; t = toJd(at); } catch { continue; }
    if (t > jd1) continue;
    const best = bestNear(t, obs, (x) => altAt(null, x, obs, [s.ra / 15, s.dec]), 0.6, 10, -12);
    const lit = AE.Illumination(AE.Body.Moon, fromJd(best?.jd ?? t)).phase_fraction;
    const moonUp = best ? altAt(AE.Body.Moon, best.jd, obs) > 0 : false;
    out.push({ kind: 'shower', jd: t, a: s.id, value: typeof s.zhr === 'number' ? s.zhr : undefined, visible: !!best, best: best?.jd, alt: best?.alt, moonLit: moonUp ? lit : 0 });
  }

  // Supermoons: full moons within 361,000 km.
  for (let q = AE.SearchMoonQuarter(fromJd(jd0)); toJd(q.time) < jd1; q = AE.NextMoonQuarter(q)) {
    if (q.quarter !== 2) continue;
    const km = AE.GeoMoon(q.time).Length() * AE.KM_PER_AU;
    if (km < 361000) out.push({ kind: 'supermoon', jd: toJd(q.time), a: 'moon', value: km, visible: true });
  }
  // Equinoxes and solstices.
  const y0 = new Date((jd0 - JD_UNIX) * 86400000).getUTCFullYear();
  for (const y of [y0, y0 + 1]) {
    const s = AE.Seasons(y);
    for (const [k, t] of [['march', s.mar_equinox], ['june', s.jun_solstice], ['september', s.sep_equinox], ['december', s.dec_solstice]] as const) {
      const at = toJd(t);
      if (at >= jd0 && at < jd1) out.push({ kind: 'season', jd: at, a: k, visible: true });
    }
  }
  return out.sort((x, y) => x.jd - y.jd);
}
