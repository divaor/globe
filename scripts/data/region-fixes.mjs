#!/usr/bin/env node
/**
 * Mistakes of Natural Earth's data about regions, corrected (v0.110.0). build-base.mjs and build-regions.mjs use it;
 * run by itself it corrects the built files (public/data/base/{admin1,cities}.json and public/data/regions/ECU.json),
 * and with --check it only says whether they are right.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';

/**
 * Regions that carry the name and code of another one, by the code they have in the source: [right code, name, English
 * and Spanish name, label point]. Ecuador: Ambato lies in Tungurahua, Tena in Napo. Eritrea: Asmara is in Maekel, Keren
 * in Anseba, Mendefera in Debub, Massawa and Nakfa on the Northern Red Sea. Guyana: Lethem is in Upper Takutu, Georgetown
 * in Demerara-Mahaica, Linden in Upper Demerara... Slovenia: two neighbours on the Sotla. (GeoNames' name for each
 * shape, which the source has too, and Wikidata's coordinates agree.)
 */
const MOVED = {
  'EC-N': ['EC-T', 'Tungurahua', 'Tungurahua', 'Tungurahua', [-78.52, -1.27]],
  'EC-T': ['EC-N', 'Napo', 'Napo', 'Napo', [-77.74, -0.62]],
  'ER-DU': ['ER-SK', 'Semenawi Keyih Bahri', 'Northern Red Sea', 'Semenawi Keyih Bahri', [40.17, 15.62]],
  'ER-SK': ['ER-AN', 'Anseba', 'Anseba', 'Anseba', [37.92, 16.63]],
  'ER-MA': ['ER-DU', 'Debub', 'Debub', 'Debub', [38.97, 14.86]],
  'ER-AN': ['ER-MA', 'Maekel', 'Maekel', 'Maekel', [39.06, 15.28]],
  'GY-MA': ['GY-EB', 'East Berbice-Corentyne', 'East Berbice-Corentyne', 'Berbice Oriental-Corentyne', [-57.49, 2.57]],
  'GY-PM': ['GY-CU', 'Cuyuni-Mazaruni', 'Cuyuni-Mazaruni', 'Cuyuni-Mazaruni', [-59.98, 6.18]],
  'GY-UD': ['GY-UT', 'Upper Takutu-Upper Essequibo', 'Upper Takutu-Upper Essequibo', 'Alto Tacutu-Alto Esequibo', [-58.96, 2.67]],
  'GY-DE': ['GY-ES', 'Essequibo Islands-West Demerara', 'Essequibo Islands-West Demerara', 'Islas Esequibo-Demerara Occidental', [-58.38, 6.54]],
  'GY-CU': ['GY-PM', 'Pomeroon-Supenaam', 'Pomeroon-Supenaam', 'Pomeroon-Supenaam', [-58.82, 7.17]],
  'GY-UT': ['GY-UD', 'Upper Demerara-Berbice', 'Upper Demerara-Berbice', 'Alto Demerara-Berbice', [-58.25, 5.36]],
  'GY-EB': ['GY-DE', 'Demerara-Mahaica', 'Demerara-Mahaica', 'Demerara-Mahaica', [-58.09, 6.56]],
  'GY-ES': ['GY-MA', 'Mahaica-Berbice', 'Mahaica-Berbice', 'Mahaica-Berbice', [-57.83, 6.24]],
  'SI-092': ['SI-149', 'Bistrica ob Sotli', 'Bistrica ob Sotli', 'Bistrica ob Sotli', [15.65, 46.05]],
  'SI-149': ['SI-092', 'Podcetrtek', 'Podčetrtek', 'Podčetrtek', [15.58, 46.15]],
};
const HAS = { EC: 'ECU', ER: 'ERI', GY: 'GUY', SI: 'SVN' };
/** A Natural Earth province with its right names (the properties of the source file, changed in place). */
export function fixProvince(p) {
  const m = HAS[p.iso_3166_2?.slice(0, 2)] === p.adm0_a3 ? MOVED[p.iso_3166_2] : undefined;
  if (m) { for (const k of Object.keys(p)) if (/^name_/.test(k)) p[k] = k === 'name_es' ? m[3] : m[2]; p.iso_3166_2 = m[0]; p.name = m[1]; }
  return p;
}

/** Cities filed under a neighbour: the wrong regions, by country. */
const NEIGHBOUR = {
  ALB: ['Durrës'], ARG: ['Ciudad de Buenos Aires'], CHN: ['Gansu'], GBR: ['Moray', 'Aberdeen'], IRN: ['Tehran'], KGZ: ['Bishkek'],
  KOR: ['Daegu', 'Gwangju'], NER: ['Niamey'], PER: ['Callao'], PRY: ['Asunción'], SYR: ['Damascus'], ZMB: ['Northern'],
};
/** …and only when they lie in one of these. */
const INSIDE = {
  ALB: ['Tirana', 'Tiranë', 'Tirana County'], ARG: ['Buenos Aires', 'Buenos Aires Province'], CHN: ['Qinghai'], GBR: ['Orkney', 'Orkney Islands', 'Shetland', 'Shetland Islands'], IRN: ['Alborz', 'Alborz Province'],
  KGZ: ['Chuy', 'Chuy Region', 'Chüy', 'Chüy Region'], KOR: ['North Gyeongsang', 'South Jeolla'], NER: ['Tillabéri', 'Tillabéri Region'], PER: ['Puno'], PRY: ['Central', 'Central Department'], SYR: ['Rif Dimashq', 'Rif Dimashq Governorate', 'Rif-dimashq Governorate'], ZMB: ['Muchinga', 'Muchinga Province'],
};
/** By name: the capital, a district of its own; Viedma, on the river that is the border; Ecuador's two capitals. */
const BY_NAME = { 'ARG:Buenos Aires': 'Ciudad de Buenos Aires', 'ARG:Viedma': 'Río Negro', 'ECU:Ambato': 'Tungurahua', 'ECU:Tena': 'Napo' };
/** Countries whose regions had moved names: every city is looked up on the map (a port outside the drawn coast keeps its own). */
const WHOLE = ['ERI', 'GUY'], OWN = { 'Debubawi Keyih Bahri': 'Southern Red Sea' };
/** A city's region: what the source says, corrected. `within(country, lon, lat)` names the province around a point. */
export function cityRegion(country, name, lon, lat, says, within) {
  const own = BY_NAME[`${country}:${name}`];
  if (own) return own;
  if (WHOLE.includes(country)) return within(country, lon, lat) ?? OWN[says] ?? says;
  if (!NEIGHBOUR[country]?.includes(says)) return says;
  const p = within(country, lon, lat);
  return p && INSIDE[country].includes(p) ? p : says;
}

const inRing = (x, y, r) => { let c = false; for (let i = 0; i < r.length - 1; i++) { const [x1, y1] = r[i], [x2, y2] = r[i + 1]; if ((y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) c = !c; } return c; };
export function provinceAt(topo) {
  const by = new Map();
  for (const f of feature(topo, topo.objects.admin1).features) { const a = f.properties.a; if (!by.has(a)) by.set(a, []); if (f.geometry) by.get(a).push(f); }
  return (a, x, y) => by.get(a)?.find((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).some((p) => inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h))))?.properties.n;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const D = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/data'), read = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), check = process.argv.includes('--check');
  const wrong = [], save = (f, j) => { if (!check) fs.writeFileSync(path.join(D, f), JSON.stringify(j)); };
  const near = (p, m) => Math.hypot(p.lx - m[4][0], p.ly - m[4][1]) < 0.02;
  const right = (code, p) => (HAS[code.slice(0, 2)] === (p.a ?? 'ECU')) && near(p, MOVED[code]);
  const adm = read('base/admin1.json'), ecu = read('regions/ECU.json');
  let n = 0;
  for (const g of adm.objects.admin1.geometries) {
    const p = g.properties, m = MOVED[Object.keys(MOVED).find((k) => right(k, p))];
    if (m && (p.n !== m[2] || p.es !== m[3])) { wrong.push(`${p.a} ${p.n} is ${m[2]}`); p.n = m[2]; p.es = m[3]; n++; }
  }
  if (n) save('base/admin1.json', adm);
  n = 0;
  for (const g of ecu.objects.regions.geometries) {
    const p = g.properties, m = MOVED[['EC-N', 'EC-T'].find((k) => Math.hypot(p.lx - MOVED[k][4][0], p.ly - MOVED[k][4][1]) < 0.3)];
    if (m && p.n !== m[2]) { wrong.push(`regions/ECU ${p.n} is ${m[2]}`); p.n = p.es = m[2]; p.id = m[0]; n++; }
  }
  if (n) save('regions/ECU.json', ecu);
  const c = read('base/cities.json'), at = provinceAt(adm);
  n = 0;
  for (const r of c.rows) { const to = cityRegion(r[8], r[2], r[0], r[1], r[10], at); if (to !== r[10]) { wrong.push(`${r[2]} (${r[8]}): ${r[10]} → ${to}`); r[10] = to; n++; } }
  if (n) save('base/cities.json', c);
  console.log(wrong.length ? `${check ? 'wrong' : 'corrected'}: ${wrong.length}\n  ${wrong.join('\n  ')}` : 'regions: right');
  if (check && wrong.length) process.exit(1);
}
