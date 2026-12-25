// How the seasons work (v0.81.0): the sums behind it, worked out on the device. Where the Sun is in the year (its
// ecliptic longitude), how far north or south of the equator it stands overhead for any tilt of the Earth's axis, how
// long the day lasts at a latitude, how high the noon Sun climbs and how much sunshine a day brings in (at the top of
// the air, a day's average), and which season it is in each half of the world. The formulas are the usual low-accuracy
// ones (about 0.01° for the Sun, a minute for the day): plenty for a picture of the year.
const RAD = Math.PI / 180;
/** The Earth's axis against its orbit, today (it wobbles between 22.1° and 24.5° over 41 000 years). */
export const TILT = 23.44;
/** The sunshine at the Earth's mean distance from the Sun, W/m² (the "solar constant"). */
export const S0 = 1361;

/** Julian Day of a time (ms since 1970). */
export const julianOf = (ms: number) => ms / 86400000 + 2440587.5;
export const msOf = (jd: number) => Math.round((jd - 2440587.5) * 86400000);

export interface SunYear {
  /** The Sun's ecliptic longitude, degrees: 0 at the March equinox, 90 at the June solstice… */
  L: number;
  /** The Earth's distance from the Sun, in astronomical units (0.983 early in January, 1.017 early in July). */
  r: number;
  /** The mean anomaly, degrees (0 at the perihelion). */
  g: number;
}

/** Where the Earth is on its orbit at a Julian Day. */
export function sunYear(jd: number): SunYear {
  const d = jd - 2451545.0;
  const g = (((357.529 + 0.98560028 * d) % 360) + 360) % 360;
  const q = (280.459 + 0.98564736 * d) % 360;
  const gr = g * RAD;
  const L = (((q + 1.915 * Math.sin(gr) + 0.02 * Math.sin(2 * gr)) % 360) + 360) % 360;
  const r = 1.00014 - 0.01671 * Math.cos(gr) - 0.00014 * Math.cos(2 * gr);
  return { L, r, g };
}

/** How far north (+) or south (−) of the equator the Sun stands overhead, degrees, for a tilt of the axis. */
export function declination(L: number, tilt = TILT): number {
  return Math.asin(Math.sin(tilt * RAD) * Math.sin(L * RAD)) / RAD;
}

/** The longitude where the Sun is overhead at a Julian Day (the real time of day; the Sun's right ascension for a tilt). */
export function subsolarLon(jd: number, L: number, tilt = TILT): number {
  const d = jd - 2451545.0;
  const ra = Math.atan2(Math.cos(tilt * RAD) * Math.sin(L * RAD), Math.cos(L * RAD)) / RAD;
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
  return wrapLon(ra - gmst * 15);
}

export const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** The Sun's hour angle at sunrise and sunset, radians: 0 for a day without sunrise, π for one without sunset. The
 *  Sun's top edge on the horizon, the air bending its light (−0.833°), when `edge`; else its middle (for sunshine). */
function riseAngle(lat: number, dec: number, edge: boolean): number {
  const p = lat * RAD, s = dec * RAD;
  const c = ((edge ? Math.sin(-0.833 * RAD) : 0) - Math.sin(p) * Math.sin(s)) / (Math.cos(p) * Math.cos(s));
  if (c >= 1) return 0;
  if (c <= -1) return Math.PI;
  return Math.acos(c);
}

/** Hours of daylight (from sunrise to sunset) at a latitude when the Sun stands over `dec`. */
export function dayLength(lat: number, dec: number): number {
  return (riseAngle(lat, dec, true) / Math.PI) * 24;
}

/** Sunrise and sunset in local solar time (hours; noon at 12), or null when the Sun never rises or never sets. */
export function riseSet(lat: number, dec: number): { rise: number; set: number } | null {
  const h = riseAngle(lat, dec, true);
  if (h === 0 || h === Math.PI) return null;
  const half = (h / Math.PI) * 12;
  return { rise: 12 - half, set: 12 + half };
}

/** How high the Sun climbs at noon, degrees above the horizon (negative: it stays below all day). */
export function noonHeight(lat: number, dec: number): number {
  return 90 - Math.abs(lat - dec);
}

/** A day's average sunshine at the top of the air, W/m², at a latitude when the Sun stands over `dec` at distance `r`. */
export function sunshine(lat: number, dec: number, r = 1): number {
  const p = lat * RAD, s = dec * RAD;
  const h0 = riseAngle(lat, dec, false);
  const q = (S0 / Math.PI / (r * r)) * (h0 * Math.sin(p) * Math.sin(s) + Math.cos(p) * Math.cos(s) * Math.sin(h0));
  return Math.max(0, q);
}

/** The shadow of a 1 m stick at noon, metres (null when the Sun is too low to cast one worth a number). */
export function noonShadow(lat: number, dec: number): number | null {
  const a = noonHeight(lat, dec);
  if (a <= 2) return null;
  return 1 / Math.tan(a * RAD);
}

/**
 * The year at a latitude, for a tilt: the sunshine, the day and the noon Sun at `n` evenly spaced points of the orbit
 * (by the Sun's longitude, at the mean distance unless `ecc`), with their least, most and mean.
 */
export function yearAt(lat: number, tilt = TILT, n = 72) {
  let qMin = Infinity, qMax = -Infinity, qSum = 0, dMin = Infinity, dMax = -Infinity, hMin = Infinity, hMax = -Infinity;
  for (let i = 0; i < n; i++) {
    const L = (i + 0.5) * (360 / n);
    const dec = declination(L, tilt);
    const q = sunshine(lat, dec);
    const d = dayLength(lat, dec);
    const hgt = noonHeight(lat, dec);
    qMin = Math.min(qMin, q); qMax = Math.max(qMax, q); qSum += q;
    dMin = Math.min(dMin, d); dMax = Math.max(dMax, d);
    hMin = Math.min(hMin, hgt); hMax = Math.max(hMax, hgt);
  }
  return { qMin, qMax, qMean: qSum / n, dMin, dMax, hMin, hMax };
}

/** A latitude's sunshine through the year for a tilt, sampled on a grid of latitudes: [mean, amplitude] per row. */
const yearCache = new Map<string, Float32Array>();
export function yearTable(tilt: number, rows: number): Float32Array {
  const key = `${tilt.toFixed(2)}:${rows}`;
  let t = yearCache.get(key);
  if (!t) {
    t = new Float32Array(rows * 2);
    for (let j = 0; j < rows; j++) {
      const lat = 90 - ((j + 0.5) * 180) / rows;
      const y = yearAt(lat, tilt, 48);
      t[j * 2] = y.qMean; t[j * 2 + 1] = y.qMax - y.qMin;
    }
    if (yearCache.size > 8) yearCache.clear();
    yearCache.set(key, t);
  }
  return t;
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
/** The season by the sky (from equinox to solstice and back) in the north (lat ≥ 0) or the south. */
export function seasonOf(L: number, lat: number): Season {
  const north: Season[] = ['spring', 'summer', 'autumn', 'winter'];
  const i = Math.floor((((L % 360) + 360) % 360) / 90) % 4;
  return lat >= 0 ? north[i] : north[(i + 2) % 4];
}

/** The latitude's band: between the tropics (the Sun overhead some day), inside a polar circle, or in between. */
export type Band = 'tropics' | 'middle' | 'polar';
export function bandOf(lat: number, tilt = TILT): Band {
  const a = Math.abs(lat);
  if (a <= tilt) return 'tropics';
  if (a >= 90 - tilt) return 'polar';
  return 'middle';
}

/** The Julian Day, near `jd0`, when the Sun reaches ecliptic longitude `L` (an equinox or a solstice), to a minute. */
export function whenSunAt(L: number, jd0: number): number {
  // About a degree a day: step to it, then refine.
  let jd = jd0;
  for (let k = 0; k < 6; k++) {
    let diff = L - sunYear(jd).L;
    diff = ((diff + 540) % 360) - 180;
    jd += diff / 0.9856;
    if (Math.abs(diff) < 1e-4) break;
  }
  return jd;
}

/** The year's equinoxes and solstices (March, June, September, December) and its perihelion and aphelion. */
export function yearMarks(year: number) {
  const jan1 = julianOf(Date.UTC(year, 0, 1));
  const at = (L: number, month: number) => whenSunAt(L, jan1 + month * 30.44);
  // Perihelion: where the mean anomaly is 0 (early January), aphelion 180 (early July).
  const anomalyAt = (g: number, start: number) => {
    let jd = start;
    for (let k = 0; k < 4; k++) { let diff = g - sunYear(jd).g; diff = ((diff + 540) % 360) - 180; jd += diff / 0.98560028; }
    return jd;
  };
  return {
    march: at(0, 2.6), june: at(90, 5.6), september: at(180, 8.6), december: at(270, 11.6),
    perihelion: anomalyAt(0, jan1 + 3), aphelion: anomalyAt(180, jan1 + 185),
  };
}
