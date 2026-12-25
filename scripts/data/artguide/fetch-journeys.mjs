// Where the masterpieces came from and where they have been (v0.67.0): for each work of public/data/artguide
// (collections.json), what Wikidata (CC0) says about where it was made (P1071), where and when it was found (P189,
// P575), the collections and places it has been in with their dates (P195, P276 with P580/P582), and for each artist
// where they worked and when (P937), so a painting with no place of its own can be placed where its artist worked
// that year. Also when each museum opened (P571). Asked through QLever (scripts/data/lives/wdqs.mjs); the answers are
// kept in .cache/artjourney and put together into scripts/data/artguide/wikidata-journeys.json, which the build reads.
//
//   NODE_USE_ENV_PROXY=1 node scripts/data/artguide/fetch-journeys.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { askFor, val, qidOf, point, yearOf } from '../lives/wdqs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DIR = path.join(ROOT, '.cache/artjourney');
const OUT = path.join(ROOT, 'scripts/data/artguide/wikidata-journeys.json');
const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/artguide/collections.json'), 'utf8'));
const works = d.works.map((w) => w[0]);
const artists = d.artists.map((a) => a[0]);
const museums = d.museums.map((m) => m[0]);

// A place's point: its own, or that of where it is (a collection kept in a palace, a church in a town).
const WHERE = (v) => `OPTIONAL { ?${v} wdt:P625 ?c1 } OPTIONAL { ?${v} wdt:P276/wdt:P625 ?c2 } OPTIONAL { ?${v} wdt:P159/wdt:P625 ?c3 } OPTIONAL { ?${v} wdt:P131/wdt:P625 ?c4 }`;
const at = (b) => point(val(b, 'c1') ?? val(b, 'c2') ?? val(b, 'c3') ?? val(b, 'c4'), 3);
const day = (t) => (t ? t.slice(0, 10) : null);

const made = await askFor(DIR, 'made', 'w', works, '?w ?x ?c1 ?c2 ?c3 ?c4', `?w wdt:P1071 ?x . ${WHERE('x')}`, 400);
const found = await askFor(DIR, 'found', 'w', works, '?w ?x ?c1 ?c2 ?c3 ?c4', `?w wdt:P189 ?x . ${WHERE('x')}`, 400);
const foundWhen = await askFor(DIR, 'foundwhen', 'w', works, '?w ?t', '?w wdt:P575 ?t .', 500);
const cols = await askFor(DIR, 'cols', 'w', works, '?w ?x ?s ?e ?c1 ?c2 ?c3 ?c4', `?w p:P195 ?st . ?st ps:P195 ?x . OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e } ${WHERE('x')}`, 300);
const locs = await askFor(DIR, 'locs', 'w', works, '?w ?x ?s ?e ?c1 ?c2 ?c3 ?c4', `?w p:P276 ?st . ?st ps:P276 ?x . OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e } ${WHERE('x')}`, 300);
const worked = await askFor(DIR, 'worked', 'a', artists, '?a ?x ?s ?e ?c1 ?c2 ?c3 ?c4', `?a p:P937 ?st . ?st ps:P937 ?x . OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e } ${WHERE('x')}`, 300);
const opened = await askFor(DIR, 'opened', 'm', museums, '?m ?t', '?m wdt:P571 ?t .', 300);
// When each work was made (P571), read with BC years right: build-artguide.mjs corrects its BC years with these.
const inc = await askFor(DIR, 'inc', 'w', works, '?w ?t', '?w wdt:P571 ?t .', 500);

// Names of every place met, in English and Spanish ("mul" when that is all there is).
const places = new Set();
for (const rows of [made, found, cols, locs, worked]) for (const b of rows) { const x = qidOf(val(b, 'x')); if (x) places.add(x); }
const labels = await askFor(DIR, 'labels', 'x', [...places], '?x ?en ?es ?mul',
  `OPTIONAL { ?x rdfs:label ?en FILTER(lang(?en)='en') } OPTIONAL { ?x rdfs:label ?es FILTER(lang(?es)='es') } OPTIONAL { ?x rdfs:label ?mul FILTER(lang(?mul)='mul') }`, 400);
const names = {};
for (const b of labels) {
  const x = qidOf(val(b, 'x')), en = val(b, 'en') ?? val(b, 'mul') ?? null, es = val(b, 'es') ?? null;
  if (!x || !en) continue;
  names[x] ??= [en, es && es !== en ? es : 0];
}

const out = { about: 'What Wikidata (CC0) says about where the works of collections.json were made, found and kept, and where their artists worked, asked through QLever by scripts/data/artguide/fetch-journeys.mjs. places: qid → [name, nombre (0: the same)]; made/found: work → [[place, lon, lat]]; foundWhen: work → year; cols/locs: work → [[place, lon, lat, from year, to year]]; worked: artist → [[place, lon, lat, from, to]]; opened: museum → year; inc: work → the year it was made (BC negative).', places: {}, made: {}, found: {}, foundWhen: {}, cols: {}, locs: {}, worked: {}, opened: {}, inc: {} };
const used = new Set();
const push = (obj, k, row) => { const list = (obj[k] ??= []); if (!list.some((r) => JSON.stringify(r) === JSON.stringify(row))) list.push(row); };
for (const [key, rows, by, dated] of [['made', made, 'w', false], ['found', found, 'w', false], ['cols', cols, 'w', true], ['locs', locs, 'w', true], ['worked', worked, 'a', true]]) {
  for (const b of rows) {
    const k = qidOf(val(b, by)), x = qidOf(val(b, 'x'));
    if (!k || !x) continue;
    const p = at(b);
    const row = [x, p?.[0] ?? null, p?.[1] ?? null];
    if (dated) row.push(yearOf(val(b, 's')), yearOf(val(b, 'e')));
    push(out[key], k, row);
    used.add(x);
  }
}
for (const b of foundWhen) { const k = qidOf(val(b, 'w')), y = yearOf(val(b, 't')); if (k && y != null) out.foundWhen[k] = Math.min(out.foundWhen[k] ?? Infinity, y); }
for (const b of inc) { const k = qidOf(val(b, 'w')), y = yearOf(val(b, 't')); if (k && y != null) out.inc[k] = Math.min(out.inc[k] ?? Infinity, y); }
for (const b of opened) { const k = qidOf(val(b, 'm')), y = yearOf(val(b, 't')); if (k && y != null) out.opened[k] = Math.min(out.opened[k] ?? Infinity, y); }
for (const x of [...used].sort()) if (names[x]) out.places[x] = names[x];
void day;
fs.writeFileSync(OUT, `${JSON.stringify(out)}\n`);
const n = (o) => Object.keys(o).length;
console.log(`made ${n(out.made)} (dated ${n(out.inc)}), found ${n(out.found)} (when: ${n(out.foundWhen)}), collections ${n(out.cols)}, places ${n(out.locs)}, artists' places ${n(out.worked)}, museums opened ${n(out.opened)}, names ${n(out.places)}`);
