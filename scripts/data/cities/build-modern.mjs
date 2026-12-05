// Today's cities at past dates (v0.69.0): when each of today's big cities began, its names of the time and how many
// people it had, for the Time machine. The cities are those of modern-pick.mjs; their founding, old names and early
// numbers are written by hand in scripts/data/cities/modern/*.json (the format in the README there), and the census
// numbers come from Wikidata (wikidata-modern.json, fetch-modern.mjs). Built into public/data/cities/modern.json.
//
//   node scripts/data/cities/build-modern.mjs --check-file <file>   check one hand-written file
//   node scripts/data/cities/build-modern.mjs                       build
//   node scripts/data/cities/build-modern.mjs --check               in check:data: fails if out of date
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickModern } from './modern-pick.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const HERE = path.join(ROOT, 'scripts/data/cities');
const SRC = path.join(HERE, 'modern');
const OUT = path.join(ROOT, 'public/data/cities/modern.json');
const args = process.argv.slice(2);
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const NOW = new Date().getUTCFullYear();
const KEYS = new Set(['name', 'country', 'admin1', 'from', 'c', 'names', 'pop', 'began', 'census', 'skip']);
const pair = (c) => `${c.name}|${c.country}`;

const picked = pickModern(ROOT);
/** Names that two cities of a country share (Columbia, South Carolina and Missouri): their entries give `admin1`. */
const twins = new Set(picked.map(pair).filter((k, i, a) => a.indexOf(k) !== i));
/** A twin entry without `admin1` is the bigger twin's, with a warning. */
const key = (c) => (twins.has(pair(c)) ? `${pair(c)}|${c.admin1 ?? picked.find((p) => pair(p) === pair(c)).admin1}` : pair(c));
const byKey = new Map(picked.map((c) => [key(c), c]));
/** Wikidata's answers by the city's name, country and place (twins have one each). */
const wdAt = (c) => `${pair(c)}|${c.at[0]},${c.at[1]}`;
const wd = new Map(read(path.join(HERE, 'wikidata-modern.json')).cities.map((c) => [wdAt(c), c]));

/** The problems of one file: errors stop the build, warnings are for the writer to look at. */
function checkFile(file, seen = new Map()) {
  const errors = [], warnings = [], base = path.basename(file, '.json');
  let j;
  try { j = read(file); } catch (e) { return { errors: [`${base}: not JSON (${e.message})`], warnings, list: [] }; }
  const list = Array.isArray(j?.cities) ? j.cities : null;
  if (!list) return { errors: [`${base}: no "cities" list`], warnings, list: [] };
  const src = j.sources;
  if (!Array.isArray(src) || src.length < 1 || src.length > 8 || src.some((s) => typeof s !== 'string' || !s.trim())) errors.push(`${base}: "sources" needs 1 to 8 books or papers`);
  else if (src.some((s) => /wikipedia/i.test(s))) errors.push(`${base}: sources may not be Wikipedia`);
  const year = (y) => Number.isInteger(y) && y !== 0 && y >= -10000 && y <= NOW;
  const text = (o, where, max, need) => {
    if (o == null) { if (need) errors.push(`${where}: needed (a capital or a city of a million)`); return; }
    if (typeof o !== 'object' || typeof o.en !== 'string' || typeof o.es !== 'string' || !o.en.trim() || !o.es.trim()) { errors.push(`${where}: needs "en" and "es"`); return; }
    if (o.en.length > max + 40) errors.push(`${where}.en: ${o.en.length} characters (up to ${max})`);
    else if (o.en.length > max) warnings.push(`${where}.en: ${o.en.length} characters (up to ${max})`);
    if (o.es.length > Math.round(max * 1.17) + 40) errors.push(`${where}.es: ${o.es.length} characters (up to ${Math.round(max * 1.17)})`);
    else if (o.es.length > Math.round(max * 1.17)) warnings.push(`${where}.es: ${o.es.length} characters (up to ${Math.round(max * 1.17)})`);
    for (const k of ['en', 'es']) if (o[k] !== o[k].trim() || /\s{2}/.test(o[k])) errors.push(`${where}.${k}: spaces at the ends or twice`);
    if (o.en === o.es && o.en.split(' ').length > 3) errors.push(`${where}: the Spanish is the same as the English`);
  };
  for (const [i, c] of list.entries()) {
    const at = `${base}[${i}] ${c?.name ?? '?'}`;
    if (!c || typeof c !== 'object') { errors.push(`${at}: not an object`); continue; }
    for (const k of Object.keys(c)) if (!KEYS.has(k)) errors.push(`${at}: unknown field "${k}"`);
    if (twins.has(pair(c)) && !c.admin1) warnings.push(`${at}: two cities of the list have this name in ${c.country}: give "admin1", one of ${picked.filter((x) => pair(x) === pair(c)).map((x) => `"${x.admin1}"`).join(', ')} (without it, the entry is the bigger one's)`);
    const p = byKey.get(key(c));
    if (!p) { errors.push(`${at}: "${c.name}" (${c.country}${c.admin1 ? `, ${c.admin1}` : ''}) is not in the list (name and country exactly as in .cache/cities-modern/todo/)`); continue; }
    if (seen.has(key(c))) errors.push(`${at}: already in ${seen.get(key(c))}`);
    seen.set(key(c), base);
    if (c.skip != null) {
      if (typeof c.skip !== 'string' || !c.skip.trim()) errors.push(`${at}: "skip" is a short reason`);
      continue;
    }
    if (!year(c.from)) { errors.push(`${at}: "from" must be a year (BC negative, no 0)`); continue; }
    if (c.c != null && c.c !== true) errors.push(`${at}: "c" is true or left out`);
    if (c.census != null && c.census !== false) errors.push(`${at}: "census" is false or left out`);
    if (c.names != null) {
      if (!Array.isArray(c.names) || !c.names.length) errors.push(`${at}: "names" is a list`);
      else {
        let last = -Infinity;
        for (const [k, n] of c.names.entries()) {
          const w = `${at}.names[${k}]`;
          if (!n || typeof n.en !== 'string' || !n.en.trim()) { errors.push(`${w}: needs "en"`); continue; }
          if (n.es != null && (typeof n.es !== 'string' || !n.es.trim())) errors.push(`${w}: "es" is a name or left out`);
          if (!year(n.to)) errors.push(`${w}: "to" must be a year`);
          if (n.from != null && (!year(n.from) || n.from >= n.to)) errors.push(`${w}: "from" must be a year before "to"`);
          for (const f of Object.keys(n)) if (!['from', 'to', 'en', 'es'].includes(f)) errors.push(`${w}: unknown field "${f}"`);
          if (n.to <= last) errors.push(`${w}: not in order`);
          if (n.to <= c.from) warnings.push(`${w}: ends (${n.to}) before the city began (${c.from})`);
          if (n.en === c.name) warnings.push(`${w}: the same as today's name`);
          last = n.to;
        }
      }
    }
    if (c.pop != null) {
      if (!Array.isArray(c.pop) || c.pop.length > 10) errors.push(`${at}: "pop" is a list of up to 10 points`);
      else {
        let last = -Infinity;
        for (const pt of c.pop) {
          if (!Array.isArray(pt) || pt.length !== 2 || !year(pt[0]) || !Number.isInteger(pt[1]) || pt[1] <= 0 || pt[1] > 2e7) { errors.push(`${at}: pop point ${JSON.stringify(pt)} is not [year, people]`); continue; }
          if (pt[0] <= last) errors.push(`${at}: pop not in order at ${pt[0]}`);
          if (pt[0] < c.from) errors.push(`${at}: pop at ${pt[0]}, before the city began (${c.from})`);
          if (pt[0] > 1950) errors.push(`${at}: pop at ${pt[0]}: only before 1950 (Wikidata has the later ones)`);
          last = pt[0];
        }
      }
    }
    text(c.began, `${at}.began`, 120, p.capital === 2 || p.pop >= 1e6);
    const w = wd.get(wdAt(p));
    const first = c.census === false ? null : w?.census?.find((x) => x[0] < 1950)?.[0];
    if (first != null && first < c.from) warnings.push(`${at}: Wikidata counts people in ${first}, before "from" (${c.from}): set "census": false if its numbers are of another place`);
  }
  return { errors, warnings, list };
}

/** A census year's number: the smallest when Wikidata has several (the city, not its region). */
const censusOf = (w, from) => (w?.census ?? []).map(([y, ns]) => [y, Math.min(...ns)]).filter(([y]) => y >= from);

/** Points to draw lines between: the hand-written ones win over a census within 3 years; after 1950 one per 5 years. */
function merge(hand, census) {
  const pts = [...hand.map((p) => [...p, 1])];
  for (const [y, n] of census) if (!hand.some((p) => Math.abs(p[0] - y) <= 3)) pts.push([y, n, 0]);
  pts.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const p of pts) {
    const last = out.at(-1);
    if (last && p[0] > 1950 && Math.floor(p[0] / 5) === Math.floor(last[0] / 5)) continue;
    out.push(p);
  }
  return out;
}

function build() {
  const files = fs.existsSync(SRC) ? fs.readdirSync(SRC).filter((f) => f.endsWith('.json')).sort() : [];
  const seen = new Map(), hand = new Map(), errors = [], sources = [];
  for (const f of files) {
    const r = checkFile(path.join(SRC, f), seen);
    errors.push(...r.errors);
    for (const c of r.list) if (c && byKey.has(key(c))) hand.set(key(c), c);
    sources.push(...(read(path.join(SRC, f)).sources ?? []));
  }
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  const rows = [];
  let fromWd = 0, none = 0, skipped = 0;
  for (const p of picked) {
    const h = hand.get(key(p)), w = wd.get(wdAt(p));
    if (h?.skip) { skipped++; continue; }
    const from = h?.from ?? w?.founded ?? null;
    if (from == null || from > NOW) { none++; continue; }
    if (!h) fromWd++;
    const pop = merge(h?.pop ?? [], h?.census === false ? [] : censusOf(w, from));
    const names = (h?.names ?? []).map((n) => [n.from ?? null, n.to, n.en, n.es && n.es !== n.en ? n.es : null]);
    const began = h?.began ? [h.began.en, h.began.es] : null;
    // [name, es, lon, lat, from, rough, minZoom, country, wikidata, names, pop, began, today's people]
    rows.push([p.name, p.es && p.es !== p.name ? p.es : null, p.at[0], p.at[1], from, h?.c ? 1 : 0, p.minZoom, p.country, w?.q ?? null,
      names.length ? names : null, pop.length ? pop : null, began, p.pop]);
  }
  rows.sort((a, b) => a[4] - b[4]);
  const out = {
    v: 1,
    about: 'Today’s big cities at past dates: when each began, its names of the time and its people over time (pop points [year, people, 1 = an estimate written for the app from the sources, 0 = a census from Wikidata]). Built by scripts/data/cities/build-modern.mjs.',
    sources: [...new Set(sources)],
    fields: ['name', 'es', 'lon', 'lat', 'from', 'rough', 'minZoom', 'country', 'q', 'names', 'pop', 'began', 'today'],
    rows,
  };
  return { json: JSON.stringify(out) + '\n', stats: { cities: rows.length, handWritten: hand.size, fromWikidataOnly: fromWd, noYear: none, skipped } };
}

if (args[0] === '--check-file') {
  const file = path.resolve(args[1] ?? '');
  const { errors, warnings, list } = checkFile(file);
  for (const w of warnings) console.log(`warning: ${w}`);
  for (const e of errors) console.log(`error: ${e}`);
  const done = new Set(list.map((c) => c && key(c)));
  const todo = path.join(ROOT, '.cache/cities-modern/todo', path.basename(file).replace(/\.json$/, '.tsv'));
  if (fs.existsSync(todo)) {
    const want = fs.readFileSync(todo, 'utf8').trim().split('\n').slice(1).map((l) => l.split('\t')).map(([n, c, lon, lat]) => key(picked.find((p) => p.name === n && p.country === c && Math.abs(p.at[0] - Number(lon)) < 0.01 && Math.abs(p.at[1] - Number(lat)) < 0.01) ?? { name: n, country: c }));
    const missing = [...new Set(want)].filter((k) => !done.has(k));
    console.log(`${list.length} cities written; ${missing.length} of the ${want.length} in the list still to do${missing.length ? `: ${missing.slice(0, 30).map((k) => k.replace('|', ' (') + ')').join(', ')}${missing.length > 30 ? '…' : ''}` : ''}`);
  }
  console.log(errors.length ? `${errors.length} errors` : 'no errors');
  process.exit(errors.length ? 1 : 0);
}
const { json, stats } = build();
if (args[0] === '--check') {
  const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (now !== json) { console.error('public/data/cities/modern.json is out of date: run node scripts/data/cities/build-modern.mjs'); process.exit(1); }
  console.log(`modern cities ok: ${stats.cities} cities`);
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, json);
  console.log(`wrote ${path.relative(ROOT, OUT)}: ${JSON.stringify(stats)}, ${(json.length / 1024).toFixed(0)} KB`);
}
