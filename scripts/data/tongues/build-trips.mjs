#!/usr/bin/env node
// Words that travelled (TRIPS.md): checks trips/, gifts/ and texts/ and writes public/data/tongues/{trips,gifts,texts,trip-names}.json.
//   node scripts/data/tongues/build-trips.mjs [--check]     build, or check that what is published is up to date
//   node scripts/data/tongues/build-trips.mjs --file trips/x.json,gifts/y.json   check only these
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.resolve(HERE, '../../../public/data/tongues');
const args = process.argv.slice(2), CHECK = args.includes('--check'), ONLY = args.includes('--file') ? args[args.indexOf('--file') + 1].split(',') : null;
const read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, f), 'utf8')), errors = [], warnings = [], err = (m) => errors.push(m);
const langs = read('langs.json'), beyond = read('beyond.json');
const KNOWN = new Set([...langs.langs, ...langs.dialects].map((x) => x.id).concat(Object.keys(beyond))), BRANCH = new Set(langs.branches.map((b) => b.id));
const T2 = (w, t, en, es) => { for (const [g, max] of [['en', en], ['es', es]]) { const s = t?.[g]; if (!s) err(`${w}: no ${g}`); else { if (s.length > max) err(`${w}: ${g} has ${s.length} characters, the most is ${max}`); if (/[—–‘’“”]/.test(s)) warnings.push(`${w}: ${g} has a long dash or a curly quote`); if (/ {2}|^ | $/.test(s)) err(`${w}: ${g} spaces`); } } };
const T5 = (w, t) => { for (const g of ['en', 'es', 'pt', 'fr', 'de']) if (!t?.[g]) err(`${w}: no ${g}`); };
const keys = (w, o, ok) => { for (const k of Object.keys(o)) if (!ok.includes(k)) err(`${w}: ${k}?`); };
const place = (w, at) => { if (!(at?.length === 2 && Math.abs(at[0]) <= 180 && Math.abs(at[1]) <= 85)) err(`${w}: at`); };
const lang = (w, c, branch) => { if (!KNOWN.has(c) && !(branch && BRANCH.has(c))) err(`${w}: no language ${c}`); };
const src = (w, s) => { if (!(Array.isArray(s) && s.length >= 1 && s.length <= 5)) err(`${w}: src`); };
const files = (dir) => (fs.existsSync(path.join(HERE, dir)) ? fs.readdirSync(path.join(HERE, dir)).filter((f) => f.endsWith('.json')).sort().map((f) => `${dir}/${f}`) : []).filter((f) => !ONLY || ONLY.includes(f));
for (const [k, b] of Object.entries(beyond)) { T5(`beyond ${k}`, b.name); if (!/^#[0-9a-f]{6}$/.test(b.color)) err(`beyond ${k}: color`); if (langs.langs.some((l) => l.id === k)) err(`beyond ${k}: it is in langs.json`); }

const trips = [], ids = new Set();
for (const f of files('trips')) for (const t of read(f).trips) {
  const w = `${f} ${t.id}`;
  if (!/^[a-z0-9-]+$/.test(t.id ?? '') || ids.has(t.id)) err(`${w}: id`); ids.add(t.id);
  keys(w, t, ['id', 'icon', 'kind', 'name', 'story', 'stops', 'src']);
  if (!t.icon) err(`${w}: icon`); if (!['heir', 'loan'].includes(t.kind)) err(`${w}: kind`);
  T5(`${w} name`, t.name); T2(`${w} story`, t.story, 460, 550); src(w, t.src);
  if (!(t.stops?.length >= 3 && t.stops.length <= 12)) err(`${w}: ${t.stops?.length} stops`);
  let p = -Infinity;
  (t.stops ?? []).forEach((s, i) => {
    const v = `${w} stop ${i}`;
    keys(v, s, ['y', 'lang', 'w', 'native', 'at', 'place', 'means', 'x', 'of', 'sure']);
    if (!Number.isInteger(s.y) || s.y < p) err(`${v}: out of order`); p = s.y;
    lang(v, s.lang); place(v, s.at); if (!s.w || s.w.length > 34) err(`${v}: w`);
    T2(`${v} place`, s.place, 40, 50); if (s.means) T2(`${v} means`, s.means, 60, 75); else if (!i) err(`${v}: the first stop says what it meant`); if (s.x) T2(`${v} x`, s.x, 170, 205);
    if (s.of != null && !(Number.isInteger(s.of) && s.of >= 0 && s.of < i)) err(`${v}: of`); if (s.sure != null && s.sure !== false) err(`${v}: sure is false or left out`);
  });
  trips.push(t);
}
const gifts = [], pairs = new Set();
for (const f of files('gifts')) for (const g of read(f).gifts) {
  const w = `${f} ${g.from} → ${g.to}`;
  keys(w, g, ['to', 'from', 'y', 'how', 'many', 'words', 'src']);
  if (pairs.has(`${g.from}/${g.to}`)) err(`${w}: twice`); pairs.add(`${g.from}/${g.to}`);
  lang(w, g.to); lang(w, g.from, true); if (!(g.y?.length === 2 && g.y[0] < g.y[1])) err(`${w}: y`);
  T2(`${w} how`, g.how, 330, 400); if (g.many) T2(`${w} many`, g.many, 80, 95); src(w, g.src);
  if (!(g.words?.length >= 5 && g.words.length <= 14)) err(`${w}: ${g.words?.length} words`);
  for (const x of g.words ?? []) { const v = `${w} ${x.w}`; keys(v, x, ['w', 'of', 'native', 'm', 'x']); if (!x.w || !x.of) err(`${v}: w, of`); T2(`${v} m`, x.m, 40, 50); if (x.x) T2(`${v} x`, x.x, 110, 135); }
  gifts.push(g);
}
const texts = [];
for (const f of files('texts')) {
  const t = read(f), w = f;
  keys(w, t, ['id', 'icon', 'name', 'about', 'means', 'versions']);
  if (!t.icon) err(`${w}: icon`); T2(`${w} name`, t.name, 50, 60); T2(`${w} about`, t.about, 330, 400); T2(`${w} means`, t.means, 260, 310);
  if (!(t.versions?.length >= 8)) err(`${w}: ${t.versions?.length} versions`);
  (t.versions ?? []).forEach((s, i) => {
    const v = `${w} ${s.lang} ${s.y}`;
    keys(v, s, ['y', 'lang', 'name', 'at', 'place', 'text', 'lat', 'from', 'x', 'src']);
    if (!Number.isInteger(s.y) || (i && s.y < t.versions[i - 1].y)) err(`${v}: out of order`);
    lang(v, s.lang); if (s.name) T5(`${v} name`, s.name); place(v, s.at); T2(`${v} place`, s.place, 40, 50); T2(`${v} from`, s.from, 110, 135); if (s.x) T2(`${v} x`, s.x, 170, 205);
    if (!s.text || s.text.length > 420) err(`${v}: text`); if (!s.src) err(`${v}: src`);
  });
  texts.push(t);
}
for (const w of warnings) console.log(`! ${w}`);
if (errors.length) { for (const e of errors) console.log(`✗ ${e}`); console.log(`${errors.length} errors`); process.exit(1); }
const out = { 'trips.json': JSON.stringify({ beyond, trips }), 'gifts.json': JSON.stringify(gifts),
  // For the search: each word in the five languages, and its forms on the way.
  'trip-names.json': JSON.stringify([...trips.map((t) => ({ id: `word:${t.id}`, i: t.icon, n: t.name, w: [...new Set(t.stops.map((s) => s.w.replace(/^\*/, '')))] })), ...texts.map((t) => ({ id: `text:${t.id}`, i: t.icon, n: t.name }))]),
  'texts.json': JSON.stringify(texts) };
const say = `ok: ${trips.length} journeys with ${trips.reduce((n, t) => n + t.stops.length, 0)} stops, ${gifts.length} pairs with ${gifts.reduce((n, g) => n + g.words.length, 0)} words, ${texts.length} texts in ${texts.reduce((n, t) => n + t.versions.length, 0)} versions`;
if (ONLY) { console.log(say); process.exit(0); }
if (CHECK) { for (const [f, t] of Object.entries(out)) if (!fs.existsSync(path.join(OUT, f)) || fs.readFileSync(path.join(OUT, f), 'utf8') !== t) { console.log(`✗ ${f} is not up to date: run node scripts/data/tongues/build-trips.mjs`); process.exit(1); } console.log(say); process.exit(0); }
for (const [f, t] of Object.entries(out)) fs.writeFileSync(path.join(OUT, f), t);
console.log(say);
