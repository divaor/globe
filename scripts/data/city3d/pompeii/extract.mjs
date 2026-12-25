#!/usr/bin/env node
// Pompeii in 3D (v0.82.0): what OpenStreetMap maps of the ruins around the crossroads of Via dell'Abbondanza and Via
// Stabiana (the Holconius crossroads), kept as scripts/data/city3d/pompeii/osm-crossroads.json for build.mjs.
// OpenStreetMap maps Pompeii wall by wall (barrier=wall), with the houses, shops and workshops under their
// archaeological addresses (Regio.Insula.Door, e.g. "Casa del Citarista (I.4.25)"), the streets and their kerbs.
// The data is © OpenStreetMap contributors, under the Open Database Licence (ODbL); so is the extract.
//
//   node scripts/data/city3d/pompeii/extract.mjs           reads .cache/city3d/pompeii-*.xml
//   node scripts/data/city3d/pompeii/extract.mjs --fetch   downloads them first from the OSM API (two small calls)
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { readOsm, localPlane } from '../osm.mjs';

const CACHE = '.cache/city3d';
// Two boxes of the OSM API's /map call (each well under its limit): the south and the north side of the area.
const BOXES = { 's': [14.4860, 40.7470, 14.4960, 40.7510], 'n': [14.4860, 40.7505, 14.4960, 40.7530] };
const UA = 'AtlasGlobe-research/1.0 (https://example.org)';

if (process.argv.includes('--fetch')) {
  mkdirSync(CACHE, { recursive: true });
  for (const [k, b] of Object.entries(BOXES)) {
    const r = await fetch(`https://api.openstreetmap.org/api/0.6/map?bbox=${b.join(',')}`, { headers: { 'User-Agent': UA } });
    if (!r.ok) throw new Error(`OSM API ${r.status} for ${k}`);
    writeFileSync(`${CACHE}/pompeii-${k}.xml`, await r.text());
    console.log(`fetched ${k}`);
  }
}
for (const k of Object.keys(BOXES)) if (!existsSync(`${CACHE}/pompeii-${k}.xml`)) { console.error(`missing ${CACHE}/pompeii-${k}.xml: run with --fetch`); process.exit(1); }

const { nodes, ways } = readOsm(...Object.keys(BOXES).map((k) => `${CACHE}/pompeii-${k}.xml`));
// The centre: the node where Via Stabiana crosses Via dell'Abbondanza.
const named = (n) => [...ways.values()].filter((w) => w.tags.highway && w.tags.name === n);
const stab = new Set(named('Via Stabiana').flatMap((w) => w.nd));
const crossId = named("Via dell'Abbondanza").flatMap((w) => w.nd).find((id) => stab.has(id));
if (!crossId) throw new Error('no crossing of Via Stabiana and Via dell\'Abbondanza');
const C = nodes.get(crossId);
const P = localPlane(C.lon, C.lat);
const r2 = (v) => Math.round(v * 100) / 100;
const xy = (id) => { const n = nodes.get(id); return n ? P.xy(n.lon, n.lat).map(r2) : null; };

// The area: a square of 2 × HALF metres turned to the streets (Via dell'Abbondanza runs ENE here), and a margin around
// it for what reaches into it.
const HALF = 70, MARGIN = 30;
const abW = named("Via dell'Abbondanza").find((w) => w.nd.includes(crossId));
const i = abW.nd.indexOf(crossId), j = i > 0 ? i - 1 : i + 1;
const [ax, ay] = xy(abW.nd[j]);
let ang = Math.atan2(-ay, -ax); // from the crossing along the street
if (i === 0) ang = Math.atan2(ay, ax);
// Point the u axis east-north-east whichever way the way was drawn.
if (Math.cos(ang) < 0) ang += Math.PI;
const cu = Math.cos(ang), su = Math.sin(ang);
const inArea = (p, m = MARGIN) => p && Math.abs(p[0] * cu + p[1] * su) <= HALF + m && Math.abs(-p[0] * su + p[1] * cu) <= HALF + m;
const touches = (w, m) => w.nd.some((id) => inArea(xy(id), m));

const out = {
  about: "OpenStreetMap's ruins of Pompeii around the crossroads of Via dell'Abbondanza and Via Stabiana, in metres east (x) and north (y) of the crossing; made by scripts/data/city3d/pompeii/extract.mjs.",
  licence: '© OpenStreetMap contributors, Open Database Licence (ODbL) 1.0, https://www.openstreetmap.org/copyright',
  origin: [C.lon, C.lat], angle: r2((ang * 180) / Math.PI), half: HALF,
  streets: [], kerbs: [], walls: [], places: [], points: [], areas: [], opens: [],
};
const ANCIENT_STREET = /^(Via|Vicolo|Strada) /;
for (const w of ways.values()) {
  const t = w.tags;
  if (!touches(w, MARGIN)) continue;
  const pts = w.nd.map(xy).filter(Boolean);
  if (pts.length < 2) continue;
  const closed = w.nd[0] === w.nd.at(-1);
  if (t.highway && t.name && ANCIENT_STREET.test(t.name) && !/^Via (Plinio|Roma|Minutella|Colle|Tenente)/.test(t.name)) out.streets.push({ id: `w${w.id}`, name: t.name, pts });
  else if (t.barrier === 'kerb') out.kerbs.push(pts);
  else if (t.barrier === 'wall') {
    out.walls.push(closed ? { pts, closed: 1 } : { pts });
    // A wall drawn round a whole building, under its name (the Bakery of Felix): a place too.
    if (t.name && closed && (t.historic || t.archaeological_site)) out.places.push({ id: `w${w.id}`, name: t.name, ...(t['name:en'] ? { en: t['name:en'] } : {}), ...(t.wikidata ? { q: t.wikidata } : {}), poly: pts });
  }
  // Grass and gardens inside the ruins: open courts and gardens (the palaestra of the Stabian Baths).
  else if (closed && (t.landuse === 'grass' || t.leisure === 'garden' || t.landuse === 'meadow')) out.opens.push({ id: `w${w.id}`, kind: t.leisure === 'garden' ? 'garden' : 'grass', poly: pts });
  else if (t.name && (t.historic || t.building || t.ruins) && closed && !/^Regio /.test(t.name)) out.places.push({ id: `w${w.id}`, name: t.name, ...(t['name:en'] ? { en: t['name:en'] } : {}), ...(t.wikidata ? { q: t.wikidata } : {}), poly: pts });
  else if (closed && !t.highway && !t.barrier && !t.name && (Object.keys(t).length === 0 || t.area === 'yes')) out.areas.push({ id: `w${w.id}`, poly: pts });
}
for (const n of nodes.values()) {
  const t = n.tags;
  if (!t.name && !t.archaeological_site && t.man_made !== 'column') continue;
  const p = P.xy(n.lon, n.lat).map(r2);
  if (!inArea(p)) continue;
  if (!(t.historic || t.archaeological_site || t.man_made === 'column' || t.ruins)) continue;
  out.points.push({ id: `n${n.id}`, ...(t.name ? { name: t.name } : {}), ...(t['name:en'] ? { en: t['name:en'] } : {}), ...(t.wikidata ? { q: t.wikidata } : {}), ...(t.archaeological_site ? { site: t.archaeological_site } : {}), ...(t.man_made === 'column' ? { column: 1 } : {}), at: p });
}
mkdirSync('scripts/data/city3d/pompeii', { recursive: true });
writeFileSync('scripts/data/city3d/pompeii/osm-crossroads.json', JSON.stringify(out) + '\n');
console.log(`streets ${out.streets.length}, kerbs ${out.kerbs.length}, walls ${out.walls.length}, places ${out.places.length}, points ${out.points.length}, areas ${out.areas.length}, opens ${out.opens.length}; angle ${out.angle}°`);
