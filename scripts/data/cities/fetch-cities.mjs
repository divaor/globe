// The Wikidata item of each city of the past (v0.68.0), for its picture and its names in Portuguese, French and
// German. The hand-written files (scripts/data/cities/ancient/*.json) give names and places, not items: each city is
// matched to the item that has its name as a label (English, Spanish or "mul"; else one of its names of the time;
// or its `q` when it has one) and lies within 25 km of it (6 km for ruins and villages), the best known (most Wikipedia articles) first. Asked through QLever
// (scripts/data/lives/wdqs.mjs); the answers are kept in .cache/cities and put together into
// scripts/data/cities/wikidata-cities.json, which build-cities.mjs reads.
//
//   NODE_USE_ENV_PROXY=1 node scripts/data/cities/fetch-cities.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ask, askFor, val, qidOf, point } from '../lives/wdqs.mjs';

const km = (a, b) => {
  const r = Math.PI / 180;
  const s = Math.sin(((b[1] - a[1]) * r) / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(((b[0] - a[0]) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
};
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DIR = path.join(ROOT, '.cache/cities');
const SRC = path.join(ROOT, 'scripts/data/cities/ancient');
const OUT = path.join(ROOT, 'scripts/data/cities/wikidata-cities.json');
const cities = fs.readdirSync(SRC).filter((f) => f.endsWith('.json')).sort()
  .flatMap((f) => JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8')).cities);

// The names a city went by: its name and its names of the time.
const namesOf = (c) => [...new Set([c.name.en, c.name.es, ...(c.names ?? []).flatMap((n) => [n.en, n.es])].filter(Boolean))];
const lit = (s) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const all = [...new Set(cities.flatMap(namesOf))];
const rows = [];
const SIZE = 150;
for (let i = 0; i < all.length; i += SIZE) {
  const values = all.slice(i, i + SIZE).flatMap((n) => [`${lit(n)}@en`, `${lit(n)}@mul`, `${lit(n)}@es`]).join(' ');
  rows.push(...await ask(DIR, `match-${String(i / SIZE).padStart(2, '0')}`,
    `SELECT ?item ?name ?c ?sl WHERE { VALUES ?name { ${values} } ?item rdfs:label ?name . ?item wdt:P625 ?c . OPTIONAL { ?item wikibase:sitelinks ?sl } }`));
}
// The items written by hand, whatever their labels.
const given = cities.filter((c) => c.q).map((c) => c.q);
const byQ = given.length ? await askFor(DIR, 'given', 'item', given, '?item ?c ?sl', '?item wdt:P625 ?c . OPTIONAL { ?item wikibase:sitelinks ?sl }', 300) : [];

const cand = new Map(); // name → [{q, at, sl}]
for (const b of rows) {
  const q = qidOf(val(b, 'item')), at = point(val(b, 'c'));
  if (!q || !at) continue;
  const n = val(b, 'name');
  if (!cand.has(n)) cand.set(n, []);
  cand.get(n).push({ q, at, sl: Number(val(b, 'sl') ?? 0) });
}
const givenAt = new Map(byQ.map((b) => [qidOf(val(b, 'item')), { at: point(val(b, 'c')), sl: Number(val(b, 'sl') ?? 0) }]));

const chosen = {};
const misses = [];
for (const c of cities) {
  let best = null;
  if (c.q && givenAt.get(c.q)?.at) {
    const g = givenAt.get(c.q);
    if (km(g.at, c.at) <= 60) best = { q: c.q, at: g.at, sl: g.sl, by: 'q' };
    else console.warn(`${c.id}: its q ${c.q} is ${Math.round(km(g.at, c.at))} km away: matched by name instead`);
  }
  // Its own name first, then its names of the time; never its name today (Thebes is not the item of Luxor).
  // A city still lived in may be matched to its town within 25 km; ruins and villages within 6 km, not to the modern
  // town nearby (the Palace of Nestor is not the town of Pylos, old Sukhothai not the new).
  const reach = c.today === 'city' ? 25 : 6;
  for (const names of [[c.name.en, c.name.es], (c.names ?? []).flatMap((n) => [n.en, n.es])]) {
    if (best) break;
    const seen = new Map();
    for (const n of names) for (const x of cand.get(n) ?? []) if (km(x.at, c.at) <= reach) seen.set(x.q, x);
    best = [...seen.values()].sort((a, b) => b.sl - a.sl || km(a.at, c.at) - km(b.at, c.at))[0] ?? null;
  }
  if (best) chosen[c.id] = { q: best.q, km: Math.round(km(best.at, c.at) * 10) / 10 };
  else misses.push(c.id);
}

// The picture and the names of each item.
const qs = [...new Set(Object.values(chosen).map((x) => x.q))];
const pics = await askFor(DIR, 'pics', 'item', qs, '?item ?img', '?item wdt:P18 ?img .', 300);
const labels = await askFor(DIR, 'labels', 'item', qs, '?item ?pt ?fr ?de',
  `OPTIONAL { ?item rdfs:label ?pt FILTER(lang(?pt)='pt') } OPTIONAL { ?item rdfs:label ?fr FILTER(lang(?fr)='fr') } OPTIONAL { ?item rdfs:label ?de FILTER(lang(?de)='de') }`, 300);
const img = {}, lab = {};
for (const b of pics) {
  const q = qidOf(val(b, 'item')), f = decodeURIComponent((val(b, 'img') ?? '').split('/').pop() ?? '').replace(/_/g, ' ');
  if (q && f && !img[q]) img[q] = f;
}
for (const b of labels) {
  const q = qidOf(val(b, 'item'));
  if (q && !lab[q]) lab[q] = { pt: val(b, 'pt') ?? null, fr: val(b, 'fr') ?? null, de: val(b, 'de') ?? null };
}
const out = { about: 'The Wikidata (CC0) item matched to each city of the past by fetch-cities.mjs, with its picture (P18) and its names in Portuguese, French and German. id → { q, km (from the hand-written place), img, pt, fr, de }.', cities: {} };
for (const c of cities) {
  const x = chosen[c.id];
  if (!x) continue;
  out.cities[c.id] = { q: x.q, km: x.km, img: img[x.q] ?? null, ...(lab[x.q] ?? {}) };
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log(`${Object.keys(out.cities).length} of ${cities.length} cities matched; ${Object.values(out.cities).filter((x) => x.img).length} with a picture`);
if (misses.length) console.log(`no item for: ${misses.join(', ')}`);
