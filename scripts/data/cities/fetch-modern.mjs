// Today's big cities at past dates (v0.69.0): when each was founded and how many people it had over time, from
// Wikidata (CC0), for the Time machine. The cities are those of modern-pick.mjs (every one of the app's cities over
// 300,000 people and every capital, less those the cities of the past already hold). Each is matched to the Wikidata
// settlement that has its name as a label or alias (English or Spanish) within 25 km, the best known first; its
// founding (inception, P571) and its population statements with a date (P1082 with P585) are fetched. Asked through
// QLever (scripts/data/lives/wdqs.mjs), kept in .cache/cities-modern, and written to
// scripts/data/cities/wikidata-modern.json, which build-modern.mjs reads with the hand-written modern/*.json.
//
//   NODE_USE_ENV_PROXY=1 node scripts/data/cities/fetch-modern.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ask, askFor, val, qidOf, point, yearOf } from '../lives/wdqs.mjs';
import { km, pickModern } from './modern-pick.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DIR = path.join(ROOT, '.cache/cities-modern');
const OUT = path.join(ROOT, 'scripts/data/cities/wikidata-modern.json');
const picked = pickModern(ROOT);
console.log(`${picked.length} cities to match`);

const lit = (s) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const names = [...new Set(picked.flatMap((c) => [c.name, c.es].filter(Boolean)))];
const rows = [];
const SIZE = 120;
for (let i = 0; i < names.length; i += SIZE) {
  const values = names.slice(i, i + SIZE).flatMap((n) => [`${lit(n)}@en`, `${lit(n)}@es`]).join(' ');
  rows.push(...await ask(DIR, `match-${String(i / SIZE).padStart(2, '0')}`,
    `PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?item ?name ?c ?sl WHERE { VALUES ?name { ${values} } { ?item rdfs:label ?name } UNION { ?item skos:altLabel ?name }
  ?item wdt:P625 ?c . ?item wdt:P1082 ?pop . OPTIONAL { ?item wikibase:sitelinks ?sl } }`));
}
const cand = new Map();
for (const b of rows) {
  const q = qidOf(val(b, 'item')), at = point(val(b, 'c'));
  if (!q || !at) continue;
  const n = val(b, 'name');
  if (!cand.has(n)) cand.set(n, new Map());
  cand.get(n).set(q, { q, at, sl: Number(val(b, 'sl') ?? 0) });
}
const chosen = new Map();
const misses = [];
for (const c of picked) {
  const seen = new Map();
  for (const n of [c.name, c.es].filter(Boolean)) for (const x of cand.get(n)?.values() ?? []) if (km(x.at, c.at) <= 25) seen.set(x.q, x);
  const best = [...seen.values()].sort((a, b) => b.sl - a.sl || km(a.at, c.at) - km(b.at, c.at))[0];
  if (best) chosen.set(c, best.q); else misses.push(c.name);
}
const qs = [...new Set(chosen.values())];
console.log(`${qs.length} matched; no item for ${misses.length}`);

// The founding and the population over time.
const inc = await askFor(DIR, 'inception', 'item', qs, '?item ?t', '?item wdt:P571 ?t .', 300);
const pops = await askFor(DIR, 'population', 'item', qs, '?item ?n ?t', '?item p:P1082 ?s . ?s ps:P1082 ?n . ?s pq:P585 ?t .', 200);
const labels = await askFor(DIR, 'labels', 'item', qs, '?item ?en ?es',
  `OPTIONAL { ?item rdfs:label ?en FILTER(lang(?en)='en') } OPTIONAL { ?item rdfs:label ?es FILTER(lang(?es)='es') }`, 300);
const founded = {}, series = {}, lab = {};
for (const b of inc) {
  const q = qidOf(val(b, 'item')), y = yearOf(val(b, 't'));
  if (q && y != null && (founded[q] == null || y < founded[q])) founded[q] = y;
}
for (const b of pops) {
  const q = qidOf(val(b, 'item')), y = yearOf(val(b, 't')), n = Number(val(b, 'n'));
  if (!q || y == null || !(n > 0)) continue;
  ((series[q] ??= {})[y] ??= []).push(n);
}
for (const b of labels) { const q = qidOf(val(b, 'item')); if (q && !lab[q]) lab[q] = { en: val(b, 'en') ?? null, es: val(b, 'es') ?? null }; }
const out = { about: 'Today’s big cities matched to Wikidata (CC0) by fetch-modern.mjs: the app’s name, place and population, the item, its founding year (earliest P571) and its population statements by year (P1082 with P585; several values in a year are all kept).', cities: [] };
for (const c of picked) {
  const q = chosen.get(c);
  if (!q) continue;
  const pop = Object.entries(series[q] ?? {}).map(([y, ns]) => [Number(y), ns]).sort((a, b) => a[0] - b[0]);
  out.cities.push({ name: c.name, es: c.es, at: c.at, pop: c.pop, country: c.country, capital: c.capital, q, label: lab[q] ?? null, founded: founded[q] ?? null, census: pop });
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 0) + '\n');
console.log(`${out.cities.length} cities written; with a founding year ${out.cities.filter((c) => c.founded != null).length}; with population before 1900 ${out.cities.filter((c) => c.census.some((p) => p[0] < 1900)).length}`);
if (misses.length) console.log(`no item for: ${misses.slice(0, 80).join(', ')}${misses.length > 80 ? '…' : ''}`);
