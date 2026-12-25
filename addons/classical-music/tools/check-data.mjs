// Checks the classical-music data where a model's memory most often slips: every composer's birth and death point
// must lie in the country given (the app's own 1:50m country shapes, with 25 km of slack for coasts and borders),
// life events must be in date order, and no two works may share a composer and a title.
// Usage: node addons/classical-music/tools/check-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoContains, geoDistance } from 'd3-geo';
import * as topo from 'topojson-client';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const DATA = path.join(HERE, '../data');
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-50m.json'), 'utf8'));
const feats = raw.type === 'Topology' ? topo.feature(raw, raw.objects[Object.keys(raw.objects)[0]]).features : raw.features;
const idOf = (f) => f.properties?.iso3 ?? f.properties?.ISO_A3 ?? f.properties?.adm0_a3 ?? f.id;
const shapes = new Map();
for (const f of feats) { const i = idOf(f); if (!shapes.has(i)) shapes.set(i, []); shapes.get(i).push(f); }
const read = (dir) => fs.readdirSync(path.join(DATA, dir)).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(fs.readFileSync(path.join(DATA, dir, f), 'utf8')));
// Distance in km from a point to a country (0 inside): to the nearest vertex of its rings.
const kmTo = (pt, fs2) => {
  if (fs2.some((f) => geoContains(f, pt))) return 0;
  let best = Infinity;
  for (const f of fs2) {
    const g = f.geometry; const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    for (const poly of polys) for (const ring of poly) for (const v of ring) best = Math.min(best, geoDistance(pt, v) * 6371);
  }
  return best;
};
const problems = [];
const composers = read('composers');
for (const c of composers) {
  for (const [pt, iso, what, place] of [[c.birthAt, c.country, 'birth', c.birthplace], [c.deathAt, c.deathCountry, 'death', c.deathplace]]) {
    if (!pt || !iso) continue;
    const s = shapes.get(iso);
    if (!s) { problems.push(`${c.id}: no country shape for ${iso}`); continue; }
    const d = kmTo(pt, s);
    if (d > 25) {
      const inside = feats.filter((f) => geoContains(f, pt)).map(idOf);
      problems.push(`${c.id} ${what} (${place}) ${JSON.stringify(pt)}: ${Math.round(d)} km outside ${iso}; the point is in ${inside.join(',') || 'the sea'}`);
    }
  }
  let last = -Infinity;
  for (const e of c.life ?? []) { const y = parseInt(e.date, 10); if (y < last) problems.push(`${c.id}: life event "${e.title}" (${e.date}) is earlier than the one before`); last = Math.max(last, y); }
}
const seen = new Map();
for (const w of read('works')) { const k = `${w.composer}|${String(w.name).toLowerCase()}|${w.catalog ?? ''}`; if (seen.has(k)) problems.push(`works ${seen.get(k)} and ${w.id}: same composer, title and catalogue`); else seen.set(k, w.id); }
for (const p of problems) console.log(p);
console.log(`${composers.length} composers checked: ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
process.exitCode = problems.length ? 1 : 0;
