#!/usr/bin/env node
// Tenochtitlan in 3D (Phase 7, docs/pompeii-3d-plan.md): what OpenStreetMap maps today where the island was, kept as
// osm-tenochtitlan.json for build-plan.mjs (today's buildings round the two dug-out places) and land.mjs (the streets). Metres east (x)
// and north (y) of 19.435 N, 99.1314 W, the Great Temple. The data is © OpenStreetMap contributors, under the Open Database Licence
// (ODbL); so is the extract. Nothing of 1519 comes from it: that is Prem's (prem.ts), under another licence.
//   node scripts/data/city3d/tenochtitlan/extract.mjs           reads .cache/city3d/tenochtitlan/osm
//   node scripts/data/city3d/tenochtitlan/extract.mjs --fetch   downloads it first: three calls to Overpass, about 10 MB
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ringArea } from '../geom.mjs';

const DIR = '.cache/city3d/tenochtitlan/osm', BOX = '(19.395,-99.175,19.470,-99.095)', UA = { 'User-Agent': 'city3d-research/1.0', 'Content-Type': 'application/x-www-form-urlencoded' };
const Q = {
  streets: `(way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|pedestrian)$"]${BOX};way["historic"]${BOX};way["building"="ruins"]${BOX};way["barrier"~"wall"](19.4335,-99.1330,19.4365,-99.1300););out tags geom;`,
  centre: '(way["building"](19.4305,-99.1365,19.4385,-99.1270);relation["building"](19.4305,-99.1365,19.4385,-99.1270);way["building"](19.4485,-99.1395,19.4535,-99.1345););out geom;',
  parks: `(way["leisure"~"^(park|garden|pitch|stadium)$"]${BOX};way["natural"="water"]${BOX};way["place"="square"]${BOX};way["landuse"~"^(grass|railway|cemetery|industrial)$"]${BOX};);out geom;`,
};
if (process.argv.includes('--fetch')) {
  mkdirSync(DIR, { recursive: true });
  for (const [k, q] of Object.entries(Q)) if (!existsSync(`${DIR}/${k}.json`)) {
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: UA, body: `data=${encodeURIComponent(`[out:json][timeout:80];${q}`)}`, signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error(`Overpass ${r.status}: try again later`);
    writeFileSync(`${DIR}/${k}.json`, await r.text());
  }
}
const read = (k) => { if (!existsSync(`${DIR}/${k}.json`)) { console.error(`missing ${k}.json: run with --fetch`); process.exit(1); } return JSON.parse(readFileSync(`${DIR}/${k}.json`, 'utf8')).elements; };
const LAT = 19.435, LON = -99.1314, KX = 111320 * Math.cos((LAT * Math.PI) / 180), KY = 110700, r1 = (v) => Math.round(v * 10) / 10;
const pts = (g) => g.filter(Boolean).map((p) => [r1((p.lon - LON) * KX), r1((p.lat - LAT) * KY)]), area = (r) => Math.abs(ringArea(r));
/** Corners that don't show left out. */
const thin = (l, d) => { const keep = new Uint8Array(l.length); keep[0] = keep[l.length - 1] = 1; const go = (a, b) => { let far = d, w = -1; const [x, y] = l[a], dx = l[b][0] - x, dy = l[b][1] - y, L = Math.hypot(dx, dy); for (let i = a + 1; i < b; i++) { const q = L ? Math.abs((l[i][0] - x) * dy - (l[i][1] - y) * dx) / L : Math.hypot(l[i][0] - x, l[i][1] - y); if (q > far) { far = q; w = i; } } if (w >= 0) { keep[w] = 1; go(a, w); go(w, b); } }; go(0, l.length - 1); return l.filter((_, i) => keep[i]); };

const out = { about: 'Mexico City today where Tenochtitlan stood, © OpenStreetMap contributors, ODbL 1.0. Made by scripts/data/city3d/tenochtitlan/extract.mjs.', origin: [LON, LAT], date: '2027-01-01', streets: {}, areas: [], buildings: [], ruins: [], walls: [], site: [] };
for (const e of read('streets')) {
  const t = e.tags ?? {}, l = e.geometry && pts(e.geometry);
  if (!l) continue;
  if (t.highway) { if (!/tunnel/.test(Object.keys(t).join())) (out.streets[t.highway] ??= []).push(thin(l, 1.2)); } else if (t.barrier && Math.hypot(...l[0]) < 130) out.walls.push(l);
  else if (t.historic === 'archaeological_site' && area(l) > 400) out.site.push({ id: `w${e.id}`, ring: l });
  else if (t.building === 'ruins' || t.historic === 'ruins') { const [x, y] = l[0]; if (x > -960 && x < -460 && y > 1690 && y < 2200) out.ruins.push({ id: `w${e.id}`, ring: l }); else if (/Eh[eé]catl/.test(t.name ?? '')) out.ruins.push({ id: `w${e.id}`, ring: l }); }
}
for (const e of read('parks')) {
  const t = e.tags, l = e.geometry && thin(pts(e.geometry), 1.5), kind = t.natural === 'water' ? 'water' : t.place === 'square' ? 'square' : t.leisure ?? t.landuse;
  if (l?.length > 3 && area(l) > (kind === 'garden' || kind === 'grass' || kind === 'pitch' ? 900 : 300)) out.areas.push({ kind, pts: l, ...(t.name ? { name: t.name } : {}) });
}
for (const e of read('centre')) {
  const t = e.tags ?? {}, rings = e.geometry ? [pts(e.geometry)] : (e.members ?? []).filter((m) => m.geometry).sort((a, b) => (a.role === 'outer' ? 0 : 1) - (b.role === 'outer' ? 0 : 1)).map((m) => pts(m.geometry)), h = parseFloat(t.height), f = parseFloat(t['building:levels']);
  const closed = rings.filter((r) => r.length > 3 && Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 0.2).map((r) => thin(r, 0.4));
  if (!closed.length || area(closed[0]) < 25 || t.building === 'roof' || t.building === 'ruins') continue;
  out.buildings.push({ id: `${e.type[0]}${e.id}`, rings: closed.slice(0, 1).concat(closed.slice(1).filter((r) => area(r) > 20)), ...(t.name ? { name: t.name } : {}), ...(h > 0 ? { h } : {}), ...(f > 0 ? { f } : {}), ...(/church|cathedral|chapel|temple/.test(t.building) || t.amenity === 'place_of_worship' ? { church: 1 } : {}) });
}
writeFileSync('scripts/data/city3d/tenochtitlan/osm-tenochtitlan.json', JSON.stringify(out) + '\n');
console.log(Object.entries(out.streets).map(([k, l]) => `${k} ${l.length}`).join(', '), `; areas ${out.areas.length}, buildings ${out.buildings.length}, ruins ${out.ruins.length}, walls ${out.walls.length}, sites ${out.site.map((s) => s.id)}; ${(JSON.stringify(out).length / 1e6).toFixed(2)} MB`);
