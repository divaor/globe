// Homes of the world (v0.94.0): checks scripts/data/homes/*.json (README.md has the format) and joins them into
// public/data/homes/homes.json, read by src/layers/packs/homes.ts.
//   node scripts/data/homes/build-homes.mjs [--check] [--lint] [--only africa.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import { geoContains, geoDistance } from 'd3-geo';

const SRC = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SRC, '../../..');
const OUT = path.join(ROOT, 'public/data/homes/homes.json');
const check = process.argv.includes('--check'), lint = process.argv.includes('--lint');
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const MAIN = ['earth', 'wood', 'stone', 'brick', 'plant', 'tent', 'dug', 'snow', 'concrete'];
const ANSWERS = ['cold', 'heat', 'rain', 'flood', 'wind', 'snow', 'quake', 'moving', 'many', 'defence', 'little'];
const STATUS = ['common', 'fewer', 'rare', 'past'];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const T = (v) => v && typeof v === 'object' && typeof v.en === 'string' && typeof v.es === 'string' && v.en.trim() && v.es.trim();
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

const topo = read('public/data/base/countries-10m.json');
const countries = new Map(feature(topo, topo.objects.countries).features.map((f) => [String(f.id), f]));
let errors = 0, warnings = 0;
const err = (w, m) => { errors++; console.error(`✗ ${w}: ${m}`); };
const warn = (w, m) => { warnings++; if (lint) console.warn(`! ${w}: ${m}`); };
/** How far a point is from a country's land, in km (0 inside). */
function kmFrom(f, at) {
  if (geoContains(f, at)) return 0;
  let best = Infinity;
  for (const p of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) for (const ring of p) for (const c of ring) best = Math.min(best, geoDistance(at, c));
  return best * 6371;
}
// The stories that tell of a home: the item of the same id, else of the same Wikipedia article (homes first).
const living = read('public/data/living/items.json').items.filter((x) => x.story);
const byId = new Map(living.map((x) => [x.id, x])), byWiki = new Map();
for (const x of living) if (x.wiki?.en && (x.cat === 'home' || !byWiki.has(x.wiki.en))) byWiki.set(x.wiki.en, x);

const homes = [], ids = new Map(), LIMIT = { text: 340, built: 420, inside: 420, today: 420, walls: 110, roof: 110, floor: 90, people: 70, place: 80 };
for (const file of fs.readdirSync(SRC).filter((f) => f.endsWith('.json') && (!only || f === only)).sort()) {
  const src = JSON.parse(fs.readFileSync(path.join(SRC, file), 'utf8'));
  if (!T(src.region)) err(file, 'needs a region { en, es }');
  if (!Array.isArray(src.sources) || src.sources.length < 5) err(file, 'needs at least 5 sources');
  for (const h of src.homes ?? []) {
    const w = `${file} ${h.id ?? h.name?.en ?? '?'}`;
    if (!ID.test(h.id ?? '')) err(w, 'id: lowercase words joined by hyphens');
    if (ids.has(h.id)) err(w, `id also used in ${ids.get(h.id)}`);
    ids.set(h.id, file);
    for (const k of ['name', 'place', 'people', 'walls', 'roof', 'text', 'built', 'inside', 'today']) if (!T(h[k])) err(w, `${k}: needs { en, es }`);
    for (const k of ['floor', 'when']) if (h[k] != null && !T(h[k])) err(w, `${k}: needs { en, es }`);
    for (const [k, n] of Object.entries(LIMIT)) for (const l of ['en', 'es']) if ((h[k]?.[l] ?? '').length > n) err(w, `${k}.${l}: ${h[k][l].length} characters, the most is ${n}`);
    if (!MAIN.includes(h.main)) err(w, `main: one of ${MAIN.join(', ')}`);
    if (!STATUS.includes(h.status)) err(w, `status: one of ${STATUS.join(', ')}`);
    if (!Array.isArray(h.answers) || !h.answers.length || h.answers.length > 4 || h.answers.some((a) => !ANSWERS.includes(a)) || new Set(h.answers).size !== h.answers.length) err(w, `answers: 1 to 4 of ${ANSWERS.join(', ')}`);
    if (!Number.isInteger(h.from) || h.from < -40000 || h.from > 2026) err(w, 'from: a year, BC negative');
    if ((h.status === 'past') !== (h.until != null)) err(w, '"until" goes with status "past", and only with it');
    if (h.until != null && !(h.until > h.from && h.until <= 2026)) err(w, 'until: a year after "from"');
    if (h.aka && !(Array.isArray(h.aka.en) && Array.isArray(h.aka.es))) err(w, 'aka: { en: [], es: [] }');
    if (typeof h.wiki?.en !== 'string' || typeof h.wiki?.es !== 'string') err(w, 'wiki: { en, es }, "" where there is none');
    else if (!h.wiki.en && !h.wiki.es) warn(w, 'no Wikipedia article: no picture');
    if (!Array.isArray(h.countries) || h.countries[0] !== h.country) err(w, 'countries: a list whose first is `country`');
    for (const c of h.countries ?? []) if (!countries.has(c)) err(w, `no country ${c} on the map`);
    if (!Array.isArray(h.at) || h.at.length !== 2) err(w, 'at: [lon, lat]');
    else if (countries.has(h.country)) { const km = kmFrom(countries.get(h.country), h.at); if (km > 25) err(w, `at: ${Math.round(km)} km from ${h.country}`); else if (km > 2) warn(w, `at: ${Math.round(km)} km off the coast or border of ${h.country}`); }
    for (const l of ['en', 'es']) for (const k of ['text', 'built', 'inside', 'today']) if (h[k]?.[l] && !/[.!?»)']$/.test(h[k][l].trim())) err(w, `${k}.${l}: ends without a full stop`);
    if (errors) continue;
    const st = byId.get(h.id) ?? (h.wiki.en ? byWiki.get(h.wiki.en) : null);
    const two = (v) => [v.en.trim(), v.es.trim()];
    homes.push({ id: h.id, n: two(h.name), m: h.main, at: h.at.map((v) => Math.round(v * 1e4) / 1e4), c: h.countries, y: h.from, s: h.status, a: h.answers,
      p: two(h.place), pe: two(h.people), wa: two(h.walls), ro: two(h.roof), ...(h.floor ? { fl: two(h.floor) } : {}), tx: two(h.text), bu: two(h.built), in: two(h.inside), td: two(h.today),
      w: [h.wiki.en, h.wiki.es], ...(h.when ? { wh: two(h.when) } : {}), ...(h.until != null ? { l: h.until } : {}), ...(h.aka && (h.aka.en.length || h.aka.es.length) ? { k: [h.aka.en, h.aka.es] } : {}),
      ...(st ? { st: [st.story, st.step ?? 0] } : {}) });
  }
}
if (errors) { console.error(`${errors} errors`); process.exit(1); }
homes.sort((a, b) => a.y - b.y || (a.id < b.id ? -1 : 1));
const text = JSON.stringify({ homes });
const count = (k, of) => of.map((v) => `${v} ${homes.filter((h) => (Array.isArray(h[k]) ? h[k].includes(v) : h[k] === v)).length}`).join(', ');
if (check || only) {
  if (!only && (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text)) { console.error('public/data/homes/homes.json is not up to date: run node scripts/data/homes/build-homes.mjs'); process.exit(1); }
} else { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, text); }
console.log(`ok: ${homes.length} homes in ${new Set(homes.flatMap((h) => h.c)).size} countries, ${homes.filter((h) => h.st).length} told in the stories; ${warnings} warnings${lint ? '' : ' (--lint lists them)'}`);
console.log(`   ${count('m', MAIN)}\n   ${count('a', ANSWERS)}\n   ${count('s', STATUS)}`);
