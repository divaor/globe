// Coordinates in every common way of writing them (v0.70.0): decimal degrees, degrees and minutes (and seconds), UTM,
// MGRS, Plus Codes (Open Location Code), geo: links and the links of the map sites (Google Maps, OpenStreetMap, Apple
// Maps, Bing), read from what is typed or pasted in the search, and written out for the point tool. No browser code:
// scripts/test/search.mjs checks it with Node.

export type LatLon = [number, number];
export type CoordKind = 'decimal' | 'dms' | 'utm' | 'mgrs' | 'plus' | 'link';
export interface Parsed { lat: number; lon: number; kind: CoordKind }

const D = Math.PI / 180;
const norm = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

// ---- Degrees ---------------------------------------------------------------------------------------------------------

/** One angle: "40.4", "-3.7", "40°24′N", "N 40 24 30", "3° 42.5' W". Its hemisphere letter, if any. */
function angle(raw: string): { v: number; hemi: string | null; plain: boolean; parts: number } | null {
  let s = raw.trim();
  let hemi: string | null = null;
  const lead = /^([NSEWO])\s*(?=[-\d])/i.exec(s);
  if (lead) { hemi = lead[1].toUpperCase(); s = s.slice(lead[0].length); }
  const trail = /(?<=[\d°'"\s])([NSEWO])$/i.exec(s);
  if (trail) { if (hemi) return null; hemi = trail[1].toUpperCase(); s = s.slice(0, -1); }
  s = s.trim();
  // Only numbers and the marks of degrees, minutes and seconds.
  if (!/^-?\d+(?:\.\d+)?(?:\s*°)?(?:\s*\d+(?:\.\d+)?(?:\s*')?)?(?:\s*\d+(?:\.\d+)?(?:\s*")?)?$/.test(s)) return null;
  const nums = s.match(/\d+(?:\.\d+)?/g)!;
  const neg = s.startsWith('-');
  const [d, m, sec] = nums.map(Number);
  if (nums.length > 1 && !Number.isInteger(d)) return null;
  if (nums.length > 2 && !Number.isInteger(m)) return null;
  if ((m ?? 0) >= 60 || (sec ?? 0) >= 60) return null;
  let v = d + (m ?? 0) / 60 + (sec ?? 0) / 3600;
  if (neg) { if (hemi) return null; v = -v; }
  if (hemi === 'S' || hemi === 'W' || hemi === 'O') v = -v;
  return { v, hemi, plain: !hemi && nums.length === 1 && !/[.°]/.test(s), parts: nums.length };
}

/** Two angles, latitude first unless their letters say otherwise; `dms`: written with minutes. */
function degrees(q: string): { at: LatLon; dms: boolean } | null {
  const s = q.trim()
    .replace(/[′’‘´`]/g, "'").replace(/[″”“]|''/g, '"').replace(/[º˚]/g, '°')
    .replace(/\b(lat(itude)?|lng|lon(g(itude)?)?)\s*[:=]?\s*/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  let parts: string[] | null = null;
  const sep = s.split(/\s*[,;/]\s*/);
  if (sep.length === 2) parts = sep;
  else if (sep.length === 1) {
    // A letter after the first angle ("40°24′N 3°42′W") or before the second ("N 40 24 W 3 42").
    const after = /^(.*?\d[\d°'".\s]*?\s*[NS])\s+(.+)$/i.exec(s);
    const before = /^([NS]\s*.+?)\s+([EWO]\s*[-\d].*)$/i.exec(s);
    if (before) parts = [before[1], before[2]];
    else if (after) parts = [after[1], after[2]];
    else {
      const two = s.split(' ');
      if (two.length === 2) parts = two;
    }
  }
  if (!parts) return null;
  const a = angle(parts[0]), b = angle(parts[1]);
  if (!a || !b) return null;
  if (a.plain && b.plain) return null; // "10 20": two plain numbers are not coordinates
  let lat = a.v, lon = b.v;
  const isLon = (h: string | null) => h === 'E' || h === 'W' || h === 'O';
  const isLat = (h: string | null) => h === 'N' || h === 'S';
  if (isLon(a.hemi) || isLat(b.hemi)) { if (isLon(b.hemi) || isLat(a.hemi)) return null; [lat, lon] = [b.v, a.v]; }
  if ((isLat(a.hemi) && isLat(b.hemi)) || (isLon(a.hemi) && isLon(b.hemi))) return null;
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { at: [lat, lon], dms: a.parts > 1 || b.parts > 1 } : null;
}

// ---- UTM and MGRS (WGS 84, Krüger's series to the sixth order) --------------------------------------------------------

const A_ = 6378137, F_ = 1 / 298.257223563, K0 = 0.9996;
const N_ = F_ / (2 - F_), E_ = Math.sqrt(F_ * (2 - F_));
const AA = (A_ / (1 + N_)) * (1 + N_ ** 2 / 4 + N_ ** 4 / 64 + N_ ** 6 / 256);
const n = N_;
const ALPHA = [
  n / 2 - (2 * n ** 2) / 3 + (5 * n ** 3) / 16 + (41 * n ** 4) / 180 - (127 * n ** 5) / 288 + (7891 * n ** 6) / 37800,
  (13 * n ** 2) / 48 - (3 * n ** 3) / 5 + (557 * n ** 4) / 1440 + (281 * n ** 5) / 630 - (1983433 * n ** 6) / 1935360,
  (61 * n ** 3) / 240 - (103 * n ** 4) / 140 + (15061 * n ** 5) / 26880 + (167603 * n ** 6) / 181440,
  (49561 * n ** 4) / 161280 - (179 * n ** 5) / 168 + (6601661 * n ** 6) / 7257600,
  (34729 * n ** 5) / 80640 - (3418889 * n ** 6) / 1995840,
  (212378941 * n ** 6) / 319334400,
];
const BETA = [
  n / 2 - (2 * n ** 2) / 3 + (37 * n ** 3) / 96 - n ** 4 / 360 - (81 * n ** 5) / 512 + (96199 * n ** 6) / 604800,
  n ** 2 / 48 + n ** 3 / 15 - (437 * n ** 4) / 1440 + (46 * n ** 5) / 105 - (1118711 * n ** 6) / 3870720,
  (17 * n ** 3) / 480 - (37 * n ** 4) / 840 - (209 * n ** 5) / 4480 + (5569 * n ** 6) / 90720,
  (4397 * n ** 4) / 161280 - (11 * n ** 5) / 504 - (830251 * n ** 6) / 7257600,
  (4583 * n ** 5) / 161280 - (108847 * n ** 6) / 3991680,
  (20648693 * n ** 6) / 638668800,
];
const BANDS = 'CDEFGHJKLMNPQRSTUVWX';

export interface Utm { zone: number; band: string; hemi: 'N' | 'S'; e: number; n: number }

/** The UTM zone of a place, with Norway's and Svalbard's exceptions. */
export function utmZone(lat: number, lon: number): number {
  lon = norm(lon);
  let z = Math.floor((lon + 180) / 6) + 1;
  if (z > 60) z = 60;
  if (lat >= 56 && lat < 64 && lon >= 3 && lon < 12) z = 32;
  if (lat >= 72 && lat < 84) {
    if (lon >= 0 && lon < 9) z = 31; else if (lon >= 9 && lon < 21) z = 33; else if (lon >= 21 && lon < 33) z = 35; else if (lon >= 33 && lon < 42) z = 37;
  }
  return z;
}
/** The latitude band's letter (C to X; X runs from 72° to 84°). */
export const utmBand = (lat: number) => BANDS[Math.min(19, Math.max(0, Math.floor((lat + 80) / 8)))];

/** UTM of a place between 80° S and 84° N (null outside: the poles use another grid). */
export function toUtm(lat: number, lon: number, zone = utmZone(lat, lon)): Utm | null {
  if (lat < -80 || lat > 84) return null;
  const phi = lat * D, lam = norm(lon - ((zone - 1) * 6 - 180 + 3)) * D;
  const tau = Math.tan(phi);
  const sigma = Math.sinh(E_ * Math.atanh((E_ * tau) / Math.sqrt(1 + tau * tau)));
  const taup = tau * Math.sqrt(1 + sigma * sigma) - sigma * Math.sqrt(1 + tau * tau);
  const xip = Math.atan2(taup, Math.cos(lam));
  const etap = Math.asinh(Math.sin(lam) / Math.sqrt(taup * taup + Math.cos(lam) ** 2));
  let xi = xip, eta = etap;
  for (let j = 1; j <= 6; j++) {
    xi += ALPHA[j - 1] * Math.sin(2 * j * xip) * Math.cosh(2 * j * etap);
    eta += ALPHA[j - 1] * Math.cos(2 * j * xip) * Math.sinh(2 * j * etap);
  }
  const e = K0 * AA * eta + 500000;
  let y = K0 * AA * xi;
  if (lat < 0) y += 10000000;
  return { zone, band: utmBand(lat), hemi: lat < 0 ? 'S' : 'N', e, n: y };
}

/** A place from UTM. */
export function fromUtm(zone: number, hemi: 'N' | 'S', e: number, nn: number): LatLon {
  const x = e - 500000, y = hemi === 'S' ? nn - 10000000 : nn;
  const xi = y / (K0 * AA), eta = x / (K0 * AA);
  let xip = xi, etap = eta;
  for (let j = 1; j <= 6; j++) {
    xip -= BETA[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta);
    etap -= BETA[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta);
  }
  const sinhEta = Math.sinh(etap), sinXi = Math.sin(xip), cosXi = Math.cos(xip);
  const taup = sinXi / Math.sqrt(sinhEta * sinhEta + cosXi * cosXi);
  let tau = taup;
  for (let i = 0; i < 20; i++) {
    const s = Math.sinh(E_ * Math.atanh((E_ * tau) / Math.sqrt(1 + tau * tau)));
    const ti = tau * Math.sqrt(1 + s * s) - s * Math.sqrt(1 + tau * tau);
    const d = ((taup - ti) / Math.sqrt(1 + ti * ti)) * ((1 + (1 - E_ * E_) * tau * tau) / ((1 - E_ * E_) * Math.sqrt(1 + tau * tau)));
    tau += d;
    if (Math.abs(d) < 1e-12) break;
  }
  const lat = Math.atan(tau) / D;
  const lon = norm(Math.atan2(sinhEta, cosXi) / D + (zone - 1) * 6 - 180 + 3);
  return [lat, lon];
}

const COLS = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'];
const ROWS = 'ABCDEFGHJKLMNPQRSTUV';

/** MGRS of a place to 1 m: "30T VK 40298 74258" (null near the poles). */
export function toMgrs(lat: number, lon: number): string | null {
  const u = toUtm(lat, lon);
  if (!u) return null;
  const e = Math.floor(u.e), nn = Math.floor(u.n);
  const col = COLS[(u.zone - 1) % 3][Math.floor(e / 100000) - 1];
  const row = ROWS[(Math.floor(nn / 100000) + (u.zone % 2 ? 0 : 5)) % 20];
  const five = (v: number) => String(v % 100000).padStart(5, '0');
  return `${u.zone}${u.band} ${col}${row} ${five(e)} ${five(nn)}`;
}

function fromMgrs(zone: number, band: string, col: string, row: string, digits: string): LatLon | null {
  const ci = COLS[(zone - 1) % 3].indexOf(col), ri = ROWS.indexOf(row);
  if (ci < 0 || ri < 0 || digits.length % 2 || digits.length > 10) return null;
  const k = digits.length / 2, unit = 10 ** (5 - k);
  const e100 = (ci + 1) * 100000;
  let n100 = (((ri - (zone % 2 ? 0 : 5)) % 20) + 20) % 20 * 100000;
  const half = k ? unit / 2 : 50000;
  const e = e100 + (k ? Number(digits.slice(0, k)) * unit : 0) + half;
  const nPart = (k ? Number(digits.slice(k)) * unit : 0) + half;
  // The 2,000 km cycle: the first one that reaches the band's southern edge.
  const bi = BANDS.indexOf(band);
  const bandLat = -80 + bi * 8;
  const hemi = bandLat < 0 ? 'S' : 'N';
  const edge = toUtm(bandLat, (zone - 1) * 6 - 180 + 3, zone)!.n;
  const floor = Math.floor(edge / 100000) * 100000;
  while (n100 + nPart < floor - 100000) n100 += 2000000;
  const out = fromUtm(zone, hemi, e, n100 + nPart);
  return Math.abs(out[0]) <= 90 ? out : null;
}

function utmOrMgrs(q: string): Parsed | null {
  const s = q.trim().toUpperCase().replace(/^(UTM|MGRS)\s*:?\s*/, '');
  const u = /^(\d{1,2})\s*([C-HJ-NP-X])\s+(\d{3,7}(?:\.\d+)?)\s*M?\s*E?\s+(\d{1,8}(?:\.\d+)?)\s*M?\s*N?$/.exec(s);
  if (u) {
    const zone = Number(u[1]), e = Number(u[3]), nn = Number(u[4]);
    if (zone < 1 || zone > 60 || e < 100000 || e > 900000 || nn > 10000000) return null;
    const [lat, lon] = fromUtm(zone, u[2] >= 'N' ? 'N' : 'S', e, nn);
    return { lat, lon, kind: 'utm' };
  }
  const m = /^(\d{1,2})\s*([C-HJ-NP-X])\s*([A-HJ-NP-Z])\s*([A-HJ-NP-V])\s*(\d*)\s*(\d*)$/.exec(s);
  if (m) {
    const zone = Number(m[1]);
    if (zone < 1 || zone > 60) return null;
    const digits = m[6] ? (m[5].length === m[6].length ? m[5] + m[6] : null) : m[5];
    // At least to 10 km ("30T VK 4 7"): a bare square ("5G NR") is more likely something else.
    if (digits == null || digits.length < 2) return null;
    const p = fromMgrs(zone, m[2], m[3], m[4], digits);
    return p && { lat: p[0], lon: p[1], kind: 'mgrs' };
  }
  return null;
}

// ---- Plus Codes (Open Location Code) ----------------------------------------------------------------------------------

const OLC = '23456789CFGHJMPQRVWX';

/** A Plus Code of 10 digits (a square of about 14 m): "8CGRC78X+2Q". */
export function toPlusCode(lat: number, lon: number): string {
  let la = Math.floor((Math.min(90, Math.max(-90, lat)) + 90) * 8000);
  let lo = Math.floor((norm(lon) + 180) * 8000);
  la = Math.min(la, 180 * 8000 - 1); lo = ((lo % (360 * 8000)) + 360 * 8000) % (360 * 8000);
  let code = '';
  for (let i = 4; i >= 0; i--) {
    const p = 20 ** i;
    code += OLC[Math.floor(la / p) % 20] + OLC[Math.floor(lo / p) % 20];
    if (i === 1) code += '+';
  }
  return code;
}

/** The centre of a full Plus Code's square. */
function decodePlus(code: string): LatLon | null {
  const c = code.toUpperCase();
  const plus = c.indexOf('+');
  if (plus !== 8 || c.indexOf('+', plus + 1) >= 0) return null;
  const body = c.replace('+', '');
  const pad = /0+$/.exec(c.slice(0, 8));
  const digits = pad ? body.slice(0, 8 - pad[0].length) : body;
  if (pad && (pad[0].length % 2 || c.length > 9)) return null;
  if (!digits.length || [...digits].some((ch) => !OLC.includes(ch))) return null;
  if (OLC.indexOf(digits[0]) > 8 || OLC.indexOf(digits[1]) > 17) return null;
  let lat = -90, lon = -180, res = 20;
  for (let i = 0; i < Math.min(10, digits.length); i += 2) {
    lat += OLC.indexOf(digits[i]) * res;
    lon += OLC.indexOf(digits[i + 1] ?? '2') * res;
    if (i + 2 < Math.min(10, digits.length)) res /= 20;
  }
  // An 11th digit and beyond: a 4 × 5 grid in the square.
  let rl = res, rn = res;
  for (const ch of digits.slice(10, 15)) {
    const v = OLC.indexOf(ch);
    rl /= 5; rn /= 4;
    lat += Math.floor(v / 4) * rl; lon += (v % 4) * rn;
  }
  return [lat + rl / 2, lon + rn / 2];
}

function plusCode(q: string, near?: LatLon): Parsed | null {
  const s = q.trim().split(/\s+/)[0].toUpperCase();
  if (!/^[23456789CFGHJMPQRVWX0]{2,8}\+[23456789CFGHJMPQRVWX]*$/.test(s)) return null;
  const plus = s.indexOf('+');
  if (plus === 8) { const p = decodePlus(s); return p && { lat: p[0], lon: p[1], kind: 'plus' }; }
  // A short code ("C78X+2Q", four or six digits before the +): the nearest such square to `near` (the map's centre).
  if (!near || plus % 2 || plus < 4 || s.length - plus - 1 < 2 || s.includes('0')) return null;
  const padding = 8 - plus;
  const res = 20 ** (2 - padding / 2);
  const ref = toPlusCode(near[0], near[1]);
  const p = decodePlus(ref.slice(0, padding) + s);
  if (!p) return null;
  let [lat, lon] = p;
  if (near[0] + res / 2 < lat && lat - res >= -90) lat -= res; else if (near[0] - res / 2 > lat && lat + res <= 90) lat += res;
  if (near[1] + res / 2 < lon) lon -= res; else if (near[1] - res / 2 > lon) lon += res;
  return { lat, lon: norm(lon), kind: 'plus' };
}

// ---- Links -------------------------------------------------------------------------------------------------------------

const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)';
const LINKS: RegExp[] = [
  new RegExp(`!3d${NUM}!4d${NUM}`), // a place pinned on Google Maps
  new RegExp(`^geo:${NUM},${NUM}`, 'i'),
  new RegExp(`[?&](?:q|query|ll|sll|center|destination|daddr|coordinate|where1|cp)=${NUM}(?:,|%2C|~)\\s*${NUM}`, 'i'),
  new RegExp(`@${NUM},${NUM}`),
  new RegExp(`#map=\\d+(?:\\.\\d+)?/${NUM}/${NUM}`),
  new RegExp(`mlat=${NUM}&mlon=${NUM}`),
];

function link(q: string): Parsed | null {
  const s = q.trim();
  if (!/^(geo:|https?:\/\/|www\.|maps\.)/i.test(s)) return null;
  for (const re of LINKS) {
    const m = re.exec(s);
    if (!m) continue;
    const lat = Number(m[1]), lon = Number(m[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon, kind: 'link' };
  }
  return null;
}

// ---- Reading and writing ----------------------------------------------------------------------------------------------

/** A place from what was typed or pasted, or null. `near`: where a short Plus Code is looked for (the map's centre). */
export function parsePlace(q: string, near?: LatLon): Parsed | null {
  if (!q || q.length > 2000) return null;
  const l = link(q);
  if (l) return l;
  const um = utmOrMgrs(q);
  if (um) return um;
  const p = plusCode(q, near);
  if (p) return p;
  const d = degrees(q);
  return d && { lat: d.at[0], lon: d.at[1], kind: d.dms ? 'dms' : 'decimal' };
}

const hemiLat = (v: number) => (v >= 0 ? 'N' : 'S'), hemiLon = (v: number) => (v >= 0 ? 'E' : 'W');

/** "40.41680° N, 3.70380° W". */
export const fmtDecimal = ([lat, lon]: LatLon, digits = 5) => `${Math.abs(lat).toFixed(digits)}° ${hemiLat(lat)}, ${Math.abs(lon).toFixed(digits)}° ${hemiLon(lon)}`;
/** "40.41680, -3.70380": the way most apps take them. */
export const fmtSigned = ([lat, lon]: LatLon) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

function dms(v: number, secDigits: number): [number, number, string] {
  const a = Math.abs(v);
  let d = Math.floor(a), m = Math.floor((a - d) * 60);
  let s = ((a - d) * 60 - m) * 60;
  if (Number(s.toFixed(secDigits)) >= 60) { s = 0; m += 1; }
  if (m >= 60) { m = 0; d += 1; }
  return [d, m, s.toFixed(secDigits)];
}
/** "40°25′00.5″ N, 3°42′13.7″ W". */
export function fmtDms([lat, lon]: LatLon): string {
  const one = (v: number, h: string) => { const [d, m, s] = dms(v, 1); return `${d}°${String(m).padStart(2, '0')}′${s.padStart(4, '0')}″ ${h}`; };
  return `${one(lat, hemiLat(lat))}, ${one(lon, hemiLon(lon))}`;
}
/** "40°25.008′ N, 3°42.228′ W" (degrees and decimal minutes, as on a GPS). */
export function fmtDdm([lat, lon]: LatLon): string {
  const one = (v: number, h: string) => {
    const a = Math.abs(v);
    let d = Math.floor(a), m = ((a - d) * 60).toFixed(3);
    if (Number(m) >= 60) { d += 1; m = (0).toFixed(3); }
    return `${d}°${m.padStart(6, '0')}′ ${h}`;
  };
  return `${one(lat, hemiLat(lat))}, ${one(lon, hemiLon(lon))}`;
}
/** "30T 440298 4474258" (null near the poles). */
export function fmtUtm([lat, lon]: LatLon): string | null {
  const u = toUtm(lat, lon);
  return u && `${u.zone}${u.band} ${Math.floor(u.e)} ${Math.floor(u.n)}`;
}
/** The place's antipode: the point straight through the Earth's centre. */
export const antipode = ([lat, lon]: LatLon): LatLon => [-lat, norm(lon + 180)];
