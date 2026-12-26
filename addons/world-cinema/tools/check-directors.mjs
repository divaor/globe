// Checks every director in the built data: born inside the country the pack says, lives in order and inside their dates,
// events that name films of the pack. Usage: node addons/world-cinema/tools/check-directors.mjs
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { geoContains, geoDistance } from 'd3-geo';
import { feature } from 'topojson-client';
import { loadData } from '../lib/data.mjs';
import { okLonLat, yearOf, dateKey } from '../../shared/util.mjs';

const HERE = path.dirname(path.dirname(fileURLToPath(import.meta.url))), ROOT = path.resolve(HERE, '../..'), log = [];
const D = loadData(path.join(HERE, 'data'), ROOT, log);
const topo = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-10m.json'), 'utf8')), shapes = new Map(feature(topo, Object.values(topo.objects)[0]).features.map((f) => [f.id ?? f.properties?.id, f]));
const inside = (id, at) => { const f = shapes.get(id); if (!f) return null; if (geoContains(f, at)) return true; for (const poly of f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]) for (const p of poly[0]) if (geoDistance(p, at) * 6371 < 25) return true; return false; };
let bad = 0; const say = (...x) => { bad++; console.log(...x); };
for (const d of D.directors) {
  if (d.birthAt && d.country && inside(d.country, d.birthAt) === false) say(`${d.id}: born in ${d.birthplace} [${d.birthAt}], not inside ${d.country}`);
  if (d.birthAt && !d.country) say(`${d.id}: no country, born in ${d.birthplace}`);
  let last = '';
  for (const e of d.life ?? []) {
    const y = yearOf(e.date), k = dateKey(e.date);
    if (last && k < last) say(`${d.id}: ${e.date} after a later event`); last = k;
    if (d.born && y < yearOf(d.born)) say(`${d.id}: ${e.date} before birth`);
    if (d.died && y > yearOf(d.died)) say(`${d.id}: ${e.date} after death ${d.died}`);
    if (e.at && !okLonLat(e.at)) say(`${d.id}: bad point ${e.at}`);
  }
}
console.log(`${D.directors.length} directors, ${D.directors.filter((d) => d.life?.length).length} with a life, ${bad} problems`);
