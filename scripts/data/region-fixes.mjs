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

/** Two provinces of Ecuador that carry each other's names and codes: Ambato lies in Tungurahua, Tena in Napo. */
const SWAP = { Napo: { name: 'Tungurahua', iso: 'EC-T', at: [-78.52, -1.27] }, Tungurahua: { name: 'Napo', iso: 'EC-N', at: [-77.74, -0.62] } };
/** A Natural Earth province with its right names (the properties of the source file, changed in place). */
export function fixProvince(p) {
  const s = p.adm0_a3 === 'ECU' ? SWAP[p.name] : undefined;
  if (s) { for (const k of Object.keys(p)) if (/^name(_|$)/.test(k) && p[k] === p.name) p[k] = s.name; p.name = s.name; p.iso_3166_2 = s.iso; }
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
/** A city's region: what the source says, corrected. `within(country, lon, lat)` names the province around a point. */
export function cityRegion(country, name, lon, lat, says, within) {
  const own = BY_NAME[`${country}:${name}`];
  if (own) return own;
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
  const near = (p, s) => Math.hypot(p.lx - s.at[0], p.ly - s.at[1]) < 0.3;
  const adm = read('base/admin1.json'), ecu = read('regions/ECU.json');
  let n = 0;
  for (const g of adm.objects.admin1.geometries) { const p = g.properties, s = p.a === 'ECU' ? Object.values(SWAP).find((s) => near(p, s)) : undefined; if (s && p.n !== s.name) { wrong.push(`ECU ${p.n} is ${s.name}`); p.n = p.es = s.name; n++; } }
  if (n) save('base/admin1.json', adm);
  n = 0;
  for (const g of ecu.objects.regions.geometries) { const p = g.properties, s = Object.values(SWAP).find((s) => near(p, s)); if (s && p.n !== s.name) { wrong.push(`regions/ECU ${p.n} is ${s.name}`); p.n = p.es = s.name; p.id = s.iso; n++; } }
  if (n) save('regions/ECU.json', ecu);
  const c = read('base/cities.json'), at = provinceAt(adm);
  n = 0;
  for (const r of c.rows) { const to = cityRegion(r[8], r[2], r[0], r[1], r[10], at); if (to !== r[10]) { wrong.push(`${r[2]} (${r[8]}): ${r[10]} → ${to}`); r[10] = to; n++; } }
  if (n) save('base/cities.json', c);
  console.log(wrong.length ? `${check ? 'wrong' : 'corrected'}: ${wrong.length}\n  ${wrong.join('\n  ')}` : 'regions: right');
  if (check && wrong.length) process.exit(1);
}
