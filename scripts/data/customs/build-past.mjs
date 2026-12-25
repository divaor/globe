// Customs of the past (v0.97.0): checks scripts/data/customs/past/*.json (past/README.md has the format) and writes
// public/data/customs/past.json (every culture's name, years, place and levels) and public/data/customs/past/<id>.json
// (one culture's notes, roles, lives and sources).
//   node scripts/data/customs/build-past.mjs [--check] [--lint] [--only file.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, 'past'), ROOT = path.resolve(HERE, '../../..'), OUT = path.join(ROOT, 'public/data/customs');
const arg = (k) => process.argv.includes(k), only = arg('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null, lint = arg('--lint');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const T = (v) => v && typeof v === 'object' && typeof v.en === 'string' && typeof v.es === 'string' && v.en.trim() && v.es.trim();
const LEVEL = /^(u|a|f|x|xa|xu)~?$/, KINDS = ['ruler', 'noble', 'priest', 'warrior', 'official', 'merchant', 'artisan', 'peasant', 'herder', 'hunter', 'fisher', 'healer', 'servant', 'unfree', 'outcast', 'other'];
const MAX = { intro: 260, note: 180, life: 330, her: 240, estimate: 200, aspect: 330, surprise: 200 }, ASPECTS = ['marriage', 'childhood', 'strangers', 'gender', 'belief', 'order'];
let errors = 0, warnings = 0;
const err = (w, m) => { errors++; console.error(`✗ ${w}: ${m}`); };
const warn = (w, m) => { warnings++; if (lint) console.warn(`! ${w}: ${m}`); };
const now = read(path.join(HERE, 'subjects.json')).subjects, mine = read(path.join(SRC, 'subjects.json'));
const LEFT_OUT = ['cannabis', 'gun', 'paper', 'tip'], subjects = [...now.filter((s) => !LEFT_OUT.includes(s.id)), ...mine.subjects], byId = new Map(subjects.map((s) => [s.id, s]));
const profiles = new Map(fs.readdirSync(path.join(ROOT, 'scripts/data/lifepast/past')).filter((f) => f.endsWith('.json')).flatMap((f) => { const d = read(path.join(ROOT, 'scripts/data/lifepast/past', f)); return (Array.isArray(d) ? d : d.profiles ?? Object.values(d).find(Array.isArray) ?? []).map((p) => [p.id, p]); }));

function text(w, v, max, what, stop = true) {
  if (!T(v)) return err(w, `${what}: needs { en, es }`);
  for (const l of ['en', 'es']) {
    const s = v[l].trim(), m = l === 'es' ? Math.round(max * 1.15) : max;
    if (s.length > m) err(w, `${what}.${l}: ${s.length} characters, the most is ${m}`);
    if (stop && !/[.!?)»"]$/.test(s)) err(w, `${what}.${l}: ends without a full stop`);
    if (/[’‘“”]/.test(s)) err(w, `${what}.${l}: use straight quotes and apostrophes`);
  }
  if (/\b\d{1,3},\d{3}\b/.test(v.es)) err(w, `${what}.es: thousands take a space ("50 000")`);
  if (/\b(coche|piso|móvil|ordenador|vosotros|hormigón|bañera)\b/i.test(v.es)) warn(w, `${what}.es: a word of Spain?`);
  if (/\b(backward|exotic|primitive|uncivili[sz]ed|weird|savages?|barbaric|ahead of (its|their) time)\b/i.test(v.en)) err(w, `${what}.en: no such word about people`);
  if (stop && v.en.trim() === v.es.trim()) err(w, `${what}: the same text in both languages`);
}
const cultures = [];
/** The part of the world a culture is listed under. */
const AREAS = { 'near-east': 'near-east', mediterranean: 'mediterranean', europe: 'europe', africa: 'africa', 'south-se-asia': 'south-asia', 'east-asia': 'east-asia', 'americas-south': 'americas', 'americas-north-oceania': 'americas' };
const areaOf = (f, c) => { const a = AREAS[f.replace('.json', '')]; if (!a) err(f, 'not a known file: add it to AREAS'); return a === 'americas' && c.at?.[1] < 30 && (c.at[0] > 100 || c.at[0] < -130) ? 'oceania' : a; };
for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith('.json') && x !== 'subjects.json' && (!only || x === only)).sort()) {
  for (const c of read(path.join(SRC, f)).cultures ?? []) {
    const w = `${f} ${c.id}`;
    if (!/^[a-z0-9-]+$/.test(c.id ?? '') || cultures.some((x) => x.id === c.id)) err(w, 'id: lowercase, hyphens, and only once');
    text(w, c.name, 60, 'name', false); text(w, c.place, 80, 'place', false); text(w, c.intro, MAX.intro, 'intro'); text(w, c.estimate, MAX.estimate, 'estimate');
    if (!c.icon) err(w, 'needs an icon');
    if (!Number.isInteger(c.from) || !Number.isInteger(c.to) || c.from >= c.to) err(w, 'from and to: whole years, BC negative');
    if (!Array.isArray(c.at) || Math.abs(c.at[0]) > 180 || Math.abs(c.at[1]) > 90) err(w, 'at: [lon, lat]');
    for (const p of c.profiles ?? []) if (!profiles.has(p)) err(w, `profiles: "${p}" is not one of Life in the past`);
    if (!c.profiles?.length) err(w, 'profiles: at least one');
    for (const [id, v] of Object.entries(c.v ?? {})) {
      const s = byId.get(id);
      if (!s) { err(w, `v.${id}: not a subject of the past`); continue; }
      if (s.kind === 'choice') { if (!Array.isArray(v) || !v.length || v.length > 3 || v.some((x) => !s.choices[x])) err(w, `v.${id}: a list of 1 to 3 of ${Object.keys(s.choices).join(', ')}`); } else if (!LEVEL.test(v)) err(w, `v.${id}: "${v}" is not a level`);
    }
    const none = subjects.filter((s) => c.v?.[s.id] == null).map((s) => s.id), nn = Object.keys(c.notes ?? {});
    if (c.few != null && c.few !== true) err(w, 'few: true, or left out');
    if (none.length > (c.few ? 35 : 14)) err(w, `${none.length} of ${subjects.length} subjects without a level: too many (${none.join(' ')})`); else if (none.length) warn(w, `no level for ${none.join(' ')}`);
    for (const id of nn) { if (c.v?.[id] == null) err(w, `notes.${id}: no level for it`); text(w, c.notes[id], MAX.note, `notes.${id}`); }
    if (nn.length < (c.few ? 6 : 10) || nn.length > 18) err(w, `${nn.length} notes: ${c.few ? 6 : 10} to 16`);
    for (const id of mine.subjects.map((s) => s.id)) if (/^[uax]/.test(c.v?.[id] ?? '') && c.v[id] !== 'x' && id !== 'bride' && !c.notes?.[id]) warn(w, `v.${id} is "${c.v[id]}" and has no note`);
    const R = c.roles ?? [], sum = R.reduce((n, r) => n + (r.per1000 ?? 0), 0);
    if (R.length < 6 || R.length > 9) err(w, `${R.length} roles: 6 to 9`);
    if (sum !== 1000) err(w, `the roles add up to ${sum}, not 1000`);
    for (const r of R) {
      const wr = `${w} roles.${r.id}`;
      if (!KINDS.includes(r.kind)) err(wr, `kind: one of ${KINDS.join(', ')}`);
      if (!Number.isInteger(r.per1000) || r.per1000 < 1) err(wr, 'per1000: a whole number from 1');
      if (typeof r.free !== 'boolean') err(wr, 'free: true or false');
      if (!['birth', 'chosen', 'taken', 'either'].includes(r.born)) err(wr, 'born: birth, chosen, taken or either');
      if (r.only != null && !['woman', 'man'].includes(r.only)) err(wr, 'only: woman or man (a rank the other sex could not hold), or nothing');
      if (!r.icon) err(wr, 'needs an icon');
      text(wr, r.name, 60, 'name', false); text(wr, r.life, MAX.life, 'life'); text(wr, r.her, MAX.her, 'her');
    }
    if (new Set(R.map((r) => r.id)).size !== R.length) err(w, 'two roles with the same id');
    for (const a of ASPECTS) text(w, c.aspects?.[a], MAX.aspect, `aspects.${a}`);
    for (const a of Object.keys(c.aspects ?? {})) if (!ASPECTS.includes(a)) err(w, `aspects.${a}: one of ${ASPECTS.join(', ')}`);
    if ((c.surprise ?? []).length < 3 || c.surprise.length > 5) err(w, 'surprise: 3 to 5');
    for (const [i, s] of (c.surprise ?? []).entries()) text(w, s, MAX.surprise, `surprise[${i}]`);
    if ((c.sources ?? []).length < 3 || c.sources.length > 6) err(w, 'sources: 3 to 6');
    for (const s of c.sources ?? []) if (/wikipedia/i.test(s) || !/\(\d{4}/.test(s)) err(w, `source "${s}": author, title (year), not Wikipedia`);
    cultures.push({ ...c, area: areaOf(f, c) });
  }
}
if (errors) { console.error(`${errors} errors`); process.exit(1); }
if (only) { console.log(`ok: ${only}, ${cultures.length} cultures; ${warnings} warnings${lint ? '' : ' (--lint lists them)'}`); process.exit(0); }

const two = (v) => [v.en.trim(), v.es.trim()], map = (o, fn) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k, fn(v)]));
cultures.sort((a, b) => a.from - b.from || a.id.localeCompare(b.id));
const out = new Map();
out.set('past.json', JSON.stringify(cultures.map((c) => ({ id: c.id, icon: c.icon, r: c.area, n: two(c.name), pl: two(c.place), i: two(c.intro), from: c.from, to: c.to, at: c.at, p: c.profiles, v: Object.fromEntries(subjects.filter((s) => c.v[s.id] != null).map((s) => [s.id, c.v[s.id]])) }))));
for (const c of cultures) out.set(`past/${c.id}.json`, JSON.stringify({ notes: map(c.notes, two), roles: c.roles.map((r) => ({ id: r.id, icon: r.icon, kind: r.kind, per: r.per1000, free: r.free, ...(r.only ? { only: r.only } : {}), born: r.born, n: two(r.name), life: two(r.life), her: two(r.her) })), est: two(c.estimate), aspects: map(c.aspects, two), surprise: c.surprise.map(two), src: c.sources }));
// The past's own subjects as code, so that their texts are found for translation.
const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, '’')}'`, tt = (v) => `{ en: ${q(v.en)}, es: ${q(v.es)} }`, TS = path.join(ROOT, 'src/customs/past-subjects.ts');
const ts = `// Made by scripts/data/customs/build-past.mjs from scripts/data/customs/past/subjects.json: change it there.
import type { I18nText } from '../layers/types';
import type { Level, Subject } from './subjects';

export const PAST_THEME: { id: string; icon: string; name: I18nText } = { id: ${q(mine.theme.id)}, icon: ${q(mine.theme.icon)}, name: ${tt(mine.theme.name)} };
/** Today's subjects nobody could tell of in the past. */
export const NOT_THEN = [${LEFT_OUT.map(q).join(', ')}];
/** What only the past knew as usual somewhere. \`home\`: how today sees it. */
export const PAST_SUBJECTS: (Subject & { home: Level })[] = [
${mine.subjects.map((s) => `  { id: ${q(s.id)}, theme: ${q(mine.theme.id)}, icon: ${q(s.icon)}, home: ${q(s.home)}, name: ${tt(s.name)},\n    what: ${tt(s.what)} },`).join('\n')}
];
`;
const dir = path.join(OUT, 'past'), old = [...(fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => `past/${f}`) : []), ...(fs.existsSync(path.join(OUT, 'past.json')) ? ['past.json'] : [])];
if (arg('--check')) {
  const bad = [...out].filter(([f, t]) => !fs.existsSync(path.join(OUT, f)) || fs.readFileSync(path.join(OUT, f), 'utf8') !== t).map(([f]) => f).concat(old.filter((f) => !out.has(f)));
  if (!fs.existsSync(TS) || fs.readFileSync(TS, 'utf8') !== ts) bad.push('src/customs/past-subjects.ts');
  if (bad.length) { console.error(`public/data/customs is not up to date (${bad.slice(0, 5).join(', ')}): run node scripts/data/customs/build-past.mjs`); process.exit(1); }
} else {
  fs.mkdirSync(dir, { recursive: true });
  for (const f of old) if (!out.has(f)) fs.rmSync(path.join(OUT, f));
  for (const [f, t] of out) fs.writeFileSync(path.join(OUT, f), t);
  fs.writeFileSync(TS, ts);
}
console.log(`ok: ${cultures.length} cultures, ${cultures.reduce((n, c) => n + c.roles.length, 0)} roles, ${cultures.reduce((n, c) => n + Object.keys(c.v).length, 0)} levels${warnings ? `, ${warnings} warnings (--lint lists them)` : ''}`);
