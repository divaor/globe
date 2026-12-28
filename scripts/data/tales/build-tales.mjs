// Fairy and folk tales of the world (v0.107.0): checks scripts/data/tales/tales-*.json (README.md has the format) and joins
// them into public/data/tales/tales.json, read by src/layers/packs/tales.ts, and countries.json, for the countries' cards.
//   node scripts/data/tales/build-tales.mjs [--check] [--lint] [--only tales-asia.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import { geoContains, geoDistance } from 'd3-geo';

const SRC = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SRC, '../../..');
const OUT = path.join(ROOT, 'public/data/tales/tales.json'), HOMES = path.join(ROOT, 'public/data/tales/countries.json');
const check = process.argv.includes('--check'), lint = process.argv.includes('--lint');
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const KIND = ['magic', 'dark', 'animal', 'clever', 'lesson', 'little', 'author'];
const IDEAS = ['stepmother', 'animal-spouse', 'small-hero', 'helper', 'promise', 'forbidden', 'sleep', 'lost-children', 'eaten', 'greed', 'kindness', 'test', 'disguise', 'race', 'escape', 'foolish'];
const LANGS = ['en', 'es', 'pt', 'fr', 'de'];
const LIMIT = { story: 620, before: 420, means: 340, today: 320, people: 80, place: 90 };
const FIELDS = new Set(['id', 'name', 'aka', 'icon', 'kind', 'ideas', 'type', 'at', 'place', 'country', 'countries', 'people', 'told', 'story', 'before', 'means', 'today', 'versions', 'wiki', 'src']);
const VFIELDS = new Set(['year', 'at', 'place', 'country', 'by', 'what', 'from', 'sure']);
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
const year = (y) => Number.isInteger(y) && y !== 0 && y >= -5000 && y <= 2026;
/** A point, in its country. */
function point(w, at, c) {
  if (!Array.isArray(at) || at.length !== 2 || !at.every(Number.isFinite)) return err(w, 'at: [lon, lat]');
  if (!countries.has(c)) return err(w, `no country ${c} on the map`);
  const km = kmFrom(countries.get(c), at);
  if (km > 60) err(w, `at: ${Math.round(km)} km from ${c}`); else if (km > 15) warn(w, `at: ${Math.round(km)} km off the coast or border of ${c}`);
}
const texts = (w, k, v, max, stop = true) => {
  if (!T(v)) return err(w, `${k}: needs { en, es }`);
  for (const g of ['en', 'es']) {
    if (v[g].length > max) err(w, `${k}.${g}: ${v[g].length} characters, the most is ${max}`);
    if (/[‘’“”]/.test(v[g])) err(w, `${k}.${g}: straight quotes and apostrophes, not curly ones`);
    if (stop && !/[.!?»)'"]$/.test(v[g].trim())) err(w, `${k}.${g}: ends without a full stop`);
  }
};

const tales = [], ids = new Map(), spots = new Map();
for (const file of fs.readdirSync(SRC).filter((f) => /^tales-.*\.json$/.test(f) && (!only || f === only)).sort()) {
  let src;
  try { src = JSON.parse(fs.readFileSync(path.join(SRC, file), 'utf8')); } catch (e) { err(file, `not valid JSON: ${e.message}`); continue; }
  if (!T(src.region)) err(file, 'needs a region { en, es }');
  for (const t of src.tales ?? []) {
    const w = `${file} ${t.id ?? t.name?.en ?? '?'}`;
    for (const k of Object.keys(t)) if (!FIELDS.has(k)) err(w, `unknown field "${k}"`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.id ?? '')) err(w, 'id: lowercase words joined by hyphens');
    if (ids.has(t.id)) err(w, `id also used in ${ids.get(t.id)}`);
    ids.set(t.id, file);
    for (const g of LANGS) if (!t.name?.[g]?.trim()) err(w, `name: needs "${g}"`);
    for (const k of ['story', 'before', 'means', 'today']) texts(w, k, t[k], LIMIT[k]);
    for (const k of ['people', 'place']) texts(w, k, t[k], LIMIT[k], false);
    if (!t.icon || [...new Intl.Segmenter().segment(t.icon)].length !== 1) err(w, 'icon: one emoji');
    if (!KIND.includes(t.kind)) err(w, `kind: one of ${KIND.join(', ')}`);
    if (!Array.isArray(t.ideas) || t.ideas.length > 3 || t.ideas.some((m) => !IDEAS.includes(m)) || new Set(t.ideas).size !== t.ideas.length) err(w, `ideas: 0 to 3 of ${IDEAS.join(', ')}`);
    if (t.type != null && !/^ATU \d{1,4}[A-Z]?\*{0,2}$/.test(t.type)) err(w, 'type: like "ATU 510A"');
    if (!Array.isArray(t.countries) || t.countries[0] !== t.country) err(w, 'countries: a list whose first is `country`');
    for (const c of t.countries ?? []) if (!countries.has(c)) err(w, `no country ${c} on the map`);
    point(w, t.at, t.country);
    const spot = (t.at ?? []).map((v) => Number(v).toFixed(1)).join(','); if (spots.has(spot)) warn(w, `at: the same place as ${spots.get(spot)}`); spots.set(spot, t.id);
    if (!Array.isArray(t.versions) || t.versions.length < 2 || t.versions.length > 7) err(w, 'versions: 2 to 7');
    (t.versions ?? []).forEach((v, i) => {
      const x = `${w}, version ${i}`;
      for (const k of Object.keys(v)) if (!VFIELDS.has(k)) err(x, `unknown field "${k}"`);
      if (!year(v.year)) err(x, 'year: a year, BC negative');
      if (i && v.year < t.versions[i - 1].year) err(x, 'the versions go by year');
      texts(x, 'place', v.place, 90, false); texts(x, 'by', v.by, 90, false); texts(x, 'what', v.what, 170);
      point(x, v.at, v.country);
      if ((v.from == null) !== (v.sure == null)) err(x, 'from and sure go together');
      if (v.from != null && (!Number.isInteger(v.from) || v.from < 0 || v.from >= i)) err(x, 'from: the number of an earlier version, from 0');
      if (v.sure != null && !['known', 'maybe'].includes(v.sure)) err(x, 'sure: known or maybe');
    });
    const first = t.versions?.[0]?.year;
    if (t.told != null) {
      if (!year(t.told.year) || t.told.year >= first) err(w, 'told.year: a year before the first version');
      texts(w, 'told.how', t.told.how, 240);
    }
    if (t.aka && !(Array.isArray(t.aka.en) && Array.isArray(t.aka.es))) err(w, 'aka: { en: [], es: [] }');
    if (typeof t.wiki?.en !== 'string' || typeof t.wiki?.es !== 'string') err(w, 'wiki: { en, es }, "" where there is none');
    else if (!t.wiki.en && !t.wiki.es) warn(w, 'no Wikipedia article: no picture');
    if (!Array.isArray(t.src) || !t.src.length || t.src.length > 4 || t.src.some((s) => typeof s !== 'string' || s.length < 8)) err(w, 'src: 1 to 4 works it rests on');
    if (errors) continue;
    const two = (v) => [v.en.trim(), v.es.trim()], pt = (at) => at.map((v) => Math.round(v * 1e3) / 1e3);
    tales.push({ id: t.id, n: LANGS.map((g) => t.name[g].trim()), i: t.icon, k: t.kind, m: t.ideas, ...(t.type ? { ty: t.type } : {}), at: pt(t.at), c: t.countries, p: two(t.place), pe: two(t.people), y: first,
      ...(t.told ? { t: t.told.year, th: two(t.told.how) } : {}), st: two(t.story), be: two(t.before), me: two(t.means), td: two(t.today),
      v: t.versions.map((v) => ({ y: v.year, at: pt(v.at), p: two(v.place), c: v.country, by: two(v.by), wh: two(v.what), ...(v.from != null ? { f: v.from, s: v.sure } : {}) })),
      w: [t.wiki.en, t.wiki.es], ...(t.aka && (t.aka.en.length || t.aka.es.length) ? { a: [t.aka.en, t.aka.es] } : {}), src: t.src });
  }
}
if (errors) { console.error(`${errors} errors`); process.exit(1); }
tales.sort((a, b) => a.y - b.y || (a.id < b.id ? -1 : 1));
const text = JSON.stringify({ tales });
// By country, the tales of few countries first (a country's own before those of half a continent).
const by = {};
tales.forEach((t, i) => { for (const c of t.c) (by[c] ??= []).push(i); });
for (const list of Object.values(by)) list.sort((a, b) => tales[a].c.length - tales[b].c.length || tales[a].y - tales[b].y);
const homes = JSON.stringify({ n: tales.map((t) => [t.i, ...t.n]), c: Object.fromEntries(Object.entries(by).sort(([a], [b]) => (a < b ? -1 : 1))) });
if (check || only) {
  if (!only) for (const [f, x] of [[OUT, text], [HOMES, homes]]) if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== x) { console.error(`${path.relative(ROOT, f)} is not up to date: run node scripts/data/tales/build-tales.mjs`); process.exit(1); }
} else { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, text); fs.writeFileSync(HOMES, homes); }
const count = (k, of) => of.map((v) => `${v} ${tales.filter((h) => (Array.isArray(h[k]) ? h[k].includes(v) : h[k] === v)).length}`).join(', ');
const vs = tales.flatMap((t) => t.v);
console.log(`ok: ${tales.length} tales at home in ${new Set(tales.flatMap((t) => t.c)).size} countries, ${vs.length} versions (${vs.filter((v) => v.s === 'known').length} known to come from another, ${vs.filter((v) => v.s === 'maybe').length} maybe); ${warnings} warnings${lint ? '' : ' (--lint lists them)'}`);
console.log(`   kinds: ${count('k', KIND)}\n   ideas: ${count('m', IDEAS)}`);
