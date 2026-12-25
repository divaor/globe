// Island names for the map (v0.76.0): one point inside each named island and island group of Natural Earth's
// geography regions (public/data/layers/landforms.json, written by build-base.mjs), with tidied names, written to
// public/data/layers/islands.json. Islands that are a whole country of the same name (Iceland, Madagascar, Sri
// Lanka...) are left out: the country's own name is already there.
//
//   node scripts/data/build-islands.mjs           # write public/data/layers/islands.json
//   node scripts/data/build-islands.mjs --check   # fail if it is out of date
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import { geoArea, geoCentroid } from 'd3-geo';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(ROOT, 'public/data/layers/landforms.json');
const META = path.join(ROOT, 'public/data/base/countries-meta.json');
const OUT = path.join(ROOT, 'public/data/layers/islands.json');
const check = process.argv.includes('--check');

/** Names Natural Earth gets wrong or leaves untidy: English, then Spanish ('' keeps the English). */
const FIX = {
  'Mainland Tasmania': ['Tasmania', ''],
  'Ralik Chain': ['Ralik Chain', 'Cadena Ralik'],
  'Ratak Chain': ['Ratak Chain', 'Cadena Ratak'],
  Hawaii: ['Hawaiʻi (Big Island)', 'Hawái (la Isla Grande)'],
  'Galapagos Islands': ['Galápagos Islands', 'Islas Galápagos'],
  Hokkaidō: ['Hokkaido', 'Hokkaidō'],
  'Chuk-to': ['Jeju Island', 'Isla de Jeju'],
  'Ryan Bullard': ['Utupua', ''],
  'South Georgia': ['South Georgia', 'Georgia del Sur'],
  'Izu Islands': ['Izu Islands', 'Islas Izu'],
  Billiton: ['Belitung', ''],
  Kolepom: ['Yos Sudarso Island', 'Isla de Yos Sudarso'],
  'Zemlya Georga': ['Prince George Land', 'Tierra del Príncipe Jorge'],
  'Arkticheskiy Institut Islands': ['Arctic Institute Islands', 'Islas del Instituto Ártico'],
  'Bolshoy Lyakhovsky Island': ['Bolshoy Lyakhovsky Island', 'Isla Bolshói Liajovski'],
  'Maly Lyakhovsky Island': ['Maly Lyakhovsky Island', 'Isla Mali Liajovski'],
  'Hiva-Oa': ['Hiva Oa', ''],
  'Ua Pu': ['Ua Pou', ''],
  'Tubuai Islands': ['Austral Islands', 'Islas Australes'],
  'Bonaparte Archipelago': ['Bonaparte Archipelago', 'Archipiélago Bonaparte'],
  'Kerguelen Islands': ['Kerguelen Islands', 'Islas Kerguelen'],
  'Aru Islands Regency': ['Aru Islands', 'Islas Aru'],
  'Whitsunday Island': ['Whitsunday Island', 'Isla Whitsunday'],
  'Isla Salas y Gómez': ['Salas y Gómez Island', 'Isla Salas y Gómez'],
  'Channel Islands of California': ['Channel Islands of California', 'Islas del Canal de California'],
  'Nendo Island': ['Nendo Island', 'Isla Nendo'],
  'Iwo Jima': ['Iwo Jima', ''],
  "Savai'i": ['Savaiʻi', ''],
  'Niuafoʻou': ['Niuafoʻou', ''],
  Kotelny: ['Kotelny Island', 'Isla Kotelny'],
  'Canary Islands': ['Canary Islands', 'Islas Canarias'],
  'Orkney Islands': ['Orkney Islands', 'Islas Orcadas'],
  Newfoundland: ['Newfoundland', 'Terranova'],
  'Babuyan Island': ['Babuyan Islands', 'Islas Babuyanes'],
  'Isle of Pines': ['Isle of Pines', 'Isla de los Pinos'],
  'Amami Ōshima': ['Amami Ōshima', ''],
  'Tuamotus': ['Tuamotus', 'Islas Tuamotu'],
};
/** Natural Earth's mistakes kept apart by their Spanish name: the Medvezhyi (Bear) Islands of the East Siberian Sea
 *  are written "Batu Islands" (in Sumatra). */
const FIX_ES = { 'Isla del Oso|Batu Islands': ['Medvezhyi Islands', 'Islas Medvezhi'] };
/** Not islands (a peninsula, a mainland region, a jungle), a name that is disputed (the British Isles), or the main
 *  island of a territory with its own name on the map (Åland). */
const SKIP = new Set(['Labrador', 'Nova Scotia', 'Darien Gap', 'Peloponnese', 'British Isles', 'Fasta Åland']);

const round = (v) => Math.round(v * 100) / 100;
const title = (s) => s.toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(De|Del|La|Las|Los|Y)\b/g, (w) => w.toLowerCase());
/** A tidy Spanish name: not in capitals, with a capital first letter, without "Isla de" before a name that is the
 *  same as the English one (Isla de Borneo → Borneo). */
function spanish(es, en) {
  if (!es) return '';
  let s = es.trim();
  if (s === s.toUpperCase() && /\p{L}{3}/u.test(s)) s = title(s);
  s = s[0].toUpperCase() + s.slice(1);
  const m = /^(Isla de |Isla |Archipiélago de )(.+)$/.exec(s);
  if (m && m[2].toLowerCase() === en.toLowerCase()) s = m[2];
  return s === en ? '' : s;
}
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/^the /, '').replace(/ islands?$/, '').replace(/s$/, '').trim();

/** A point well inside a polygon (its largest part): the centre of the widest run across it at the latitude of the
 *  part's middle, tried at several latitudes, so a crescent or a ring of islands gets a point on land. */
function inner(f) {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  let best = null, bestA = -1;
  for (const p of polys) { const a = geoArea({ type: 'Polygon', coordinates: p }); if (a > bestA) { bestA = a; best = p; } }
  const ring = best[0];
  let s = Infinity, n = -Infinity;
  for (const [, y] of ring) { s = Math.min(s, y); n = Math.max(n, y); }
  let pick = null, width = -1;
  for (let k = 1; k < 12; k++) {
    const y = s + ((n - s) * k) / 12, xs = [];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[i], [x2, y2] = ring[j];
      if ((y1 > y) !== (y2 > y)) xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      // Middle latitudes first: a run near the middle wins over a slightly wider one at the edge.
      const w = (xs[i + 1] - xs[i]) * (1 - Math.abs(k - 6) / 14);
      if (w > width) { width = w; pick = [(xs[i] + xs[i + 1]) / 2, y]; }
    }
  }
  return pick;
}

const topo = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const regions = feature(topo, topo.objects.regions).features.filter((f) => f.geometry && /^Island( group)?$/.test(f.properties.k) && f.properties.n);
const meta = JSON.parse(fs.readFileSync(META, 'utf8'));
const countryNames = new Set(Object.values(meta).flatMap((m) => [m.n, m.sn, m.sov]).filter(Boolean).map(norm));

const rows = [];
for (const f of regions) {
  const p = f.properties;
  if (SKIP.has(p.n)) continue;
  const [en, esFix] = FIX_ES[`${p.es}|${p.n}`] ?? FIX[p.n] ?? [p.n, null];
  const es = esFix != null ? (esFix === en ? '' : esFix) : spanish(p.es, en);
  // An island gets a point on its land; a group its middle, often in the sea between its islands, as atlases write
  // them (Polynesia in the middle of the Pacific, not on one of its islands).
  const pt = p.k === 'Island' ? inner(f) : geoCentroid(f);
  if (!pt) continue;
  // A country of the same name (Iceland, the Philippines, Kiribati): its own name is already on the map.
  if (countryNames.has(norm(en))) continue;
  const km2 = Math.round(geoArea(f) * 6371 * 6371);
  rows.push([round(pt[0]), round(pt[1]), en, es || 0, p.k === 'Island' ? 'island' : 'group', p.ml ?? 5, km2]);
}
rows.sort((a, b) => a[5] - b[5] || b[6] - a[6]);
// A group drawn as several parts (the Batu Islands, the Lau Group) once: its biggest part, when the parts are near.
const near = (a, b) => Math.abs(((a[0] - b[0] + 540) % 360) - 180) < 4 && Math.abs(a[1] - b[1]) < 4;
for (let i = rows.length - 1; i >= 0; i--) {
  const twin = rows.findIndex((r, j) => j !== i && r[2] === rows[i][2] && near(r, rows[i]) && (r[6] > rows[i][6] || (r[6] === rows[i][6] && j < i)));
  if (twin >= 0) rows.splice(i, 1);
}
const out = JSON.stringify({ fields: ['lon', 'lat', 'name', 'name_es', 'kind', 'minLabel', 'km2'], about: 'Island names: Natural Earth geography regions (public domain), tidied by scripts/data/build-islands.mjs.', rows }) + '\n';
if (check) {
  const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (now !== out) { console.error('public/data/layers/islands.json is out of date: run node scripts/data/build-islands.mjs'); process.exit(1); }
  console.log(`islands.json is up to date (${rows.length} names)`);
} else {
  fs.writeFileSync(OUT, out);
  console.log(`wrote public/data/layers/islands.json: ${rows.length} names (${regions.length - rows.length} left out: the same as their country, not islands, or parts of a group already named)`);
}
