#!/usr/bin/env node
/**
 * Countries drawn whole (v0.58.1). Natural Earth draws a few areas apart from the country they belong to: the north of
 * Cyprus that Turkish Cypriots administer (recognised only by Türkiye) and the UN buffer zone across the island,
 * Somaliland (independent in fact since 1991, recognised by almost no one), and Baikonur (Kazakhstan's, leased to
 * Russia). On the map and in the games each was land of no country: tapping the north of Cyprus in Fill the map was
 * not Cyprus. The app draws them as the UN and nearly every country count them, as part of their country (Western
 * Sahara, the same way round, was made whole in v0.43.6). The British bases on Cyprus (Akrotiri, Dhekelia) stay
 * apart: they are the United Kingdom's.
 *
 * build-base.mjs makes the base files whole as it builds them; the files built from them (the border graph, Put it on
 * the map's places, the animals' and plants' countries, the legacies' groups, the travel guide, the countries'
 * attributes) are made whole here too. Run with no arguments, it makes every built file whole in place (each step
 * leaves a whole file as it is); `--check` fails if any of them still names a part on its own.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeArcs } from 'topojson-client';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DATA = path.join(ROOT, 'public/data');

/** Each part and the country it is drawn in. */
export const WHOLE = { CYN: 'CYP', CNM: 'CYP', SOL: 'SOM', KAB: 'KAZ' };
export const wholeId = (id) => WHOLE[id] ?? id;
const isPart = (id) => Object.prototype.hasOwnProperty.call(WHOLE, id);

/** A list of country ids with each part named by its country, once, in the list's order. */
export function wholeList(ids) {
  const out = [];
  for (const id of ids) { const w = wholeId(id); if (!out.includes(w)) out.push(w); }
  return out;
}

/** A countries TopoJSON with each part merged into its country's shape (the lines between them gone, no other shape
 *  touched: the merge reuses the drawn arcs). The country keeps its id and properties. Returns the ids merged. */
export function wholeTopology(topo, object = 'countries') {
  const geoms = topo.objects[object].geometries;
  const idOf = (g) => g.id ?? g.properties?.id;
  const byId = new Map(geoms.map((g) => [idOf(g), g]));
  const merged = [];
  for (const [part, to] of Object.entries(WHOLE)) {
    const p = byId.get(part), c = byId.get(to);
    if (!p) continue;
    if (!c) throw new Error(`${object}: ${part} is drawn but ${to}, its country, is not`);
    const m = mergeArcs(topo, [c, p]);
    c.type = m.type; c.arcs = m.arcs;
    byId.delete(part);
    merged.push(part);
  }
  topo.objects[object].geometries = geoms.filter((g) => !isPart(idOf(g)));
  return merged;
}

/** The countries' properties without the parts; each country counts its parts' people. */
export function wholeMeta(meta) {
  for (const [part, to] of Object.entries(WHOLE)) {
    const p = meta[part];
    if (!p) continue;
    if (meta[to] && p.pop) meta[to].pop = Math.round((meta[to].pop ?? 0) + p.pop);
    delete meta[part];
  }
  return meta;
}

/** The states layer: a part's region (Northern Cyprus, Somaliland, Baikonur) becomes a region of its country.
 *  Returns each part's region name, for its towns. */
export function wholeAdmin1(topo) {
  const names = {};
  for (const g of topo.objects.admin1.geometries) {
    const a = g.properties?.a;
    if (!isPart(a)) continue;
    names[a] = g.properties.n;
    g.properties.a = WHOLE[a];
  }
  return names;
}

/** The city list: a part's towns are its country's, in the part's region; its own capital is a region's capital. */
export function wholeCities(cities, regions = {}) {
  const f = cities.fields, C = f.indexOf('country'), CAP = f.indexOf('capital'), A1 = f.indexOf('admin1');
  for (const r of cities.rows) {
    const part = r[C];
    if (!isPart(part)) continue;
    r[C] = WHOLE[part];
    if (r[CAP] === 2) r[CAP] = 1;
    if (!r[A1] && regions[part]) r[A1] = regions[part];
  }
  return cities;
}

// ---------------------------------------------------------------------------------------------------------------
// The files built from the base.

const read = (rel) => JSON.parse(fs.readFileSync(path.join(DATA, rel), 'utf8'));
const write = (rel, v) => fs.writeFileSync(path.join(DATA, rel), JSON.stringify(v));

/** Each built file: how to make it whole, and what is left of the parts in it (for --check). */
const DERIVED = {
  // The border graph: rebuilt from the whole map by play/build-borders.mjs (Djibouti borders Somalia); checked here.
  'play/borders.json': { fix: null },
  // Put it on the map: a part's places join its country's.
  'onmap/places.json': {
    fix(d) {
      const byCountry = d.countries ?? d;
      for (const [p, to] of Object.entries(WHOLE)) {
        if (!byCountry[p]) continue;
        byCountry[to] = [...(byCountry[to] ?? []), ...byCountry[p]];
        delete byCountry[p];
      }
      return d;
    },
  },
  // The countries' attributes: no row of its own; a country's neighbours named whole.
  'attributes/countries.json': {
    fix(d) {
      for (const p of Object.keys(WHOLE)) {
        delete d.data[p];
        for (const f of Object.values(d.fields ?? {})) if (f?.categories) delete f.categories[p];
      }
      for (const [id, row] of Object.entries(d.data)) {
        if (!Array.isArray(row.borders)) continue;
        row.borders = wholeList(row.borders).filter((b) => b !== id);
        if ('neighbours_count' in row) row.neighbours_count = row.borders.length;
      }
      return d;
    },
  },
  // Lists of countries: the legacies' groups, the animals' and plants' countries.
  'legacies/index.json': { fix: (d) => mapLists(d) },
  'wild/animals.json': { fix: (d) => mapLists(d) },
  'green/plants.json': { fix: (d) => mapLists(d) },
  // The travel guide's cities: [id, name, …, lon, lat, country, …].
  'guide/index.json': { fix: (d) => mapRows(d) },
};

const ID = /^[A-Z]{3}$/;
/** Every list of country ids in a value, made whole (a list: strings, all three capital letters). */
function mapLists(v) {
  if (Array.isArray(v)) {
    if (v.length && v.every((x) => typeof x === 'string' && ID.test(x))) return wholeList(v);
    return v.map(mapLists);
  }
  if (v && typeof v === 'object') { for (const k of Object.keys(v)) v[k] = mapLists(v[k]); }
  return v;
}
/** Rows (arrays of mixed values) whose country is a part: given their country's id. */
function mapRows(v) {
  if (Array.isArray(v)) {
    const mixed = v.some((x) => typeof x !== 'string');
    return v.map((x) => (mixed && typeof x === 'string' && isPart(x) ? WHOLE[x] : mapRows(x)));
  }
  if (v && typeof v === 'object') { for (const k of Object.keys(v)) v[k] = mapRows(v[k]); }
  return v;
}

/** The parts still named in a value: as a key, in a list or a row, or as a shape's or region's country (`id`, `a`).
 *  (Other fields may hold the same letters for something else: SOL is the Solomon Islands' vehicle code.) */
function leftovers(v, out = new Set(), key = '') {
  if (typeof v === 'string') { if (isPart(v) && (key === '[]' || key === 'id' || key === 'a')) out.add(v); }
  else if (Array.isArray(v)) v.forEach((x) => leftovers(x, out, '[]'));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (isPart(k)) out.add(k); leftovers(x, out, k); }
  return out;
}

const BASE_FILES = ['base/countries-110m.json', 'base/countries-50m.json', 'base/countries-10m.json', 'base/countries-meta.json', 'base/admin1.json', 'base/cities.json'];

function wholeBase() {
  for (const res of ['110m', '50m', '10m']) {
    const rel = `base/countries-${res}.json`, t = read(rel);
    const m = wholeTopology(t);
    if (m.length) { write(rel, t); console.log(`${rel}: ${m.join(', ')} merged`); }
  }
  const meta = read('base/countries-meta.json');
  if (Object.keys(WHOLE).some((p) => meta[p])) { write('base/countries-meta.json', wholeMeta(meta)); console.log('base/countries-meta.json: parts left out'); }
  const a1 = read('base/admin1.json');
  const regions = wholeAdmin1(a1);
  if (Object.keys(regions).length) { write('base/admin1.json', a1); console.log(`base/admin1.json: ${Object.values(regions).join(', ')} moved`); }
  const cities = read('base/cities.json');
  const before = JSON.stringify(cities);
  // Their regions' names (as the states layer has them), when the states layer was made whole already.
  wholeCities(cities, { CYN: 'Northern Cyprus', SOL: 'Somaliland', KAB: 'Baikonur', ...regions });
  if (JSON.stringify(cities) !== before) { write('base/cities.json', cities); console.log('base/cities.json: towns moved'); }
}

function check() {
  const bad = [];
  for (const rel of [...BASE_FILES, ...Object.keys(DERIVED)]) {
    const v = read(rel);
    const left = [...leftovers(rel.startsWith('base/countries-') && !rel.endsWith('meta.json') ? v.objects : v)];
    if (left.length) bad.push(`${rel}: ${left.join(', ')}`);
  }
  if (bad.length) { console.error(`parts drawn apart from their country (run node scripts/data/whole-countries.mjs):\n  ${bad.join('\n  ')}`); process.exit(1); }
  console.log(`whole countries: ${Object.entries(WHOLE).map(([p, c]) => `${p}→${c}`).join(', ')} in ${BASE_FILES.length + Object.keys(DERIVED).length} files`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) check();
  else {
    if (!process.argv.includes('--derived')) wholeBase();
    for (const [rel, { fix }] of Object.entries(DERIVED)) {
      if (!fix) continue;
      const v = read(rel), before = JSON.stringify(v);
      const after = fix(v);
      if (JSON.stringify(after) !== before) { write(rel, after); console.log(`${rel}: made whole`); }
    }
  }
}
