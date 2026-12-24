#!/usr/bin/env node
// Pompeii in 3D, outside the walls (Phase 4, step 3): what OpenStreetMap maps of the road of tombs before the Herculaneum
// Gate, the Villas of Diomedes and of the Mysteries, and the farm at Villa Regina, kept as osm-villas.json for
// build-villas.mjs. Metres east (x) and north (y) of the same origin as the town's (extract-city.mjs). The data is
// © OpenStreetMap contributors, under the Open Database Licence (ODbL); so is the extract.
//   node scripts/data/city3d/pompeii/extract-villas.mjs           reads .cache/city3d/villas/*.xml
//   node scripts/data/city3d/pompeii/extract-villas.mjs --fetch   downloads them first from the OSM API (7 small calls, one at
//                                                                 a time, 4 MB in all)
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { readOsm, relationRings, localPlane } from '../osm.mjs';

const CACHE = '.cache/city3d/villas', UA = 'AtlasGlobe-research/1.0 (https://example.org)';
const X0 = 14.4720, X1 = 14.4828, Y0 = 40.7508, Y1 = 40.7562, tiles = [{ f: `${CACHE}/r00.xml`, b: [14.4685, 40.759, 14.473, 40.7625].map((v) => v.toFixed(5)) }];
for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) tiles.push({ f: `${CACHE}/v${i}${j}.xml`, b: [X0 + ((X1 - X0) * i) / 3, Y0 + ((Y1 - Y0) * j) / 2, X0 + ((X1 - X0) * (i + 1)) / 3, Y0 + ((Y1 - Y0) * (j + 1)) / 2].map((v) => v.toFixed(5)) });
if (process.argv.includes('--fetch')) {
  mkdirSync(CACHE, { recursive: true });
  for (const t of tiles) {
    if (existsSync(t.f)) continue;
    const r = await fetch(`https://api.openstreetmap.org/api/0.6/map?bbox=${t.b.join(',')}`, { headers: { 'User-Agent': UA } });
    if (!r.ok) throw new Error(`OSM API ${r.status} for ${t.f}`);
    writeFileSync(t.f, await r.text());
    await new Promise((ok) => setTimeout(ok, 2500));
  }
}
for (const t of tiles) if (!existsSync(t.f)) { console.error(`missing ${t.f}: run with --fetch`); process.exit(1); }

const { nodes, ways, relations } = readOsm(...tiles.map((t) => t.f));
const { origin } = JSON.parse(readFileSync('scripts/data/city3d/pompeii/osm-city.json', 'utf8'));
const P = localPlane(...origin), r2 = (v) => Math.round(v * 100) / 100;
const ptsOf = (ids) => ids.map((id) => { const n = nodes.get(id); return n ? P.xy(n.lon, n.lat).map(r2) : null; }).filter(Boolean);
const mid = (p) => [0, 1].map((k) => p.reduce((a, q) => a + q[k], 0) / p.length), within = (p, [x0, y0, x1, y1]) => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1;
const rel = (id) => { const rr = relationRings(relations.get(id), ways); return { outer: ptsOf(rr.outer[0]), inner: rr.inner.map(ptsOf) }; };

// The road of tombs: from the Herculaneum Gate to the Villa of Diomedes, and what lines it.
const STREET = [-770, 184, -588, 322], out = {
  about: "OpenStreetMap's map of the road of tombs, the villas of Diomedes and of the Mysteries and the farm at Villa Regina, outside Pompeii, in metres east (x) and north (y) of the crossing of Via dell'Abbondanza and Via Stabiana; made by scripts/data/city3d/pompeii/extract-villas.mjs.",
  licence: '© OpenStreetMap contributors, Open Database Licence (ODbL) 1.0, https://www.openstreetmap.org/copyright',
  origin, road: ptsOf(ways.get('28906338').nd), tombs: [], walls: [], colonne: ptsOf(ways.get('632159744').nd),
  misteri: { ...rel('8758442'), walls: [] }, diomede: { walls: [], parts: [] }, regina: { ...rel('6005685'), vines: ['1230958964', '1230958965'].map((id) => ptsOf(ways.get(id).nd)) },
};
for (const w of ways.values()) {
  const pts = ptsOf(w.nd), t = w.tags;
  if (pts.length < 2) continue;
  const c = mid(pts);
  if (within(c, STREET)) {
    if (t.historic === 'tomb') out.tombs.push({ id: w.id, ...(t.name ? { name: t.name } : {}), ...(t.barrier ? { open: 1 } : {}), poly: pts });
    else if (t.barrier === 'wall') out.walls.push(pts);
  } else if (within(c, [-850, 218, -768, 296]) && (t.barrier === 'wall' || t.ruins)) (t.ruins ? out.diomede.parts : out.diomede.walls).push(pts);
  else if (within(c, [-935, 370, -848, 462]) && t.barrier === 'wall') out.misteri.walls.push(pts);
}
writeFileSync('scripts/data/city3d/pompeii/osm-villas.json', JSON.stringify(out) + '\n');
console.log(`road ${out.road.length} points, tombs ${out.tombs.length}, walls ${out.walls.length}; Diomedes ${out.diomede.walls.length} walls; Mysteries ${out.misteri.outer.length} corners, ${out.misteri.inner.length} courts, ${out.misteri.walls.length} walls; Regina ${out.regina.outer.length} corners`);
