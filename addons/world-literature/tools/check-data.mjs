// Checks the world-literature data where a model's memory most often slips: every writer's birth and death point, and
// every book's setting, must lie in the country given (the app's own 1:50m country shapes, with 30 km of slack for
// coasts and borders); life events must be in date order; a book must not come out before its writer was born or long
// after they died; no two works may share a writer and a title; character and journey points must be on the map.
// Usage: node addons/world-literature/tools/check-data.mjs [--data <folder>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoContains, geoDistance } from 'd3-geo';
import * as topo from 'topojson-client';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const argv = process.argv.slice(2);
const DATA = argv.includes('--data') ? path.resolve(argv[argv.indexOf('--data') + 1]) : path.join(HERE, '../data');
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-50m.json'), 'utf8'));
const feats = raw.type === 'Topology' ? topo.feature(raw, raw.objects[Object.keys(raw.objects)[0]]).features : raw.features;
const idOf = (f) => f.properties?.iso3 ?? f.properties?.ISO_A3 ?? f.properties?.adm0_a3 ?? f.id;
const shapes = new Map();
for (const f of feats) { const i = idOf(f); if (!shapes.has(i)) shapes.set(i, []); shapes.get(i).push(f); }
const read = (dir) => (fs.existsSync(path.join(DATA, dir)) ? fs.readdirSync(path.join(DATA, dir)).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(fs.readFileSync(path.join(DATA, dir, f), 'utf8'))) : []);
const kmTo = (pt, fs2) => {
  if (fs2.some((f) => geoContains(f, pt))) return 0;
  let best = Infinity;
  for (const f of fs2) { const g = f.geometry; const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; for (const poly of polys) for (const ring of poly) for (const v of ring) best = Math.min(best, geoDistance(pt, v) * 6371); }
  return best;
};
const yearOf = (d) => { const m = /^(-?\d{1,4})/.exec(String(d ?? '')); return m ? parseInt(m[1], 10) : null; };
const problems = [];
const inCountry = (pt, iso, what) => {
  if (!pt || !iso) return;
  const s = shapes.get(iso);
  if (!s) { problems.push(`${what}: no country shape for ${iso}`); return; }
  // Crimea: the map's shapes draw it inside Russia; its places are filed under Ukraine.
  if (iso === 'UKR' && pt[0] > 32.4 && pt[0] < 36.7 && pt[1] > 44.3 && pt[1] < 46.3) return;
  const d = kmTo(pt, s);
  if (d > 30) { const inside = feats.filter((f) => geoContains(f, pt)).map(idOf); problems.push(`${what} ${JSON.stringify(pt)}: ${Math.round(d)} km outside ${iso}; the point is in ${inside.join(',') || 'the sea'}`); }
};
const authors = read('authors');
const byId = new Map(authors.map((a) => [a.id, a]));
for (const a of authors) {
  inCountry(a.birthAt, a.country, `${a.id} birth (${a.birthplace})`);
  inCountry(a.deathAt, a.deathCountry, `${a.id} death (${a.deathplace})`);
  let last = -Infinity;
  for (const e of a.life ?? []) { const y = yearOf(e.date); if (y < last) problems.push(`${a.id}: life event "${e.title}" (${e.date}) is earlier than the one before`); last = Math.max(last, y ?? last); }
  const b = yearOf(a.born), d = yearOf(a.died);
  if (b != null && d != null && (d < b || d - b > 105)) problems.push(`${a.id}: born ${a.born}, died ${a.died}`);
}
const seen = new Map();
const works = read('works');
for (const w of works) {
  const k = `${w.author}|${String(w.title).toLowerCase()}`;
  if (seen.has(k)) problems.push(`works ${seen.get(k)} and ${w.id}: same writer and title`); else seen.set(k, w.id);
  if (w.setting?.at && w.setting.country) inCountry(w.setting.at, w.setting.country, `${w.id} setting (${w.setting.place})`);
  const a = byId.get(w.author), y = yearOf(w.year);
  if (a && y != null) {
    const b = yearOf(a.born), d = yearOf(a.died);
    if (b != null && y < b + 8 && !a.bornApprox) problems.push(`${w.id}: published ${w.year}, writer born ${a.born}`);
    if (d != null && y > d + 60) problems.push(`${w.id}: published ${w.year}, writer died ${a.died} (a posthumous work? check)`);
  }
  for (const p of [...(w.places ?? []), ...(w.journey ?? []), ...(w.characters ?? [])]) if (p.at && !(Array.isArray(p.at) && Math.abs(p.at[0]) <= 180 && Math.abs(p.at[1]) <= 90)) problems.push(`${w.id}: bad point ${JSON.stringify(p.at)} (${p.name ?? p.place})`);
}
for (const p of problems) console.log(p);
console.log(`${authors.length} writers and ${works.length} works checked: ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
process.exitCode = problems.length ? 1 : 0;
