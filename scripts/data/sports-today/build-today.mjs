#!/usr/bin/env node
// Sports today (v0.73.0): checks scripts/data/sports-today/<sport>.json (see README.md there) and writes each, compact,
// to public/data/sports-today/<sport>.json, with an index of the sports, for the "Sports today" map filter.
// Usage: node scripts/data/sports-today/build-today.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SRC = path.join(ROOT, 'scripts/data/sports-today');
const OUT = path.join(ROOT, 'public/data/sports-today');
const check = process.argv.includes('--check');
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-meta.json'), 'utf8'));
const cats = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/sports/_collection.json'), 'utf8')).categories.map((c) => [c.id, c]));
const NOW = new Date().getUTCFullYear();

const errors = [];
const bad = (where, msg) => errors.push(`${where}: ${msg}`);
const isText = (v) => v && typeof v === 'object' && typeof v.en === 'string' && v.en.trim() && typeof v.es === 'string' && v.es.trim();
const text = (v, where, need = true) => {
  if (v == null) { if (need) bad(where, 'missing { en, es }'); return; }
  if (!isText(v)) { bad(where, 'must be { "en": "...", "es": "..." }'); return; }
  if (v.en === v.es && v.en.split(' ').length > 4) bad(where, 'the Spanish is the English');
};
const year = (v, where, lo = 1000) => { if (v != null && !(Number.isInteger(v) && v >= lo && v <= NOW + 10)) bad(where, `"${v}" is not a year`); };
const wiki = (v, where) => { if (v != null && !(typeof v === 'object' && typeof v.en === 'string' && v.en && typeof v.es === 'string')) bad(where, 'wiki is { "en": "Title", "es": "Título" or "" }'); };
const OLYMPIC = ['in', 'was', 'coming', 'demo', 'no'];
const PRO = ['pro', 'semi', 'amateur'];

function league(l, where) {
  if (l == null) return;
  if (typeof l !== 'object' || typeof l.name !== 'string' || !l.name.trim()) { bad(where, 'league is { "name", "since"?, "pro"? }'); return; }
  year(l.since, `${where}.since`, 1600);
  if (l.pro != null && !PRO.includes(l.pro)) bad(where, `pro is one of ${PRO.join(', ')}`);
  for (const k of Object.keys(l)) if (!['name', 'es', 'since', 'pro', 'wiki'].includes(k)) bad(where, `unknown field "${k}"`);
}
function entry(c, where) {
  if (!Number.isInteger(c.level) || c.level < 1 || c.level > 4) bad(where, 'level is 1, 2, 3 or 4');
  league(c.league, `${where}.league`);
  year(c.joined, `${where}.joined`, 1850);
  if (c.associate != null && typeof c.associate !== 'boolean') bad(where, 'associate is true or false');
  if (c.member != null && c.member !== true) bad(where, 'member is true (a full member whose year of joining is not known)');
  if (c.member && c.joined) bad(where, 'member: true is only for a member whose year of joining is not known; joined says it');
  text(c.best, `${where}.best`, false);
  text(c.note, `${where}.note`, false);
}

const index = [];
const outs = new Map();
const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.json') && !f.startsWith('_')).sort();
for (const f of files) {
  const where = `scripts/data/sports-today/${f}`;
  let d;
  try { d = JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8')); } catch (e) { bad(where, e.message); continue; }
  const id = path.basename(f, '.json');
  if (d.sport !== id) bad(where, `"sport" must be "${id}"`);
  if (!cats.has(id) || id === 'ancient') bad(where, `"${id}" is not a sport of scripts/data/sports/_collection.json`);
  if (!/^\d{4}-\d{2}$/.test(d.asOf ?? '')) bad(where, 'asOf is "YYYY-MM"');
  const a = d.about ?? {};
  text(a.text, `${where} about.text`);
  if (a.leagueKind != null && !['league', 'competition'].includes(a.leagueKind)) bad(where, 'about.leagueKind is "league" or "competition"');
  if (a.body) { text(a.body.name, `${where} about.body.name`); year(a.body.founded, `${where} about.body.founded`, 1700); if (a.body.members != null && !Number.isInteger(a.body.members)) bad(where, 'about.body.members is a number'); wiki(a.body.wiki, `${where} about.body.wiki`); }
  if (!a.olympic || !OLYMPIC.includes(a.olympic.status)) bad(where, `about.olympic.status is one of ${OLYMPIC.join(', ')}`);
  else { year(a.olympic.since, `${where} about.olympic.since`, 1896); text(a.olympic.note, `${where} about.olympic.note`, false); if (a.olympic.years != null && typeof a.olympic.years !== 'string') bad(where, 'about.olympic.years is a string ("1900–1924")'); }
  if (!a.pro || !('since' in a.pro)) bad(where, 'about.pro is { "since": year or null, "note"? }');
  else { if (a.pro.since !== null) year(a.pro.since, `${where} about.pro.since`, 1600); text(a.pro.note, `${where} about.pro.note`, false); }
  text(a.players, `${where} about.players`, false);
  if (!Array.isArray(a.competitions) || !a.competitions.length) bad(where, 'about.competitions is a list');
  for (const [i, c] of (a.competitions ?? []).entries()) { text(c.name, `${where} about.competitions[${i}].name`); year(c.first, `${where} about.competitions[${i}].first`, 1600); text(c.holder, `${where} about.competitions[${i}].holder`, false); wiki(c.wiki, `${where} about.competitions[${i}].wiki`); if (c.every != null && !(Number.isInteger(c.every) && c.every >= 1 && c.every <= 8)) bad(where, `about.competitions[${i}].every is a number of years`); }
  const countries = d.countries ?? {};
  if (!Object.keys(countries).length) bad(where, 'no countries');
  for (const [k, c] of Object.entries(countries)) {
    const w = `${where} countries.${k}`;
    if (!meta[k]) bad(w, 'not a country code of the app (see --list countries)');
    entry(c, w);
    if (c.parts != null) {
      if (k !== 'GBR' || !Array.isArray(c.parts)) bad(w, '"parts" is for Britain only, a list');
      for (const [i, p] of (c.parts ?? []).entries()) { text(p.name, `${w}.parts[${i}].name`); entry(p, `${w}.parts[${i}]`); }
    }
    for (const x of Object.keys(c)) if (!['level', 'league', 'joined', 'member', 'associate', 'best', 'note', 'parts'].includes(x)) bad(w, `unknown field "${x}"`);
  }
  if (!Array.isArray(d.sources) || d.sources.length < 3) bad(where, 'sources: at least three { title, url }');
  for (const s of d.sources ?? []) if (!s?.title || !/^https?:\/\//.test(s?.url ?? '')) bad(where, `source ${JSON.stringify(s)} needs a title and a url`);
  // The app does not show the sources (they are for checking): left out of what it loads.
  const { sources, ...shown } = d;
  outs.set(id, JSON.stringify(shown));
  const n = Object.keys(countries).length;
  index.push({ id, asOf: d.asOf, countries: n });
  console.log(`${id}: ${n} countries (${[4, 3, 2, 1].map((l) => Object.values(countries).filter((c) => c.level === l).length).join('/')} at levels 4/3/2/1)`);
}
if (errors.length) { for (const e of errors.slice(0, 60)) console.error(`FAIL ${e}`); if (errors.length > 60) console.error(`…and ${errors.length - 60} more`); process.exit(1); }
outs.set('index', JSON.stringify({ about: 'Sports today, made by scripts/data/sports-today/build-today.mjs from scripts/data/sports-today/.', sports: index }));

if (check) {
  const stale = [...outs].filter(([id, json]) => { const f = path.join(OUT, `${id}.json`); return !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== json; }).map(([id]) => id);
  const extra = fs.existsSync(OUT) ? fs.readdirSync(OUT).filter((f) => !outs.has(path.basename(f, '.json'))) : [];
  if (stale.length || extra.length) { console.error(`public/data/sports-today is out of date (${[...stale, ...extra].join(', ')}): run node scripts/data/sports-today/build-today.mjs`); process.exit(1); }
  console.log('public/data/sports-today is up to date');
} else {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (!outs.has(path.basename(f, '.json'))) fs.unlinkSync(path.join(OUT, f));
  for (const [id, json] of outs) fs.writeFileSync(path.join(OUT, `${id}.json`), json);
  console.log(`wrote public/data/sports-today/ (${outs.size - 1} sports)`);
}
