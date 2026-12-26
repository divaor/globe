// Compares the points of everything in the data that names a place: the same name far apart means one of them is wrong.
// Also checks places and cities against the borders of the country they give. Usage: node addons/world-cinema/tools/check-points.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoContains, geoDistance } from 'd3-geo';
import { feature } from 'topojson-client';
import { okLonLat, fold } from '../../shared/util.mjs';

const HERE = path.dirname(path.dirname(fileURLToPath(import.meta.url))), DATA = path.join(HERE, 'data'), ROOT = path.resolve(HERE, '../..');
const topo = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-10m.json'), 'utf8')), shapes = new Map(feature(topo, Object.values(topo.objects)[0]).features.map((f) => [f.id ?? f.properties?.id, f]));
const cities = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/cities.json'), 'utf8')).rows;
const inside = (id, at) => { const f = shapes.get(id); if (!f) return null; if (geoContains(f, at)) return true; for (const poly of f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]) for (const p of poly[0]) if (geoDistance(p, at) * 6371 < 30) return true; return false; };
const seen = new Map(), add = (name, at, where) => { if (!name || !okLonLat(at)) return; const k = fold(name).trim(); if (k.length < 4) return; (seen.get(k) ?? seen.set(k, []).get(k)).push({ at, where, name }); };
const walk = (o, where) => {
  if (Array.isArray(o)) { o.forEach((x) => walk(x, where)); return; }
  if (!o || typeof o !== 'object') return;
  const w = o.id && typeof o.id === 'string' ? `${where.split(' > ')[0]} > ${o.id}` : where;
  if (okLonLat(o.at)) add(o.place ?? o.name ?? o.label, o.at, w);
  if (okLonLat(o.at) && /^[A-Z]{3}$/.test(o.country ?? '') && inside(o.country, o.at) === false) console.log(`outside ${o.country}: ${o.place ?? o.name} [${o.at}] (${w})`);
  for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v, w);
};
for (const d of ['films', 'learning', 'places', 'stories', 'directors']) if (fs.existsSync(path.join(DATA, d))) for (const f of fs.readdirSync(path.join(DATA, d)).sort()) walk(JSON.parse(fs.readFileSync(path.join(DATA, d, f), 'utf8')), d);
let n = 0, far = 0;
const only = process.argv.includes('--all') ? null : new Set(['learning', 'places', 'stories', 'directors']);
for (const [, xs] of seen) {
  n += xs.length; if (xs.length < 2) continue;
  for (const x of xs) { if (only && !only.has(x.where.split(' > ')[0])) continue; const others = xs.filter((y) => y !== x), near = others.filter((y) => geoDistance(x.at, y.at) * 6371 < 60); if (!near.length) { far++; const o = others[0]; console.log(`${x.name}: [${x.at}] (${x.where}) but [${o.at}] (${o.where}), ${Math.round(geoDistance(x.at, o.at) * 6371)} km`); } }
}
const big = new Map(); for (const r of cities) { const k = fold(r[2]); (big.get(k) ?? big.set(k, []).get(k)).push([r[0], r[1]]); }
for (const [k, xs] of seen) { const first = k.split(',')[0].trim(), c = big.get(first); if (!c) continue; for (const x of xs) { if (only && !only.has(x.where.split(' > ')[0])) continue; const d = Math.min(...c.map((p) => (okLonLat(p) ? geoDistance(p, x.at) * 6371 : 1e9))); if (d > 80 && d < 1e8) { far++; console.log(`city ${x.name}: [${x.at}] (${x.where}) is ${Math.round(d)} km from the app's ${first}`); } } }
console.log(`${n} named points, ${far} to look at`);
