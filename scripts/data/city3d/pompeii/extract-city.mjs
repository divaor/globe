#!/usr/bin/env node
// Pompeii in 3D, the whole town (v0.83.0): what OpenStreetMap maps inside the city walls, kept as
// scripts/data/city3d/pompeii/osm-city.json for build-city.mjs. The excavated two thirds are mapped wall by wall
// (barrier=wall), with the houses, shops and public buildings under their archaeological addresses (Regio.Insula.Door)
// and the streets; the walls themselves (one ring), their towers and gates; the regions; what grows today over the
// third still under the ash. Metres east (x) and north (y) of the crossing of Via dell'Abbondanza and Via Stabiana,
// the same origin as the crossroads (extract.mjs). The data is © OpenStreetMap contributors, under the Open Database
// Licence (ODbL); so is the extract.
//
//   node scripts/data/city3d/pompeii/extract-city.mjs           reads .cache/city3d/whole/t*.xml
//   node scripts/data/city3d/pompeii/extract-city.mjs --fetch   downloads them first from the OSM API (15 small calls,
//                                                               one at a time)
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { readOsm, relationRings, localPlane } from '../osm.mjs';
import { inPoly } from '../geom.mjs';

const CACHE = '.cache/city3d/whole';
const UA = 'AtlasGlobe-research/1.0 (https://example.org)';
// The town and a margin, in 5 × 3 tiles (each well under the /map call's limits).
const X0 = 14.4770, X1 = 14.5000, Y0 = 40.7440, Y1 = 40.7545, NX = 5, NY = 3;
const tiles = [];
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) tiles.push({ f: `${CACHE}/t${i}${j}.xml`, b: [X0 + ((X1 - X0) * i) / NX, Y0 + ((Y1 - Y0) * j) / NY, X0 + ((X1 - X0) * (i + 1)) / NX, Y0 + ((Y1 - Y0) * (j + 1)) / NY].map((v) => v.toFixed(5)) });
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
// The same origin as the crossroads.
const [lon0, lat0] = JSON.parse(readFileSync('scripts/data/city3d/pompeii/osm-crossroads.json', 'utf8')).origin;
const P = localPlane(lon0, lat0);
const r2 = (v) => Math.round(v * 100) / 100;
const xy = (id) => { const n = nodes.get(id); return n ? P.xy(n.lon, n.lat).map(r2) : null; };
const ptsOf = (ids) => ids.map(xy).filter(Boolean);

// The city walls: one ring.
const cw = [...ways.values()].find((w) => w.tags.barrier === 'city_wall' && w.nd[0] === w.nd.at(-1));
if (!cw) throw new Error('no ring of city walls');
const ring = ptsOf(cw.nd);
// Inside the walls, or within `m` metres outside them (the walls' own towers and gates).
const dist = (p) => { let d = Infinity; for (let i = 1; i < ring.length; i++) { const a = ring[i - 1], b = ring[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); d = Math.min(d, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)); } return d; };
const inside = (p, m = 0) => !!p && (inPoly(p, [ring]) || (m > 0 && dist(p) <= m));
const mostlyIn = (pts, m = 0) => pts.length && pts.filter((p) => inside(p, m)).length >= pts.length / 2;

const nameOf = (t) => ({ name: t.name, ...(t['name:en'] ? { en: t['name:en'] } : {}), ...(t.wikidata ? { q: t.wikidata } : {}) });
// What kind of place OpenStreetMap says it is, in a word the builder understands.
function kindOf(t) {
  const s = `${t.name ?? ''} ${t['name:en'] ?? ''}`;
  const a = t.archaeological_site ?? '';
  if (/Anfiteatro|Amphitheat/i.test(s)) return 'amphitheatre';
  if (/Teatro|Theat/i.test(s) && !/Quadriportico/i.test(s)) return 'theatre';
  if (/Quadriportico/i.test(s)) return 'quadriporticus';
  if (/Tempi|Temple|Santuario|Sanctuary|Lari/i.test(s) || a === 'temple') return 'temple';
  if (/Basilica/i.test(s)) return 'basilica';
  if (/^Foro|Forum/i.test(s)) return 'forum';
  if (/Terme|Baths/i.test(s) || a === 'baths') return 'baths';
  if (/Palestra|Palaestra/i.test(s)) return 'palaestra';
  if (/Macellum|Eumachia|Comitium|Granai|Mensa|Pubblica Amministrazione|Edifici/i.test(s)) return 'public';
  if (/Arco|Arch/i.test(s)) return 'arch';
  if (/Torre|Tower/i.test(s) || a === 'fortification' || a === 'tower') return 'tower';
  if (/Porta /i.test(s) || t.historic === 'city_gate') return 'gate';
  if (/Castellum/i.test(s)) return 'water';
  if (/Lupanar/i.test(s)) return 'brothel';
  if (/Panific|Pistrin|Forno|Bakery/i.test(s)) return 'bakery';
  if (/Fullonica|Fullery|Tintoria/i.test(s)) return 'fullery';
  if (/Caupona|Thermopol|Popina|Bar |Taberna|Locanda|Hospitium|Osteria|Inn/i.test(s) || a === 'thermopolium') return 'bar';
  if (/Bottega|Shop|Officina|Workshop|Fabbrica|Stalla|Stable/i.test(s)) return 'shop';
  if (/Casa|House|Villa|Domus/i.test(s) || a === 'roman_villa' || a === 'domus') return 'house';
  if (t.historic === 'tomb') return 'tomb';
  return 'other';
}
const addrOf = (name) => (name ?? '').match(/\b([IVX]+\.\d+\.\d+[A-Za-z]?|[IVX]+\.\d+)\b/)?.[1] ?? null;

const out = {
  about: "OpenStreetMap's map of Pompeii inside its walls, in metres east (x) and north (y) of the crossing of Via dell'Abbondanza and Via Stabiana; made by scripts/data/city3d/pompeii/extract-city.mjs.",
  licence: '© OpenStreetMap contributors, Open Database Licence (ODbL) 1.0, https://www.openstreetmap.org/copyright',
  origin: [lon0, lat0], ring,
  gates: [], towers: [], streets: [], kerbs: [], walls: [], places: [], points: [], opens: [], green: [], regiones: [], insulae: [],
  // v0.84.0, the street level: the public fountains, and the columns and pillars OpenStreetMap maps one by one (the
  // House of the Faun's peristyles, the Forum's colonnade, the Basilica, the Temple of Apollo, the Quadriporticus).
  fountains: [], columns: [],
};
const MODERN = /^Via (Plinio|Roma|Minutella|Colle|Tenente|Sant|Villa|Provinciale|Masseria|Vicinale|Antonio|Vittorio|Bartolo|San |Diego|Monsignor|Nolana|G\. |delle Tombe|Diomede)/;
const seenPlace = new Set();
for (const w of ways.values()) {
  const t = w.tags;
  const pts = ptsOf(w.nd);
  if (pts.length < 2) continue;
  const closed = w.nd[0] === w.nd.at(-1);
  if (t.barrier === 'city_wall') continue;
  if (/^Torre/.test(t.name ?? '') && closed && mostlyIn(pts, 25)) { out.towers.push({ id: `w${w.id}`, name: t.name, poly: pts }); continue; }
  if (t.historic === 'city_gate' && closed && mostlyIn(pts, 25)) { out.places.push({ id: `w${w.id}`, ...nameOf(t), kind: 'gate', poly: pts }); continue; }
  if (!mostlyIn(pts, 3)) continue;
  if (t.highway) {
    if (t.area === 'yes' || closed && t.highway === 'pedestrian' && !t.name) continue;
    const ancient = t.name ? /^(Via|Vicolo|Strada) /.test(t.name) && !MODERN.test(t.name) : t.highway === 'pedestrian';
    if (ancient) out.streets.push({ id: `w${w.id}`, ...(t.name ? { name: t.name } : {}), pts });
  } else if (t.barrier === 'kerb') out.kerbs.push(pts);
  else if (t.barrier === 'wall' || t.barrier === 'retaining_wall') {
    out.walls.push(closed ? { pts, closed: 1 } : { pts });
    if (t.name && closed && (t.historic || t.archaeological_site)) { out.places.push({ id: `w${w.id}`, ...nameOf(t), kind: kindOf(t), addr: addrOf(t.name), poly: pts }); seenPlace.add(w.id); }
  } else if (closed && (t.landuse === 'grass' || t.leisure === 'garden' || t.landuse === 'meadow' || t.natural === 'grassland') && !t.name?.startsWith('Area picnic')) out.opens.push({ id: `w${w.id}`, kind: t.leisure === 'garden' ? 'garden' : 'grass', poly: pts });
  else if (closed && (t.landuse === 'orchard' || t.landuse === 'vineyard' || t.landuse === 'farmland' || t.natural === 'wood' || t.natural === 'scrub')) out.green.push({ id: `w${w.id}`, kind: t.landuse ?? t.natural, poly: pts });
  else if (closed && /^Regio [IVX]+$/.test(t.name ?? '')) out.regiones.push({ name: t.name, poly: pts });
  else if (closed && /^Regio [IVX]+ Insula \d+$/.test(t.name ?? '')) out.insulae.push({ name: t.name, poly: pts });
  else if (closed && t.name && (t.historic || t.archaeological_site || t.ruins) && !t.shop && !t.amenity) { out.places.push({ id: `w${w.id}`, ...nameOf(t), kind: kindOf(t), addr: addrOf(t.name), poly: pts }); seenPlace.add(w.id); }
}
// Places drawn as multipolygons: the theatres, the amphitheatre, the largest houses.
for (const r of relations.values()) {
  const t = r.tags;
  if (t.type !== 'multipolygon' || !t.name || /^Regio /.test(t.name) || !(t.historic || t.archaeological_site || t.ruins || t.amenity === 'theatre')) continue;
  const rr = relationRings(r, ways);
  if (!rr) continue;
  const outer = rr.outer.map(ptsOf).sort((a, b) => b.length - a.length)[0];
  if (!mostlyIn(outer, 3)) continue;
  out.places.push({ id: `r${r.id}`, ...nameOf(t), kind: kindOf(t), addr: addrOf(t.name), poly: outer, ...(rr.inner.length ? { holes: rr.inner.map(ptsOf) } : {}) });
}
for (const n of nodes.values()) {
  const t = n.tags;
  const p = P.xy(n.lon, n.lat).map(r2);
  if (t.historic === 'city_gate' && inside(p, 30)) { out.gates.push({ id: `n${n.id}`, ...nameOf(t), at: p }); continue; }
  if ((t.historic === 'fountain' || t.amenity === 'fountain') && inside(p)) { out.fountains.push({ id: `n${n.id}`, ...(t.name ? { name: t.name } : {}), at: p }); continue; }
  if ((t.man_made === 'column' || t.historic === 'pillar') && inside(p)) { out.columns.push({ at: p, kind: t.man_made === 'column' ? 'column' : 'pillar' }); continue; }
  if (!t.name || !(t.historic || t.archaeological_site || t.ruins || t.tourism === 'attraction') || !inside(p)) continue;
  if (t.tourism === 'artwork' || t.tourism === 'information') continue;
  out.points.push({ id: `n${n.id}`, ...nameOf(t), kind: kindOf(t), addr: addrOf(t.name), at: p });
}
mkdirSync('scripts/data/city3d/pompeii', { recursive: true });
writeFileSync('scripts/data/city3d/pompeii/osm-city.json', JSON.stringify(out) + '\n');
const kinds = {};
for (const p of [...out.places, ...out.points]) kinds[p.kind] = (kinds[p.kind] ?? 0) + 1;
console.log(`ring ${ring.length} points; gates ${out.gates.length}, towers ${out.towers.length}, streets ${out.streets.length}, kerbs ${out.kerbs.length}, walls ${out.walls.length}, places ${out.places.length}, points ${out.points.length}, opens ${out.opens.length}, green ${out.green.length}, regiones ${out.regiones.length}, insulae ${out.insulae.length}, fountains ${out.fountains.length}, columns ${out.columns.length}`);
console.log(Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(', '));
