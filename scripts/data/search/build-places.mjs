#!/usr/bin/env node
// The places the search box finds that are neither countries, states nor cities (v0.89.0): mountains and ranges, deserts,
// plains, islands, seas, gulfs, straits, rivers, lakes, waterfalls, capes, and the regions people name (England, Catalonia,
// the Balkans, the Middle East), in the app's five languages, with the other names each goes by ("Ayers Rock").
//   - Natural Earth (public domain): geography regions, elevation points, marine areas, lakes and river centrelines, from
//     .cache/ne (raw.githubusercontent.com/nvkelso/natural-earth-vector, geojson/<file>.geojson).
//   - The app's own famous structures (structures/items.json) and the best-known buildings of artguide/architecture.json
//     that the Architecture filter does not show, for want of a style (the Eiffel Tower).
//   - scripts/data/search/hand.mjs: what it lacks, the big rivers' names, and the everyday names.
// The countries beside a place are those of the app's own map (base/countries-50m.json) where it lies.
// Usage: node scripts/data/search/build-places.mjs          writes public/data/search/places.json
//        node scripts/data/search/build-places.mjs --check  checks the file (no downloads needed)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import { HAND, RIVERS, RIVERS_OUT, AKA, KNOWN } from './hand.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'public/data/search/places.json');
export const KINDS = ['peak', 'volcano', 'range', 'desert', 'plateau', 'plain', 'basin', 'peninsula', 'isthmus', 'coast', 'region', 'country-part', 'continent', 'island', 'islands',
  'ocean', 'sea', 'gulf', 'bay', 'strait', 'river', 'canal', 'lake', 'reservoir', 'falls', 'cape', 'delta', 'valley', 'wetland', 'depression', 'pass', 'reef', 'pole', 'fjord', 'building', 'district'];
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const meta = read(path.join(ROOT, 'public/data/base/countries-meta.json'));
const LANG = ['en', 'es', 'pt', 'fr', 'de'];

if (process.argv.includes('--check')) { check(); process.exit(0); }

const ne = (f) => read(path.join(ROOT, '.cache/ne', `${f}.geojson`)).features;
const cap = (s) => (s ? s[0].toLocaleUpperCase() + s.slice(1) : s);
/** Labels written in capitals ("LLANURA DE MANCHURIA") as names. */
const quiet = (s) => (s.length > 4 && s === s.toUpperCase() && s !== s.toLowerCase() ? s.toLowerCase().replace(/(^|\s)(?!de |del |la |las |los |du |des |do |da |bajas|centrales)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : s);
const tidy = (s) => (typeof s === 'string' && s.trim() ? cap(quiet(s.trim().replace(/\s+/g, ' ')).replace(/'/g, '’')) : '');
/** The five names of a feature, whatever the case of its fields; Portuguese as Brazil spells it (Patagônia). */
const qid = (p) => (/^Q\d+$/.test(p.wikidataid ?? p.WIKIDATAID ?? '') ? p.wikidataid ?? p.WIKIDATAID : '');
const names = (p) => LANG.map((l) => tidy(p[`name_${l}`] ?? p[`NAME_${l.toUpperCase()}`])).map((x, i) => (i === 2 ? x.replace(/ó(?=ni[ao])/g, 'ô').replace(/é(?=ni[ao])/g, 'ê') : x));

// ---- Where a point is, on the app's own map ------------------------------------------------------
const topo = read(path.join(ROOT, 'public/data/base/countries-50m.json'));
const obj = topo.objects.countries ?? Object.values(topo.objects)[0];
const polys = (g) => (!g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [d, e] = r[j]; if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
const inPoly = (x, y, p) => inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h));
const land = [];
for (const f of feature(topo, obj).features) {
  const id = f.id ?? f.properties?.id ?? f.properties?.a;
  if (!meta[id]) continue;
  for (const p of polys(f.geometry)) {
    const xs = p[0].map((c) => c[0]), ys = p[0].map((c) => c[1]);
    land.push({ id, p, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
  }
}
const countryAt = (x, y) => land.find(({ p, b }) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inPoly(x, y, p))?.id ?? null;
/** The countries (up to `max`, most of it first) where these points fall; '' when there are more, or too little is known. */
function countries(points, max = 3) {
  const n = new Map();
  for (const [x, y] of points) { const id = countryAt(x > 180 ? x - 360 : x, y); if (id) n.set(id, (n.get(id) ?? 0) + 1); }
  const all = [...n.values()].reduce((a, b) => a + b, 0);
  if (!all) return '';
  const main = [...n].filter(([, k]) => k / all >= 0.06).sort((a, b) => b[1] - a[1]);
  // Spread thinly over many more: a list of a few would mislead.
  if (main.length > max || main.reduce((a, [, k]) => a + k, 0) / all < 0.88) return '';
  return main.map(([id]) => id).join(',');
}

// ---- Shapes --------------------------------------------------------------------------------------
/** Middle, size in degrees and a grid of points inside a polygon. */
function area(g) {
  const ps = polys(g);
  if (!ps.length) return null;
  const all = ps.flatMap((p) => p[0]);
  const cross = Math.max(...all.map((c) => c[0])) - Math.min(...all.map((c) => c[0])) > 300;
  const X = (x) => (cross && x < 0 ? x + 360 : x);
  const xs = all.map((c) => X(c[0])), ys = all.map((c) => c[1]);
  const w = xs.reduce((a, b) => Math.min(a, b)), e = xs.reduce((a, b) => Math.max(a, b)), s = ys.reduce((a, b) => Math.min(a, b)), n = ys.reduce((a, b) => Math.max(a, b));
  const wrapped = cross ? ps.map((p) => p.map((r) => r.map(([x, y]) => [X(x), y]))) : ps;
  const inside = [];
  const N = 16;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = w + ((e - w) * (i + 0.5)) / N, y = s + ((n - s) * (j + 0.5)) / N;
    if (wrapped.some((p) => inPoly(x, y, p))) inside.push([x, y]);
  }
  const pts = inside.length ? inside : all.map(([x, y]) => [X(x), y]);
  const cx = pts.reduce((a, c) => a + c[0], 0) / pts.length, cy = pts.reduce((a, c) => a + c[1], 0) / pts.length;
  // The middle of a crescent is outside it: the point inside nearest to it.
  const at = wrapped.some((p) => inPoly(cx, cy, p)) ? [cx, cy] : pts.reduce((a, b) => (Math.hypot(a[0] - cx, a[1] - cy) <= Math.hypot(b[0] - cx, b[1] - cy) ? a : b));
  return { at: [at[0] > 180 ? at[0] - 360 : at[0], at[1]], span: Math.max((e - w) * Math.cos((((s + n) / 2) * Math.PI) / 180), n - s), pts };
}

const rows = [];
/** Claimed by more than one state: no country beside it. */
const CLAIMED = /^(Crime|Kashmir|Kuril|Kunashir|Iturup|Paracel|Spratly|Senkaku|East Falkland|West Falkland|South Georgia|South Sandwich|Chagos|Taiwan)/;
/** Too small for the map's shapes, or a point beside the place; and where a chain is looked for. */
const WHERE = { 'Rock of Gibraltar': 'GIB', Krakatoa: 'IDN', 'Iwo Jima': 'JPN', 'Midway Islands': 'UMI' };
const AT = { 'Hawaiian Islands': [-157.6, 20.7, 7] };
const FAMOUS = new Set([...Object.keys(AKA), ...KNOWN]);
const used = new Set();
/** Everything a place needs; n: the five names. */
function add({ kind, at, span, rank, where = '', size = 0, n, aka = '', ref = '' }) {
  if (!n[0]) return;
  const key = n[0].replace(/’/g, "'");
  const more = AKA[key];
  if (more) used.add(key);
  if (CLAIMED.test(n[0])) where = '';
  if (WHERE[key]) where = WHERE[key];
  if (AT[key]) { at = AT[key]; span = AT[key][2]; }
  const same = new Set(n.filter(Boolean).map((x) => x.toLowerCase()));
  const other = [...new Set([aka, more].filter(Boolean).join('|').split('|').filter(Boolean))].filter((x) => !same.has(x.replace('~', '').toLowerCase()));
  if (FAMOUS.has(key)) rank = Math.min(rank, kind === 'building' ? 3 : 1);
  rows.push([+at[0].toFixed(2), +at[1].toFixed(2), KINDS.indexOf(kind), +Math.max(0.1, span).toFixed(span < 2 ? 1 : 0), Math.round(rank), where, size, n[0], ...n.slice(1).map((x) => (x && x !== n[0] ? x : 0)), other.join('|'), ref]);
}

// 1. By hand first: they win over a shape with the same name.
for (const [kind, en, es, pt, fr, de, lon, lat, span, where, aka, rank = 1] of HAND) add({ kind, at: [lon, lat], span, rank: kind === 'continent' ? 0 : rank, where, n: [en, es, pt, fr, de], aka });
const taken = new Set(HAND.map((r) => r[1].toLowerCase()));

// 2. Mountains, volcanoes, passes and depressions.
const EL = { mountain: 'peak', volcano: 'volcano', pass: 'pass', depression: 'depression', 'spot elevation': null, plateau: 'peak', island: null };
const VOLCANO = /^(Mount (Fuji|Vesuvius|Etna|Kilimanjaro|Erebus|Rainier|Baker|Hood|Shasta|Pelée|Unzen|Merapi|Cameroon|Elbrus|Ararat|Ruapehu|Taranaki|Redoubt|Katmai)|Krakatoa|Popocatépetl|Cotopaxi|Chimborazo|Teide|Tambora|Pinatubo|Mauna Kea|Kartala|Colima|Pico de Orizaba|Nevado del Ruiz|Sakurajima|Damavand|Hallasan|Soufri)/;
for (const f of ne('ne_10m_geography_regions_elevation_points')) {
  const p = f.properties, n = names(p);
  if (/ volcano$/.test(n[0])) n[0] = n[0].slice(0, -8);
  const kind = n[0] && VOLCANO.test(n[0].replace(/’/g, "'")) ? 'volcano' : EL[p.featurecla];
  if (!n[0] || !kind || taken.has(n[0].toLowerCase()) || /Station|Camp$/.test(n[0])) continue;
  const [x, y] = f.geometry.coordinates;
  const around = [[x, y], ...Array.from({ length: 12 }, (_, i) => [x + (0.05 * Math.cos((i * Math.PI) / 6)) / Math.cos((y * Math.PI) / 180), y + 0.05 * Math.sin((i * Math.PI) / 6)])];
  add({ kind, at: [x, y], span: 0.5, rank: p.name_en === 'Big Ben' || p.name === 'Big Ben' ? 6 : p.elevation >= 7500 ? 2 : p.scalerank ?? 6, where: countries(around, 2), size: Math.round(p.elevation) || 0, n, ref: qid(p) });
}

// 3. Ranges, deserts, plains, islands… with their shape.
const RE = { 'Range/mtn': 'range', Foothills: 'range', Desert: 'desert', Plateau: 'plateau', Plain: 'plain', Lowland: 'plain', Tundra: 'plain', Basin: 'basin', Peninsula: 'peninsula', 'Pen/cape': 'peninsula',
  Isthmus: 'isthmus', Coast: 'coast', Geoarea: 'region', Delta: 'delta', Valley: 'valley', Gorge: 'valley', Wetlands: 'wetland', Depression: 'depression', Island: 'island', 'Island group': 'islands' };
const REGION = new Set(['Anatolia', 'Scandinavia', 'Balkans', 'Punjab', 'Normandy', 'Brittany', 'Calabria', 'Dalmatia', 'Lapland', 'Karelia', 'Levant', 'Mesopotamia', 'Horn of Africa', 'Balochistan', 'Pampas', 'Patagonia', 'Indian subcontinent', 'Mainland Southeast Asia']);
const DROP = new Set(['Ivory Coast', 'Enugu Nigeria', 'Columbia Kootenay Mountain', 'Grande Sertão Veredas National Park', 'Florida', 'Alaska', 'Taitailei', 'Ahag', 'Crystal Mountain', 'King’s Peak', 'Helan Mountains', 'Entre Ríos']);
// The islands' names as the map writes them (tidied by build-islands.mjs); the rest of an island's data is here.
const isles = new Map(read(path.join(ROOT, 'public/data/layers/islands.json')).rows.map((r) => [r[2], r]));
const named = new Set(ne('ne_10m_geography_regions_polys').map((f) => f.properties.NAME_EN));
/** The map's own row for an island whose name there was tidied (Chuk-to: Jeju Island), by where it is. */
const tidied = (at, group) => [...isles.values()].filter((r) => !named.has(r[2]) && (r[4] === 'group') === group && Math.hypot((r[0] - at[0]) * Math.cos((at[1] * Math.PI) / 180), r[1] - at[1]) < (group ? 2 : 0.7))
  .sort((a, b) => Math.hypot(a[0] - at[0], a[1] - at[1]) - Math.hypot(b[0] - at[0], b[1] - at[1]))[0];
for (const f of ne('ne_10m_geography_regions_polys')) {
  const p = f.properties, n = names(p);
  let kind = RE[p.FEATURECLA];
  if (!n[0] || !kind || DROP.has(n[0])) continue;
  if (kind === 'peninsula' && /^Cape /.test(n[0]) && !/Peninsula/.test(n[0])) kind = 'cape';
  if (REGION.has(n[0])) kind = 'region';
  if (taken.has(n[0].toLowerCase())) continue;
  const island = kind === 'island' || kind === 'islands';
  // An island country is a country already: only what the map itself names as an island.
  const a = area(f.geometry);
  if (!a) continue;
  let isle = island ? isles.get(p.NAME_EN) : null;
  if (island && !isle && (isle = tidied(a.at, kind === 'islands'))) { n[0] = tidy(isle[2]); n[1] = tidy(isle[3]) || n[1]; }
  if (island && !isle && p.SCALERANK > 5) continue;
  if (island && Object.values(meta).some((m) => m.n === n[0])) continue;
  add({ kind, at: a.at, span: a.span, rank: p.SCALERANK, where: countries(a.pts, kind === 'range' ? 4 : 3), n, ref: qid(p) });
}

// 4. Oceans, seas, gulfs, bays, straits.
const SE = { ocean: 'ocean', sea: 'sea', gulf: 'gulf', bay: 'bay', strait: 'strait', channel: 'strait', sound: 'strait', reef: 'reef', fjord: 'fjord', lagoon: 'bay', inlet: 'bay', river: null, generic: null };
const seas = new Map();
for (const f of ne('ne_10m_geography_marine_polys')) {
  const p = f.properties, n = names(p), kind = SE[p.featurecla];
  if (!n[0] || !kind || p.scalerank > 8 || taken.has(n[0].toLowerCase())) continue;
  const a = area(f.geometry);
  if (!a) continue;
  // The Pacific and the Atlantic come in halves: one entry each, on the wider half.
  const old = seas.get(n[0]);
  if (!old || old.a.span < a.span) seas.set(n[0], { a, kind, rank: p.scalerank, n, ref: qid(p) });
}
const RIO = seas.get('Río de la Plata'); if (RIO) RIO.kind = 'bay';
for (const { a, kind, rank, n, ref } of seas.values()) add({ kind, at: a.at, span: a.span, rank, n, ref });

// 5. Lakes: Natural Earth keeps "Erie" apart from "Lake Erie"; people write the whole name.
const LAKE = { // English: es, pt, fr, de, where the pieces do not make the name
  'Great Bear Lake': ['Gran Lago del Oso', 'Grande Lago do Urso', 'Grand lac de l’Ours', 'Großer Bärensee'], 'Great Slave Lake': ['Gran Lago del Esclavo', 'Grande Lago do Escravo', 'Grand lac des Esclaves', 'Großer Sklavensee'],
  'Great Salt Lake': ['Gran Lago Salado', 'Grande Lago Salgado', 'Grand Lac Salé', 'Großer Salzsee'], 'Lake of the Woods': ['Lago de los Bosques', 'Lago dos Bosques', 'Lac des Bois', 'Lake of the Woods'],
  'Lake Superior': ['Lago Superior', 'Lago Superior', 'Lac Supérieur', 'Oberer See'], 'Lake Saint Clair': ['Lago Saint Clair', 'Lago Saint Clair', 'Lac Sainte-Claire', 'Lake Saint Clair'], 'Lake Nicaragua': ['Lago de Nicaragua', 'Lago Nicarágua', 'Lac Nicaragua', 'Nicaraguasee'],
  'Lake Malawi': ['Lago Malaui', 'Lago Niassa', 'Lac Malawi', 'Malawisee'], 'Lake Constance': ['Lago de Constanza', 'Lago de Constança', 'Lac de Constance', 'Bodensee'], 'Lake Geneva': ['Lago Lemán', 'Lago Léman', 'Lac Léman', 'Genfersee'],
  'Lake Pskov': ['Lago Pskov', 'Lago Pskov', 'Lac de Pskov', 'Pleskauer See'], 'Vistula Lagoon': ['Laguna del Vístula', 'Lagoa do Vístula', 'Lagune de la Vistule', 'Frisches Haff'], 'Aral Sea': ['Mar de Aral', 'Mar de Aral', 'Mer d’Aral', 'Aralsee'],
  'Salton Sea': ['Mar de Saltón', 'Mar de Salton', 'Salton Sea', 'Saltonsee'], 'Dead Sea': ['Mar Muerto', 'Mar Morto', 'Mer Morte', 'Totes Meer'], 'Sea of Galilee': ['Mar de Galilea', 'Mar da Galileia', 'Lac de Tibériade', 'See Genezareth'], 'Lake Tai': ['Lago Tai', 'Lago Tai', 'Lac Tai', 'Tai Hu'],
  'Qinghai Lake': ['Lago Qinghai', 'Lago Qinghai', 'Lac Qinghai', 'Qinghai-See'], 'Lake Eyre': ['Lago Eyre', 'Lago Eyre', 'Lac Eyre', 'Lake Eyre'], 'Lake Managua': ['Lago de Managua', 'Lago de Manágua', 'Lac de Managua', 'Managuasee'], 'Mälaren': ['Mälaren', 'Mälaren', 'Mälaren', 'Mälaren'],
  'Khövsgöl Nuur': ['Lago Hövsgöl', 'Lago Khövsgöl', 'Lac Khövsgöl', 'Chöwsgöl Nuur'], 'Lough Neagh': ['Lough Neagh', 'Lough Neagh', 'Lough Neagh', 'Lough Neagh'], 'Lac la Martre': ['Lac la Martre', 'Lac la Martre', 'Lac la Martre', 'Lac la Martre'],
  'Kumpupintil Lake': ['Lago Kumpupintil', 'Lago Kumpupintil', 'Lac Kumpupintil', 'Kumpupintil'], 'Lake General Carrera': ['Lago General Carrera', 'Lago General Carrera', 'Lac General Carrera', 'Lago General Carrera'],
};
const LAKE_EN = { Bodensee: 'Lake Constance', 'Lago de Managua': 'Lake Managua', 'Danau Toba': 'Lake Toba', 'Siletitengiz Kli': 'Lake Siletiteniz', 'Sarygamysh Köli': 'Sarygamysh Lake', 'Mille Lacs Lake': 'Mille Lacs Lake', 'Lago Titicaca': 'Lake Titicaca', 'Lago de Nicaragua': 'Lake Nicaragua', 'North Aral Sea': 'Aral Sea', 'Lake Eyre North': 'Lake Eyre', 'Qinghai Hu': 'Qinghai Lake', 'Tai Hu': 'Lake Tai', 'Lac Moeru': 'Lake Mweru', 'Hongze Hu': 'Hongze Lake', 'Nam Co': 'Namtso', Inarijrvi: 'Lake Inari', 'Lake Disappointment': 'Kumpupintil Lake',
  'Buhayrat ath Tharthar': 'Lake Tharthar', 'Lac la Martre': 'Lac la Martre', 'Kaliningradskiy Zaliv': 'Vistula Lagoon', 'Zalew Wislany': 'Vistula Lagoon', "Lac-à-l'Eau-Claire": 'Lac Wiyâshâkimî', 'Réservoir Manicouagan': 'Manicouagan Reservoir' };
const LAKE_OUT = /^(McLeod Bay|South Aral Sea|Lake Eyre South|St\. Marys River|North Channel|Ozero |Lake Vygozero|.*Yarroto|Puma Yumco|Langa Co|Ngangla|Lac des Mille Lacs|Island$)/;
const WHOLE = /\b(lakes?|sea|reservoir|bay|lagoon|laguna|lagoa|nuur|loch|lough|dam|kul|sap|co|channel)\b/i;
const lakes = new Set();
for (const f of ne('ne_10m_lakes')) {
  const p = f.properties;
  if (!p.name || p.scalerank > 5 || LAKE_OUT.test(p.name)) continue;
  const bare = names(p), src = p.name.trim();
  let en = LAKE_EN[src] ?? src;
  if (/^(Lago|Lac|Laguna|Lagoa|Embalse|Represa|Ozero|Buhayrat)\b/.test(en) && en !== 'Laguna Madre' && en !== 'Lagoa Mirim' && !LAKE_EN[src]) en = `Lake ${bare[0].replace(/\/.*$/, '')}`;
  else if (/'/.test(en) && /^Lake /.test(en)) en = `Lake ${bare[0]}`;
  else if (/\bHu$/.test(en)) en = `${bare[0].replace(/ (Lake|Hu)$/, '')} Lake`;
  en = tidy(en);
  if (lakes.has(en) || taken.has(en.toLowerCase())) continue;
  lakes.add(en);
  const whole = (word, x) => (!x ? '' : WHOLE.test(x) || /^(lago|lac|mar|mer|canal|ba[hí]|baie|r[íi]o|represa|embalse|golfo)/i.test(x) ? cap(x) : `${word} ${/^(de|del|do|da)\b/i.test(x) ? x[0].toLowerCase() + x.slice(1) : x}`);
  const generic = /^(Lake |Lac |Lago )| Lake$/.test(en); // Vänern, Issyk-Kul: the name alone
  for (const i of [1, 2, 3]) bare[i] = bare[i].replace(/ Hu$/, '').replace(/^Ĳ/, 'IJ');
  const n = LAKE[en] ? [en, ...LAKE[en]] : [en, generic ? whole('Lago', bare[1]) : bare[1], generic ? whole('Lago', bare[2]) : bare[2], generic ? whole('Lac', bare[3]) : bare[3], bare[4] || en];
  const a = area(f.geometry);
  if (!a) continue;
  add({ kind: p.featurecla === 'Reservoir' ? 'reservoir' : /\bBay$/.test(en) ? 'bay' : 'lake', at: a.at, span: a.span, rank: p.scalerank + (FAMOUS.has(en) ? 0 : 1), where: countries(a.pts, 4), n, ref: qid(p) });
}

// 6. Rivers: every stretch of a name together; the big ones named in RIVERS.
const alias = new Map(RIVERS.flatMap((r) => r[0].split('|').map((k) => [k, r])));
const rivers = new Map();
const len = (l) => { let d = 0; for (let i = 1; i < l.length; i++) d += 111.2 * Math.hypot((l[i][0] - l[i - 1][0]) * Math.cos((l[i][1] * Math.PI) / 180), l[i][1] - l[i - 1][1]); return d; };
for (const f of ne('ne_10m_rivers_lake_centerlines')) {
  const p = f.properties, k = p.name_en || p.name;
  if (!k || !f.geometry) continue;
  const r = alias.get(k);
  if (!r && (RIVERS_OUT.has(k) || p.scalerank > 8 || /[?]|\s{2}|Protoka|Canal|Branch|Fork/.test(k))) continue;
  // A name of several rivers (San Juan, Colorado): one entry each, by region of the world.
  const lines = (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).filter((l) => l.length > 1);
  if (!lines.length) continue;
  const at = lines[0][0];
  const id = r ? r[0] : null;
  const list = rivers.get(id ?? k) ?? [];
  let g = list.find((x) => x.lines.some((l) => [l[0], l[l.length >> 1], l[l.length - 1]].some((c) => Math.hypot(c[0] - at[0], c[1] - at[1]) < (id && id !== 'Colorado' && id !== 'Negro' ? 60 : 8))));
  if (!g) { g = { lines: [], sr: 99, r, k }; list.push(g); rivers.set(id ?? k, list); }
  g.lines.push(...lines); g.sr = Math.min(g.sr, p.scalerank);
}
for (const list of rivers.values()) {
  const total = (g) => g.lines.reduce((a, l) => a + len(l), 0);
  list.sort((a, b) => total(b) - total(a));
  for (const g of list) {
    const km = total(g);
    if (km < (g.r ? 40 : 150)) continue;
    const pts = g.lines.flat();
    const long = g.lines.reduce((a, b) => (len(a) >= len(b) ? a : b));
    const xs = pts.map((c) => c[0]), ys = pts.map((c) => c[1]);
    const mid = long[long.length >> 1];
    const first = list[0] === g;
    const n = g.r && first ? g.r.slice(1, 6).map((x) => x || g.r[1]) : [tidy(g.k), '', '', '', ''];
    add({ kind: /Canal/.test(n[0]) ? 'canal' : 'river', at: mid, span: Math.max((Math.max(...xs) - Math.min(...xs)) * Math.cos((mid[1] * Math.PI) / 180), Math.max(...ys) - Math.min(...ys)),
      rank: g.r && first ? Math.min(3, g.sr) : g.sr + 1, where: countries(pts.filter((_, i) => i % Math.max(1, Math.floor(pts.length / 80)) === 0), 4), n, aka: g.r && first ? g.r[6] : '' });
  }
}

// 7. Famous structures and buildings; `ref`: the structure's id, or the building's Wikidata id (as for the rest).
const own = LANG.slice(2).map((l) => read(path.join(ROOT, `public/data/i18n/${l}-data.json`)));
const inOther = (en) => own.map((d) => (typeof d[en] === 'string' ? tidy(d[en]) : ''));
const arch = read(path.join(ROOT, 'public/data/artguide/architecture.json')).buildings;
const shown = new Set(arch.filter((b) => b[7]).map((b) => tidy(b[1])));
const built = new Map();
const NOT = new Set(['Antipater of Sidon', 'Suez Canal', 'Panama Canal', 'Alexandria', 'Brasília', 'Chandigarh', 'Gulf of Corinth', 'Republic Square', 'Main Square', 'Richelieu', 'National Arena', 'Olympic Stadium', 'The Architectural Work of Le Corbusier', 'Komsomolskaya', 'Novoslobodskaya', 'Ploshchad Revolyutsii', 'Louvre Museum', 'Kremlin', 'Borobudur Temple', 'Toulouse-Blagnac', 'Auroville', 'Nowa Huta', 'Rancho Santa Fe', 'Führerbunker']);
const clean = (en) => en.replace(/ \((?:Elizabeth Tower|Twin Towers|Sears Tower|Old Bridge of Mostar|Harmandir Sahib|Djamaa el Djazaïr|Atacama Large Millimeter Array|Qhapaq Ñan)\)$/, '').replace(/ \('Bird's Nest'\)$/, '');
for (const x of read(path.join(ROOT, 'public/data/structures/items.json')).items) {
  const en = tidy(clean(x.name.en));
  if (!x.at || NOT.has(x.name.en) || shown.has(en) || taken.has(en.toLowerCase())) continue;
  built.set(en, 1);
  const es = tidy(x.name.es.replace(/ \(.*\)$/, ''));
  add({ kind: 'building', at: x.at, span: 0.1, rank: 3, where: countryAt(...x.at) ?? '', n: [en, es, ...(inOther(x.name.en).some(Boolean) ? inOther(x.name.en) : inOther(en)).map((v) => v.replace(/ \(.*\)$/, ''))], ref: x.id });
}
const museums = new Set(read(path.join(ROOT, 'public/data/artguide/collections.json')).museums.map((m) => m[0]));
for (const b of arch) {
  const en = tidy(b[1]);
  if (b[7] || b[10] < 30 || NOT.has(b[1]) || museums.has(b[0]) || built.has(en) || /Airport|station$|University|Library|Academy|Archive/i.test(en)) continue;
  if ([...built.keys()].some((k) => k.startsWith(en) || en.startsWith(k))) continue;
  add({ kind: 'building', at: [b[3], b[4]], span: 0.1, rank: b[10] >= 90 ? 3 : b[10] >= 50 ? 4 : 5, where: countryAt(b[3], b[4]) ?? '', n: [en, tidy(b[2] || b[1]), ...inOther(b[1])], ref: b[0] });
}

// The halves of one place (the Canadian Shield, the Rift Valley): only the wider.
for (let i = rows.length - 1; i >= 0; i--) {
  const r = rows[i];
  if (rows.some((o, j) => j !== i && o[7] === r[7] && o[2] === r[2] && (o[3] > r[3] || (o[3] === r[3] && j < i)) && Math.hypot((o[0] - r[0]) * Math.cos((r[1] * Math.PI) / 180), o[1] - r[1]) <= Math.max(3, (o[3] + r[3]) / 2))) rows.splice(i, 1);
}
rows.sort((a, b) => a[4] - b[4] || a[2] - b[2] || (a[7] < b[7] ? -1 : 1));
const unused = Object.keys(AKA).filter((k) => !used.has(k));
if (unused.length) console.warn(`everyday names of nothing: ${unused.join(', ')}`);
const missing = RIVERS.filter((r) => !rows.some((x) => (x[2] === KINDS.indexOf('river') || x[2] === KINDS.indexOf('canal')) && x[7] === r[1])).map((r) => r[1]);
if (missing.length) console.warn(`rivers not found: ${missing.join(', ')}`);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `{"about":"Natural Earth (public domain) and scripts/data/search/hand.mjs, by build-places.mjs","kinds":${JSON.stringify(KINDS)},\n"fields":["lon","lat","kind","span","rank","countries","size","en","es","pt","fr","de","aka","ref"],\n"rows":[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`);
console.log(`places.json: ${rows.length} places, ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
const by = {}; for (const r of rows) by[KINDS[r[2]]] = (by[KINDS[r[2]]] ?? 0) + 1;
console.log(by);
check();

function check() {
  const d = read(OUT), bad = [];
  const say = (r, m) => bad.push(`${r[7]}: ${m}`);
  const twice = new Map();
  for (const r of d.rows) {
    if (r.length !== d.fields.length) { say(r, `${r.length} fields`); continue; }
    if (!(Math.abs(r[0]) <= 180 && Math.abs(r[1]) <= 90)) say(r, 'off the map');
    if (!d.kinds[r[2]]) say(r, 'no kind');
    if (!(r[3] > 0)) say(r, 'no size');
    for (const id of r[5] ? r[5].split(',') : []) if (!meta[id]) say(r, `unknown country ${id}`);
    for (const x of r.slice(7, 12)) if (x !== 0 && (typeof x !== 'string' || !x.trim() || /['?]|\s{2}|undefined|null/.test(x))) say(r, `odd name "${x}"`);
    const k = `${r[7]}|${r[2]}|${Math.round(r[0] / 3)}|${Math.round(r[1] / 3)}`;
    if (twice.has(k)) say(r, 'twice');
    twice.set(k, r);
  }
  const by = new Map(d.rows.map((r) => [r[7], r]));
  const near = (en, lon, lat, km = 3) => { const r = by.get(en); if (!r) bad.push(`${en}: missing`); else if (Math.hypot(r[0] - lon, r[1] - lat) > km) say(r, `at ${r[0]}, ${r[1]}`); };
  near('Mount Everest', 86.9, 28, 0.2); near('Mount Fuji', 138.7, 35.4, 0.3); near('Uluru', 131, -25.3, 0.3); near('Lake Victoria', 33, -1, 1.5); near('England', -1.4, 52.7); near('Amazon', -60, -4, 14); near('Sahara', 10, 23, 14);
  near('Mediterranean Sea', 18, 35, 8); near('Danube', 20, 46, 9); near('Rhine', 7.5, 50, 4); near('Catalonia', 1.6, 41.8); near('Mallorca', 3, 39.6, 1); near('Dead Sea', 35.5, 31.5, 0.6); near('Hawaiian Islands', -157, 20.5, 5); near('Galápagos Islands', -90.8, -0.5, 2); near('Jeju Island', 126.5, 33.4, 0.5); near('Tasmania', 146.5, -42, 1); near('Lake Constance', 9.4, 47.6, 0.5); near('Eiffel Tower', 2.29, 48.86, 0.1); near('Christ the Redeemer', -43.2, -22.95, 0.1); near('Machu Picchu', -72.5, -13.2, 0.2); near('Niagara Falls', -79.07, 43.08, 0.1);
  if (bad.length) { console.error(`places.json: ${bad.length} problems\n  ${bad.slice(0, 40).join('\n  ')}`); process.exit(1); }
  console.log(`places.json: ${d.rows.length} places, in order`);
}
