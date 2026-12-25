// Customs of the world (v0.95.0): checks scripts/data/customs/{subjects,places/*,laws/*}.json (README.md has the format)
// and writes public/data/customs/customs.json (every country's levels, for the map), public/data/customs/c/<ISO>.json
// (one country's notes, things to know and sources) and src/customs/subjects.ts (the subjects, for the app).
//   node scripts/data/customs/build-customs.mjs [--check] [--lint] [--only file.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(SRC, '../../..'), OUT = path.join(ROOT, 'public/data/customs');
const arg = (k) => process.argv.includes(k), only = arg('--only') ? path.basename(process.argv[process.argv.indexOf('--only') + 1] ?? '') : null, lint = arg('--lint');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const T = (v) => v && typeof v === 'object' && typeof v.en === 'string' && typeof v.es === 'string' && v.en.trim() && v.es.trim();
const LEVEL = /^(u|a|f|x|xa|xu)~?$/, MAX = { note: 180, know: 230, varies: 260 }, KINDS = ['law', 'dont', 'do', 'odd'];
let errors = 0, warnings = 0;
const err = (w, m) => { errors++; console.error(`✗ ${w}: ${m}`); };
const warn = (w, m) => { warnings++; if (lint) console.warn(`! ${w}: ${m}`); };

const attrs = read(path.join(ROOT, 'public/data/attributes/countries.json')).data;
export const COUNTRIES = [...Object.keys(attrs).filter((c) => attrs[c].un_member === true), 'VAT', 'PSE', 'XKX', 'TWN', 'HKG', 'MAC', 'PRI', 'GRL'].filter((c, i, a) => a.indexOf(c) === i).sort();
const { themes, levels, subjects } = read(path.join(SRC, 'subjects.json')), byId = new Map(subjects.map((s) => [s.id, s]));
for (const s of subjects) if (!T(s.name) || !T(s.what) || !s.icon || !themes.some((t) => t.id === s.theme) || !['places', 'laws'].includes(s.by)) err(`subjects.json ${s.id}`, 'needs an icon, a theme, name, what and by');

/** A text in both languages: its length, its full stop, and what the house style asks for. */
function text(w, v, max, what) {
  if (!T(v)) return err(w, `${what}: needs { en, es }`);
  for (const l of ['en', 'es']) {
    const s = v[l].trim();
    if (s.length > max) err(w, `${what}.${l}: ${s.length} characters, the most is ${max}`);
    if (!/[.!?)»"]$/.test(s)) err(w, `${what}.${l}: ends without a full stop`);
    if (/[’‘“”]/.test(s)) err(w, `${what}.${l}: use straight quotes and apostrophes`);
  }
  if (/\b\d{1,3},\d{3}\b/.test(v.es)) err(w, `${what}.es: thousands take a space ("50 000")`);
  if (/\b(coche|piso|móvil|ordenador|vosotros|bragas|hormigón|bañera)\b/i.test(v.es)) warn(w, `${what}.es: a word of Spain (${/\b(coche|piso|móvil|ordenador|vosotros|bragas|hormigón|bañera)\b/i.exec(v.es)[0]})`);
  if (/\d[ \u00a0\u202f]\d{3}\b/.test(v.en)) err(w, `${what}.en: thousands take a comma ("50,000")`);
  if (/\d ?per cent\b/.test(v.en) || /\d%|\d %/.test(v.es)) err(w, `${what}: percentages are "10%" in English and "10 %" in Spanish, with a no-break space`);
  if (/(^|[\s(¿¡])'[^']+'(?=[\s.,;:?!)]|$)/.test(v.en) || /"|(^|[\s(¿¡])'[^']+'(?=[\s.,;:?!)]|$)/.test(v.es)) err(w, `${what}: quotation marks are "…" in English and «…» in Spanish`);
  if (/\b(backward|exotic|primitive|uncivili[sz]ed|weird)\b/i.test(v.en)) err(w, `${what}.en: no such word about people`);
  if (v.en.trim() === v.es.trim()) err(w, `${what}: the same text in both languages`);
}
const all = Object.fromEntries(COUNTRIES.map((c) => [c, { v: {}, n: {}, s: {}, know: [], varies: null }])), seen = new Map(), sources = {};
function level(w, id, v) {
  const s = byId.get(id);
  if (s.kind === 'choice') { if (!Array.isArray(v) || !v.length || v.length > 3 || v.some((x) => !s.choices[x]) || new Set(v).size !== v.length) { err(w, `${id}: a list of 1 to 3 of ${Object.keys(s.choices).join(', ')}`); return false; } return true; }
  if (typeof v !== 'string' || !LEVEL.test(v)) { err(w, `${id}: "${v}" is not a level (u, a, f, x, xa, xu, and ~ after it when it varies)`); return false; }
  return true;
}
let read1 = 0;
const files = (d) => { const l = fs.existsSync(path.join(SRC, d)) ? fs.readdirSync(path.join(SRC, d)).filter((f) => f.endsWith('.json') && (!only || f === only)).sort() : []; read1 += l.length; return l; };
for (const f of files('places')) {
  const src = read(path.join(SRC, 'places', f)), n = Object.keys(src.countries ?? {}).length;
  if (!T(src.region)) err(f, 'needs a region { en, es }');
  if (!Array.isArray(src.sources) || src.sources.length < Math.min(12, n)) err(f, `needs at least ${Math.min(12, n)} sources`);
  for (const [c, d] of Object.entries(src.countries ?? {})) {
    const w = `${f} ${c}`, a = all[c];
    if (!a) { err(w, 'not in the list of countries'); continue; }
    if (seen.has(c)) err(w, `also in ${seen.get(c)}`);
    seen.set(c, f);
    for (const [id, v] of Object.entries(d.v ?? {})) {
      if (byId.get(id)?.by !== 'places') { err(w, `${id}: not a subject of places/`); continue; }
      if (!level(w, id, v)) continue;
      a.v[id] = v;
      if (typeof v === 'string' && /x|~/.test(v) && !d.notes?.[id]) err(w, `${id}: "${v}" needs a note`);
    }
    const missing = subjects.filter((s) => s.by === 'places' && d.v?.[s.id] == null).map((s) => s.id);
    if (missing.length) warn(w, `no level for ${missing.join(', ')}`);
    if (missing.length > 5) err(w, `${missing.length} subjects without a level: too many`);
    for (const [id, t] of Object.entries(d.notes ?? {})) { if (byId.get(id)?.by !== 'places') err(w, `notes.${id}: not a subject of places/`); else { text(w, t, MAX.note, `notes.${id}`); if (d.v?.[id] == null) err(w, `notes.${id}: has a note but no level`); a.n[id] = t; } }
    const nn = Object.keys(d.notes ?? {}).length; if (nn < 4) warn(w, `only ${nn} notes`);
    if (!Array.isArray(d.know) || d.know.length < 4 || d.know.length > 8) err(w, 'know: 5 to 7 things (at least 4, at most 8)');
    for (const [i, k] of (d.know ?? []).entries()) { if (!KINDS.includes(k.k)) err(w, `know[${i}].k: one of ${KINDS.join(', ')}`); if (!k.icon) err(w, `know[${i}]: needs an icon`); text(w, k, MAX.know, `know[${i}]`); }
    a.know = [...(d.know ?? [])].sort((x, y) => KINDS.indexOf(x.k) - KINDS.indexOf(y.k));
    if (d.varies) { text(w, d.varies, MAX.varies, 'varies'); a.varies = d.varies; } else warn(w, 'no "varies"');
  }
}
const coded = new Set();
for (const f of files('laws')) {
  const src = read(path.join(SRC, 'laws', f));
  for (const [k, s] of Object.entries(src.sources ?? {})) { if (!s.name || !/^https:\/\//.test(s.url ?? '') || !/^20\d\d(-\d\d)?$/.test(s.date ?? '')) err(`${f} sources.${k}`, 'needs name, url (https) and date ("2026-12")'); sources[`${f[0]}${k}`] = s; }
  for (const [id, list] of Object.entries(src.subjects ?? {})) {
    if (byId.get(id)?.by !== 'laws') { err(f, `${id}: not a subject of laws/`); continue; }
    if (coded.has(id)) err(f, `${id}: also in another file`);
    coded.add(id);
    for (const [c, d] of Object.entries(list)) {
      const w = `${f} ${id} ${c}`, a = all[c];
      if (!a) { err(w, 'not in the list of countries'); continue; }
      if (!level(w, id, d.v)) continue;
      a.v[id] = d.v;
      if (!Array.isArray(d.s) || !d.s.length || d.s.some((k) => !src.sources?.[k])) err(w, 's: one or more keys of sources'); else a.s[id] = d.s.map((k) => `${f[0]}${k}`);
      if (d.note) { text(w, d.note, MAX.note, 'note'); a.n[id] = d.note; } else if (/x|~/.test(d.v)) err(w, `"${d.v}" needs a note`);
    }
    const none = COUNTRIES.filter((c) => !list[c]);
    if (none.length) warn(`${f} ${id}`, `no level for ${none.length}: ${none.join(' ')}`);
  }
}
if (errors) { console.error(`${errors} errors`); process.exit(1); }
if (only && !read1) err(only, 'no such file in places/ or laws/');
if (only) { if (errors) { console.error(`${errors} errors`); process.exit(1); } console.log(`ok: ${only}; ${warnings} warnings${lint ? '' : ' (--lint lists them)'}`); process.exit(0); }

const out = new Map(), two = (v) => [v.en.trim(), v.es.trim()];
// The subjects as code, so that the filter has its options before any data loads and their texts are found for translation.
const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, '’')}'`, tt = (v) => `{ en: ${q(v.en)}, es: ${q(v.es)} }`;
const TS = path.join(ROOT, 'src/customs/subjects.ts');
const ts = `// Made by scripts/data/customs/build-customs.mjs from scripts/data/customs/subjects.json: change it there.
import type { I18nText } from '../layers/types';

export type Level = ${Object.keys(levels).map(q).join(' | ')};
export interface Subject {
  id: string; theme: string; icon: string; name: I18nText; what: I18nText;
  /** What a level means here, where its usual name would not do. */
  levels?: Partial<Record<Level, I18nText>>;
  /** Not levels but ways of doing it (how people greet). */
  choices?: Record<string, I18nText & { icon: string }>;
}
export const THEMES: { id: string; icon: string; name: I18nText }[] = [
${themes.map((x) => `  { id: ${q(x.id)}, icon: ${q(x.icon)}, name: ${tt(x.name)} },`).join('\n')}
];
export const LEVELS: Record<Level, I18nText> = { ${Object.entries(levels).map(([k, v]) => `${k}: ${tt(v)}`).join(', ')} };
export const SUBJECTS: Subject[] = [
${subjects.map((s) => `  { id: ${q(s.id)}, theme: ${q(s.theme)}, icon: ${q(s.icon)}, name: ${tt(s.name)},\n    what: ${tt(s.what)}${s.levels ? `,\n    levels: { ${Object.entries(s.levels).map(([k, v]) => `${k}: ${tt(v)}`).join(', ')} }` : ''}${s.choices ? `,\n    choices: { ${Object.entries(s.choices).map(([k, v]) => `${k}: { icon: ${q(v.icon)}, en: ${q(v.en)}, es: ${q(v.es)} }`).join(', ')} }` : ''} },`).join('\n')}
];
`;
const has = COUNTRIES.filter((c) => Object.keys(all[c].v).length);
out.set('customs.json', JSON.stringify({ data: Object.fromEntries(has.map((c) => [c, Object.fromEntries(subjects.filter((s) => all[c].v[s.id] != null).map((s) => [s.id, all[c].v[s.id]]))])) }));
for (const c of has) {
  const a = all[c], used = [...new Set(Object.values(a.s).flat())];
  out.set(`c/${c}.json`, JSON.stringify({ know: a.know.map((k) => [k.k, k.icon, ...two(k)]), ...(a.varies ? { varies: two(a.varies) } : {}), notes: Object.fromEntries(Object.entries(a.n).map(([k, v]) => [k, two(v)])),
    src: Object.fromEntries(used.map((k) => [k, [sources[k].name, sources[k].url, sources[k].date]])), by: a.s }));
}
const old = fs.existsSync(OUT) ? fs.readdirSync(OUT, { recursive: true }).map(String).filter((f) => f.endsWith('.json') && !f.startsWith('past')) : [];
if (arg('--check')) {
  const bad = [...out].filter(([f, t]) => !fs.existsSync(path.join(OUT, f)) || fs.readFileSync(path.join(OUT, f), 'utf8') !== t).map(([f]) => f).concat(old.filter((f) => !out.has(f)));
  if (!fs.existsSync(TS) || fs.readFileSync(TS, 'utf8') !== ts) bad.push('src/customs/subjects.ts');
  if (bad.length) { console.error(`public/data/customs is not up to date (${bad.slice(0, 5).join(', ')}): run node scripts/data/customs/build-customs.mjs`); process.exit(1); }
} else {
  fs.mkdirSync(path.join(OUT, 'c'), { recursive: true });
  for (const f of old) if (!out.has(f)) fs.rmSync(path.join(OUT, f));
  for (const [f, t] of out) fs.writeFileSync(path.join(OUT, f), t);
  fs.mkdirSync(path.dirname(TS), { recursive: true }); fs.writeFileSync(TS, ts);
}
const cells = has.reduce((n, c) => n + Object.keys(all[c].v).length, 0);
console.log(`ok: ${subjects.length} subjects, ${has.length} of ${COUNTRIES.length} countries, ${cells} levels, ${has.reduce((n, c) => n + Object.keys(all[c].n).length, 0)} notes, ${has.reduce((n, c) => n + all[c].know.length, 0)} things to know; ${warnings} warnings${lint ? '' : ' (--lint lists them)'}`);
