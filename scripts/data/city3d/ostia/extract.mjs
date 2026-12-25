#!/usr/bin/env node
// Ostia in 3D (Phase 6, docs/pompeii-3d-plan.md): what OpenStreetMap maps of the dug-out town and of the country round it
// today, kept as scripts/data/city3d/ostia/osm-ostia.json for build-plan.mjs and land.mjs. The walls of Ostia are drawn there
// as thin outlines of their own (both faces) or as single lines; many buildings are an outline and a name only, some
// blocks are not mapped yet. Metres east (x) and north (y) of the crossing of the Decumanus and the Cardo Maximus in the forum.
// The data is © OpenStreetMap contributors, under the Open Database Licence (ODbL); so is the extract.
//
//   node scripts/data/city3d/ostia/extract.mjs           reads .cache/city3d/ostia/map
//   node scripts/data/city3d/ostia/extract.mjs --fetch   downloads it first: 8 small calls to the OSM API, two at a time, and
//                                                        one to Overpass for the coast and the land use round about
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { readOsm, relationRings, localPlane } from '../osm.mjs';
import { ringArea } from '../geom.mjs';

const CACHE = '.cache/city3d/ostia/map', UA = { 'User-Agent': 'city3d-research/1.0' };
const X0 = 12.2770, X1 = 12.3010, Y0 = 41.7490, Y1 = 41.7620, NX = 4, NY = 2;
const tiles = [];
for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) tiles.push({ f: `${CACHE}/t${i}${j}.xml`, b: [X0 + ((X1 - X0) * i) / NX, Y0 + ((Y1 - Y0) * j) / NY, X0 + ((X1 - X0) * (i + 1)) / NX, Y0 + ((Y1 - Y0) * (j + 1)) / NY].map((v) => v.toFixed(5)) });
const AROUND = `${CACHE}/around.json`, QUERY = `[out:json][timeout:25][maxsize:60000000][bbox:41.715,12.205,41.805,12.335];
(way[natural=coastline];way[natural~"^(water|wood|scrub|beach|sand|wetland|heath|grassland)$"];rel[natural=water];rel[natural=wood];
way[landuse~"^(residential|industrial|commercial|retail|farmland|farmyard|forest|meadow|orchard|vineyard|greenhouse_horticulture|grass|cemetery)$"];way[leisure~"^(park|golf_course|marina|nature_reserve)$"];
way[highway~"^(motorway|trunk|primary|secondary|tertiary)$"];way[aeroway~"^(runway|aerodrome|apron)$"];way[waterway~"^(river|canal)$"];);
out geom qt;`;
if (process.argv.includes('--fetch')) {
  mkdirSync(CACHE, { recursive: true });
  const due = tiles.filter((t) => !existsSync(t.f));
  await Promise.all([0, 1].map(async () => {
    for (let t; (t = due.shift());) {
      const r = await fetch(`https://api.openstreetmap.org/api/0.6/map?bbox=${t.b.join(',')}`, { headers: UA, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`OSM API ${r.status} for ${t.f}`);
      writeFileSync(t.f, await r.text());
    }
  }));
  if (!existsSync(AROUND)) {
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: `data=${encodeURIComponent(QUERY)}`, signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw new Error(`Overpass ${r.status}: try again later`);
    writeFileSync(AROUND, await r.text());
  }
}
for (const f of [...tiles.map((t) => t.f), AROUND]) if (!existsSync(f)) { console.error(`missing ${f}: run with --fetch`); process.exit(1); }

const { nodes, ways, relations } = readOsm(...tiles.map((t) => t.f));
/** The crossing of the two main streets, in the middle of the forum. */
export const ORIGIN = [12.288301, 41.754074];
const P = localPlane(...ORIGIN), r2 = (v) => Math.round(v * 100) / 100, r0 = (v) => Math.round(v);
const ptsOf = (ids) => ids.map((id) => nodes.get(id)).filter(Boolean).map((n) => P.xy(n.lon, n.lat).map(r2));
const per = (r) => { let s = 0; for (let i = 1; i < r.length; i++) s += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); return s; };
const nameOf = (t) => ({ ...(t.name ? { name: t.name } : {}), ...(t['name:en'] ? { en: t['name:en'] } : {}), ...(t.wikidata ? { q: t.wikidata } : {}) });

const out = {
  about: 'Ostia Antica and its surroundings today, © OpenStreetMap contributors, ODbL 1.0. Made by scripts/data/city3d/ostia/extract.mjs.', origin: ORIGIN, date: '2026-12-24',
  shapes: [], lines: [], outlines: [], points: [], streets: [], squares: [], townWalls: [], trees: [], rows: [], modern: { roads: [], buildings: [], areas: [] },
  around: { coast: [], water: [], areas: [], roads: [], river: [] },
};
/** The dug-out town and its tombs: from here on nothing but ruins (m). */
const near = (pts) => pts.some(([x, y]) => x > -760 && x < 800 && y > -520 && y < 520);
const area = (id, t, rings) => {
  const [outer] = rings, a = Math.abs(ringArea(outer)) - rings.slice(1).reduce((s, h) => s + Math.abs(ringArea(h)), 0), wide = (2 * a) / rings.reduce((s, h) => s + per(h), 0);
  const old = t.building === 'ruins' || (t.ruins && t.ruins !== 'no') || t.historic;
  if (t.barrier === 'city_wall' || t.historic === 'castle' || /Castello/.test(t.name ?? '')) { if (t.building) out.modern.buildings.push({ id, castle: 1, pts: outer }); return; }
  if (t.highway) { if (near(outer)) out.squares.push({ id, ...nameOf(t), rings }); return; }
  if (old && near(outer)) {
    // A wall's own shape, or the ground of a whole building?
    if (wide < 1.25 && !t.name) out.shapes.push({ id, rings });
    else { out.outlines.push({ id, ...nameOf(t), ...(t.archaeological_site ? { site: t.archaeological_site } : {}), ...(t.building && t.building !== 'yes' && t.building !== 'ruins' ? { building: t.building } : {}), rings }); if (t.barrier === 'wall') out.lines.push({ id, pts: outer }); }
    return;
  }
  if (t.building && !old) { out.modern.buildings.push({ id, ...(t.building === 'roof' ? { roof: 1 } : {}), ...(+t['building:levels'] ? { floors: +t['building:levels'] } : {}), pts: outer }); return; }
  const kind = t.natural ?? t.landuse ?? t.leisure;
  if (/^(water|wood|scrub|grassland|farmland|meadow|forest|grass|residential|park|pitch|harbour)$/.test(kind ?? '')) out.modern.areas.push({ kind, pts: outer.map((p) => p.map(r0)) });
};
for (const w of ways.values()) {
  const t = w.tags, pts = ptsOf(w.nd);
  if (pts.length < 2) continue;
  if (t.natural === 'tree_row') { out.rows.push(pts); continue; }
  const shut = w.nd[0] === w.nd.at(-1) && pts.length > 3;
  if (t.barrier === 'city_wall' && !shut) { out.townWalls.push({ id: `w${w.id}`, pts }); continue; }
  if (shut && (t.building || t.historic || t.ruins || t.natural || t.landuse || t.leisure || (t.highway && t.area === 'yes'))) { area(`w${w.id}`, t, [pts]); continue; }
  if ((t.barrier === 'wall' || t.barrier === 'retaining_wall') && near(pts)) { out.lines.push({ id: `w${w.id}`, pts }); continue; }
  if (t.highway) {
    const old = near(pts) && /^(pedestrian|footway|steps|path)$/.test(t.highway) && !/cycle/.test(t.bicycle ?? '');
    if (old && (t.name || t.highway === 'pedestrian')) out.streets.push({ id: `w${w.id}`, ...nameOf(t), cls: t.highway, pts });
    else if (old) out.streets.push({ id: `w${w.id}`, cls: 'path', pts });
    else out.modern.roads.push({ cls: t.highway, pts: pts.map((p) => p.map(r0)) });
  }
}
for (const r of relations.values()) {
  const t = r.tags;
  if (t.type !== 'multipolygon' || t.natural) continue;
  const g = relationRings(r, ways);
  if (!g) continue;
  for (const o of g.outer) area(`r${r.id}`, t, [ptsOf(o), ...g.inner.map(ptsOf)]);
}
for (const n of nodes.values()) if (n.tags.natural === 'tree') out.trees.push(P.xy(n.lon, n.lat).map((v) => Math.round(v * 10) / 10));
for (const n of nodes.values()) if (n.tags.name && (n.tags.historic || n.tags.archaeological_site || n.tags.tourism || n.tags.ruins)) { const at = P.xy(n.lon, n.lat).map(r2); if (near([at])) out.points.push({ id: `n${n.id}`, ...nameOf(n.tags), at }); }

// ---- the country round about, to a metre, with fewer corners (Douglas and Peucker, 3 m)
function thin(l, d = 3) {
  if (l.length < 3) return l;
  const keep = new Uint8Array(l.length); keep[0] = keep[l.length - 1] = 1;
  const go = (a, b) => {
    let m = 0, at = -1;
    const [x, y] = l[a], dx = l[b][0] - x, dy = l[b][1] - y, L = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) { const e = L ? Math.abs((l[i][0] - x) * dy - (l[i][1] - y) * dx) / L : Math.hypot(l[i][0] - x, l[i][1] - y); if (e > m) { m = e; at = i; } }
    if (m > d) { keep[at] = 1; go(a, at); go(at, b); }
  };
  go(0, l.length - 1);
  return l.filter((_, i) => keep[i]);
}
const wide = JSON.parse(readFileSync(AROUND, 'utf8')), geo = (g) => thin(g.map((p) => P.xy(p.lon, p.lat).map(r0)));
for (const e of wide.elements) {
  const t = e.tags ?? {};
  if (e.type === 'relation') { for (const m of e.members) if (m.role === 'outer' && m.geometry && t.natural === 'wood') out.around.areas.push({ kind: 'wood', open: 1, pts: geo(m.geometry) }); continue; }
  const pts = geo(e.geometry), shut = Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 1;
  if (t.natural === 'coastline') out.around.coast.push({ pts });
  else if (t.highway) out.around.roads.push({ cls: t.highway, pts });
  else if (t.waterway) out.around.water.push({ line: t.waterway, pts });
  else if (shut && pts.length > 3) (t.natural === 'water' ? out.around.water : out.around.areas).push({ kind: t.natural ?? t.landuse ?? t.leisure ?? t.aeroway, pts });
  else if (t.aeroway) out.around.roads.push({ cls: 'runway', pts });
}
// The Tiber today, down to the sea: its middle, and its banks where they are mapped.
const riv = [...ways.values()].find((w) => w.tags.waterway === 'river' && w.tags.wikidata !== undefined || w.id === '547426106');
out.around.river = thin(ptsOf(riv.nd).filter(([x, y]) => Math.abs(x) < 9000 && Math.abs(y) < 9000), 4).map((p) => p.map(r0));
const water = [...relations.values()].find((r) => r.tags.natural === 'water');
out.around.banks = water.members.map((m) => ways.get(m.ref)).filter(Boolean).map((w) => thin(ptsOf(w.nd), 1.5).map((p) => p.map(r0))).filter((l) => l.length > 1);
writeFileSync('scripts/data/city3d/ostia/osm-ostia.json', `${JSON.stringify(out).replace(/\},\{/g, '},\n{')}\n`);
console.log(Object.entries(out).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k} ${v.length}`).join(', '), '| modern', Object.entries(out.modern).map(([k, v]) => `${k} ${v.length}`).join(', '), '| around', Object.entries(out.around).map(([k, v]) => `${k} ${v.length}`).join(', '));
