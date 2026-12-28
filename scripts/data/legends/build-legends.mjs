// Myths and legends of the world (v0.103.0): checks scripts/data/legends/*.json (README.md has the format) and joins them
// into public/data/legends/legends.json, read by src/layers/packs/legends.ts.
//   node scripts/data/legends/build-legends.mjs [--check] [--lint] [--only africa.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import { geoContains, geoDistance } from 'd3-geo';

const SRC = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SRC, '../../..');
const OUT = path.join(ROOT, 'public/data/legends/legends.json');
/** The stories' signs and names by country, for the countries' cards: small, read when the app starts. */
const HOMES = path.join(ROOT, 'public/data/legends/countries.json');
/** The claims of the quiz Real, legend or a bit of both? */
const QUIZ = path.join(ROOT, 'public/data/legends/claims.json');
const check = process.argv.includes('--check'), lint = process.argv.includes('--lint');
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const KIND = ['creation', 'nature', 'flood', 'hero', 'monster', 'trickster', 'place', 'founding', 'ghost', 'love'];
const MOTIFS = ['flood', 'body', 'clay', 'fire', 'serpent', 'trickster', 'twins', 'underworld', 'ancestor', 'shape', 'water', 'drowned', 'sleeper', 'giants', 'wildman', 'stars', 'thunder', 'end', 'lovers', 'weeping', 'gold', 'sun', 'death', 'slayer', 'stone', 'sacrifice'];
/** What sort of being a folk creature is (v0.106.0). */
const CREATURE = ['little', 'wild', 'water', 'shape', 'night', 'dead', 'giant', 'beast', 'child', 'modern'];
const BEHIND = ['event', 'person', 'place', 'seen', 'idea', 'invented', 'unknown'];
const SURE = ['certain', 'likely', 'debated'];
const LANGS = ['en', 'es', 'pt', 'fr', 'de'];
const LIMIT = { story: 580, means: 360, behind: 520, today: 340, firstIn: 170, people: 80, place: 90, set: 90, looks: 210, ward: 250 };
const FIELDS = new Set(['id', 'name', 'aka', 'icon', 'kind', 'motifs', 'at', 'place', 'country', 'countries', 'people', 'set', 'first', 'firstIn', 'told', 'story', 'means', 'behind', 'today', 'sacred', 'wiki', 'src', 'creature', 'looks', 'ward']);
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
const year = (y) => Number.isInteger(y) && y !== 0 && y >= -40000 && y <= 2026;

const legends = [], ids = new Map(), spots = new Map();
for (const file of fs.readdirSync(SRC).filter((f) => f.endsWith('.json') && (!only || f === only)).sort()) {
  let src;
  try { src = JSON.parse(fs.readFileSync(path.join(SRC, file), 'utf8')); } catch (e) { err(file, `not valid JSON: ${e.message}`); continue; }
  if (!T(src.region)) err(file, 'needs a region { en, es }');
  for (const l of src.legends ?? []) {
    const w = `${file} ${l.id ?? l.name?.en ?? '?'}`;
    for (const k of Object.keys(l)) if (!FIELDS.has(k)) err(w, `unknown field "${k}"`);
    if (!ID.test(l.id ?? '')) err(w, 'id: lowercase words joined by hyphens');
    if (ids.has(l.id)) err(w, `id also used in ${ids.get(l.id)}`);
    ids.set(l.id, file);
    for (const k of ['name', 'place', 'people', 'set', 'firstIn', 'story', 'means', 'behind', 'today']) if (!T(l[k])) err(w, `${k}: needs { en, es }`);
    for (const g of LANGS) if (!l.name?.[g]?.trim()) err(w, `name: needs "${g}"`);
    for (const [k, n] of Object.entries(LIMIT)) for (const g of ['en', 'es']) if ((l[k]?.[g] ?? '').length > n) err(w, `${k}.${g}: ${l[k][g].length} characters, the most is ${n}`);
    if (!l.icon || [...new Intl.Segmenter().segment(l.icon)].length !== 1) err(w, 'icon: one emoji');
    if (!KIND.includes(l.kind)) err(w, `kind: one of ${KIND.join(', ')}`);
    if (!Array.isArray(l.motifs) || l.motifs.length > 3 || l.motifs.some((m) => !MOTIFS.includes(m)) || new Set(l.motifs).size !== l.motifs.length) err(w, `motifs: 0 to 3 of ${MOTIFS.join(', ')}`);
    if (l.creature != null) {
      if (!CREATURE.includes(l.creature)) err(w, `creature: one of ${CREATURE.join(', ')}`);
      for (const k of ['looks', 'ward']) if (!T(l[k])) err(w, `${k}: a creature needs { en, es }`);
      if (l.sacred) err(w, 'creature: a being of a living faith is not a folk creature');
    } else if (l.looks || l.ward) err(w, 'looks and ward: only for a creature');
    const b = l.behind ?? {};
    if (!BEHIND.includes(b.kind)) err(w, `behind.kind: one of ${BEHIND.join(', ')}`);
    if (['idea', 'unknown'].includes(b.kind) ? b.sure != null : !SURE.includes(b.sure)) err(w, `behind.sure: one of ${SURE.join(', ')}, and none for "idea" and "unknown"`);
    if (!year(l.first)) err(w, 'first: a year, BC negative');
    if (l.told != null) {
      if (!year(l.told.year) || l.told.year >= l.first) err(w, 'told.year: a year before "first"');
      if (!T(l.told.how)) err(w, 'told.how: needs { en, es }');
      else for (const g of ['en', 'es']) if (l.told.how[g].length > 260) err(w, `told.how.${g}: ${l.told.how[g].length} characters, the most is 260`);
    } else if (l.first > 1500 && b.kind !== 'invented') warn(w, 'no "told": is nothing known of it before the first record?');
    if (l.sacred != null) {
      if (!T(l.sacred.to) || !T(l.sacred.faith)) err(w, 'sacred: needs to { en, es } and faith { en, es }');
      else for (const g of ['en', 'es']) if (l.sacred.faith[g].length > 340) err(w, `sacred.faith.${g}: ${l.sacred.faith[g].length} characters, the most is 340`);
      for (const k of ['story', 'means', 'today']) if (/\bmyths?\b|\bmythical\b/i.test(l[k]?.en ?? '') || /\bmitos?\b|\bmític/i.test(l[k]?.es ?? '')) err(w, `${k}: a sacred story is not called a myth`);
    }
    if (l.aka && !(Array.isArray(l.aka.en) && Array.isArray(l.aka.es))) err(w, 'aka: { en: [], es: [] }');
    if (typeof l.wiki?.en !== 'string' || typeof l.wiki?.es !== 'string') err(w, 'wiki: { en, es }, "" where there is none');
    else if (!l.wiki.en && !l.wiki.es) warn(w, 'no Wikipedia article: no picture');
    if (!Array.isArray(l.src) || !l.src.length || l.src.length > 4 || l.src.some((s) => typeof s !== 'string' || s.length < 8)) err(w, 'src: 1 to 4 works it rests on');
    if (!Array.isArray(l.countries) || l.countries[0] !== l.country) err(w, 'countries: a list whose first is `country`');
    for (const c of l.countries ?? []) if (!countries.has(c)) err(w, `no country ${c} on the map`);
    if (!Array.isArray(l.at) || l.at.length !== 2) err(w, 'at: [lon, lat]');
    else {
      if (countries.has(l.country)) { const km = kmFrom(countries.get(l.country), l.at); if (km > 60) err(w, `at: ${Math.round(km)} km from ${l.country}`); else if (km > 15) warn(w, `at: ${Math.round(km)} km off the coast or border of ${l.country}`); }
      const spot = l.at.map((v) => v.toFixed(1)).join(','); if (spots.has(spot)) warn(w, `at: the same place as ${spots.get(spot)}`); spots.set(spot, l.id);
    }
    for (const g of ['en', 'es']) for (const [k, v] of [['story', l.story], ['means', l.means], ['behind', l.behind], ['today', l.today], ['told.how', l.told?.how], ['sacred.faith', l.sacred?.faith], ['looks', l.looks], ['ward', l.ward]]) if (v?.[g] && !/[.!?»)'"]$/.test(v[g].trim())) err(w, `${k}.${g}: ends without a full stop`);
    for (const g of ['en', 'es']) for (const k of ['story', 'means', 'behind', 'today', 'looks', 'ward']) if (/[‘’“”]/.test(l[k]?.[g] ?? '')) err(w, `${k}.${g}: straight quotes and apostrophes, not curly ones`);
    if (errors) continue;
    const two = (v) => [v.en.trim(), v.es.trim()];
    legends.push({ id: l.id, n: LANGS.map((g) => l.name[g].trim()), i: l.icon, k: l.kind, m: l.motifs, at: l.at.map((v) => Math.round(v * 1e4) / 1e4), c: l.countries,
      p: two(l.place), pe: two(l.people), se: two(l.set), y: l.first, fi: two(l.firstIn), ...(l.told ? { t: l.told.year, th: two(l.told.how) } : {}),
      st: two(l.story), me: two(l.means), b: b.kind, ...(b.sure ? { s: b.sure } : {}), bt: two(b), td: two(l.today), ...(l.creature ? { cr: l.creature, lo: two(l.looks), wa: two(l.ward) } : {}), ...(l.sacred ? { sa: [two(l.sacred.to), two(l.sacred.faith)] } : {}),
      w: [l.wiki.en, l.wiki.es], ...(l.aka && (l.aka.en.length || l.aka.es.length) ? { a: [l.aka.en, l.aka.es] } : {}), src: l.src });
  }
}
if (errors) { console.error(`${errors} errors`); process.exit(1); }
legends.sort((a, b) => a.y - b.y || (a.id < b.id ? -1 : 1));
const text = JSON.stringify({ legends });
// By country, the stories of few countries first (a country's own before those of half a continent).
const byCountry = {};
legends.forEach((l, i) => { for (const c of l.c) (byCountry[c] ??= []).push(i); });
for (const list of Object.values(byCountry)) list.sort((a, b) => !!legends[a].cr - !!legends[b].cr || legends[a].c.length - legends[b].c.length || legends[a].y - legends[b].y);
// The folk creatures among them, for a line of their own.
const beings = Object.fromEntries(Object.entries(byCountry).map(([c, list]) => [c, list.filter((i) => legends[i].cr)]).filter(([, list]) => list.length));
const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
const homes = JSON.stringify({ n: legends.map((l) => [l.i, ...l.n]), c: sorted(byCountry), f: sorted(beings) });
// The quiz Real, legend or a bit of both? (Learn, v0.105.0): its claims, each with the name of the story's step or the legend that tells it.
const claims = [];
if (!only) {
  const ids = new Map(legends.map((l) => [l.id, l])), seen = new Set();
  const bad = (id, m) => { console.error(`ERROR quiz/claims.json ${id}: ${m}`); errors++; };
  for (const c of read('scripts/data/legends/quiz/claims.json').claims) {
    if (seen.has(c.id)) bad(c.id, 'given twice'); seen.add(c.id);
    if (!['real', 'legend', 'both'].includes(c.a)) bad(c.id, `a: ${c.a}`);
    for (const [k, max] of [['q', 100], ['no', 190]]) for (const g of ['en', 'es']) {
      const s = c[k]?.[g];
      if (typeof s !== 'string' || !s.trim() || s !== s.trim()) bad(c.id, `${k}.${g} is missing or has spaces around it`);
      else if (s.length > max) bad(c.id, `${k}.${g}: ${s.length} characters, the most is ${max}`);
      else if (/[‘’“”]/.test(s)) bad(c.id, `${k}.${g}: straight quotes and apostrophes`);
    }
    if (!Array.isArray(c.at) || Math.abs(c.at[0]) > 180 || Math.abs(c.at[1]) > 85) bad(c.id, 'at: [lon, lat]');
    let t;
    if (c.st) {
      const f = path.join(ROOT, 'scripts/data/myths', `${c.st[0]}.json`), s = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
      if (!s?.steps[c.st[1]]) bad(c.id, `no story ${c.st.join(' ')}`); else t = [s.steps[c.st[1]].title.en, s.steps[c.st[1]].title.es];
    } else if (c.lg) {
      const l = ids.get(c.lg);
      if (!l) bad(c.id, `no legend ${c.lg}`); else if (l.sa) bad(c.id, `${c.lg} is a sacred story: never asked`); else t = l.n;
    }
    claims.push({ ...c, ...(t ? { t } : {}) });
  }
  if (errors) { console.error(`${errors} errors`); process.exit(1); }
}
const quiz = JSON.stringify({ claims });
const count = (k, of) => of.map((v) => `${v} ${legends.filter((h) => (Array.isArray(h[k]) ? h[k].includes(v) : h[k] === v)).length}`).join(', ');
if (check || only) {
  if (!only) for (const [f, t] of [[OUT, text], [HOMES, homes], [QUIZ, quiz]]) if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== t) { console.error(`${path.relative(ROOT, f)} is not up to date: run node scripts/data/legends/build-legends.mjs`); process.exit(1); }
} else { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, text); fs.writeFileSync(HOMES, homes); fs.writeFileSync(QUIZ, quiz); }
console.log(`ok: ${legends.length} legends at home in ${new Set(legends.flatMap((h) => h.c)).size} countries, ${legends.filter((h) => h.sa).length} sacred to somebody today; ${warnings} warnings${lint ? '' : ' (--lint lists them)'}`);
console.log(`   themes: ${count('k', KIND)}\n   shared ideas: ${count('m', MOTIFS)}\n   behind them: ${count('b', BEHIND)}; ${count('s', SURE)}\n   creatures: ${legends.filter((l) => l.cr).length} (${count('cr', CREATURE)})`);
