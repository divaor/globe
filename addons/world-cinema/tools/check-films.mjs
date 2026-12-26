// Checks a folder of film data (films-*.json) against the brief: ids, vocabularies, points inside their countries (30 km of
// slack), filming countries against Wikidata's, clues that give the answer away, lengths of quoted lines.
// Usage: node addons/world-cinema/tools/check-films.mjs <folder> [--brief <folder with SCHEMA.md, COMPOSERS.txt>] [--films <films.json>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoContains, geoDistance } from 'd3-geo';
import * as topo from 'topojson-client';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../..'), DIR = process.argv[2];
const opt = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? path.resolve(process.argv[i + 1]) : path.join(HERE, d); };
const BRIEF = opt('--brief', '../brief'), FILMS = opt('--films', '../data/wikidata.json');
const films = new Map(JSON.parse(fs.readFileSync(FILMS)).map((f) => [f.id, f]));
const comps = new Set(fs.readFileSync(path.join(BRIEF, 'COMPOSERS.txt'), 'utf8').split('\n').map((l) => l.split(' | ')[0]));
const md = fs.readFileSync(path.join(BRIEF, 'SCHEMA.md'), 'utf8'), voc = (n) => new Set(md.split(`\n${n}: `)[1].split('.\n')[0].split(/,\s*/).map((s) => s.trim()));
const GENRES = voc('GENRES'), MOVES = voc('MOVEMENTS'), KINDS = new Set(['true-story', 'inspired', 'real-setting', 'invented', 'documentary']), SRC = new Set(['novel', 'short-story', 'play', 'musical', 'comic', 'memoir', 'nonfiction', 'true-events', 'myth-legend', 'film', 'original']);
const raw = JSON.parse(fs.readFileSync(ROOT + '/public/data/base/countries-50m.json', 'utf8')), feats = topo.feature(raw, raw.objects[Object.keys(raw.objects)[0]]).features;
const idOf = (f) => f.properties?.iso3 ?? f.properties?.ISO_A3 ?? f.properties?.adm0_a3 ?? f.id; const shapes = new Map(); for (const f of feats) { const i = idOf(f); shapes.set(i, [...(shapes.get(i) ?? []), f]); }
const near = (p, fs2) => { if (fs2.some((f) => geoContains(f, p))) return 0; let b = Infinity; for (const f of fs2) for (const poly of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) for (const r of poly) for (const v of r) b = Math.min(b, geoDistance(p, v) * 6371); return b; };
const P = [], W = [], okp = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
const inC = (p, iso, what) => { if (!okp(p)) { P.push(`${what}: bad point ${JSON.stringify(p)}`); return; } if (!iso) return; const s = shapes.get(iso); if (!s) { P.push(`${what}: unknown country ${iso}`); return; } if (iso === 'UKR' && p[0] > 32.4 && p[0] < 36.7 && p[1] > 44.3 && p[1] < 46.3) return; const d = near(p, s); if (d > 30) P.push(`${what} ${JSON.stringify(p)}: ${Math.round(d)} km outside ${iso}; it is in ${feats.filter((f) => geoContains(f, p)).map(idOf).join(',') || 'the sea'}`); };
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), words = (s) => String(s).trim().split(/\s+/).length, seen = new Map(); let n = 0;
const files = fs.readdirSync(DIR).filter((f) => /^films-.*\.json$/.test(f)); const miss = { setting: [], filmed: [], truth: [], places: [], emoji: [], clues: [] };
for (const file of files) { let a; try { a = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8')); } catch (e) { P.push(`${file}: ${e.message}`); continue; }
  for (const f of a) { n++; const g = films.get(f.id); if (!g) { P.push(`${file}: unknown id ${f.id}`); continue; } if (seen.has(f.id)) P.push(`${f.id}: twice (${seen.get(f.id)}, ${file})`); seen.set(f.id, file);
    if (!GENRES.has(f.genre)) P.push(`${f.id}: genre ${f.genre}`); if (f.movement && !MOVES.has(f.movement)) P.push(`${f.id}: movement ${f.movement}`); if (f.source && !SRC.has(f.source)) P.push(`${f.id}: source ${f.source}`);
    if (!f.truth) miss.truth.push(f.id); else if (!KINDS.has(f.truth.kind)) P.push(`${f.id}: truth ${f.truth.kind}`); if (!f.plot) P.push(`${f.id}: no plot`);
    if (f.setting) { if (f.setting.at) inC(f.setting.at, f.setting.country, `${f.id} setting (${f.setting.place})`); for (const k of ['from', 'to']) if (f.setting[k] != null && !/^-?\d{4}(-\d\d(-\d\d)?)?$/.test(f.setting[k])) P.push(`${f.id}: setting.${k} ${f.setting[k]}`); if (f.setting.from && f.setting.to && parseInt(f.setting.from) > parseInt(f.setting.to)) P.push(`${f.id}: setting from > to`); } else miss.setting.push(f.id);
    if (!f.filmed?.length) { if (f.genre !== 'animation') miss.filmed.push(f.id); } for (const p of f.filmed ?? []) { inC(p.at, p.country, `${f.id} filmed (${p.place})`); if (!p.country) P.push(`${f.id} filmed (${p.place}): no country`); if (!p.as && !p.itself && !p.studio) W.push(`${f.id} filmed (${p.place}): neither "as" nor "itself"`); }
    const wd = g.filmed.filter((x) => x.at && x.iso), far = (f.filmed ?? []).filter((p) => okp(p.at)); if (wd.length >= 2 && far.length && !far.some((p) => wd.some((x) => x.iso === p.country))) W.push(`${f.id}: filmed in ${[...new Set(far.map((p) => p.country))]}, but Wikidata says ${[...new Set(wd.map((x) => x.iso))]}`);
    if (!f.places?.length) miss.places.push(f.id); for (const p of f.places ?? []) if (!okp(p.at)) P.push(`${f.id} place ${p.name}: bad point`);
    if (f.line && words(f.line.text) > 15) P.push(`${f.id}: line of ${words(f.line.text)} words (15 at most)`); if (f.line?.original && words(f.line.original) > 18) P.push(`${f.id}: original line too long`);
    for (const m of f.music ?? []) if (!comps.has(m.composer)) P.push(`${f.id}: composer ${m.composer}`);
    if (!f.emoji) miss.emoji.push(f.id); if (!(f.clues?.length === 3)) miss.clues.push(f.id); const names = [...(f.characters ?? []).flatMap((c) => [c.name, c.actor])].filter(Boolean).map(norm), tw = norm(g.title).replace(/^(the|a|an|la|le|il) /, '');
    for (const c of f.clues ?? []) { const x = norm(c); if (tw.length > 3 && x.includes(tw)) P.push(`${f.id}: a clue holds the title: ${c}`); for (const k of names) if (k.length > 4 && x.includes(k)) P.push(`${f.id}: a clue names ${k}`); }
    for (const t of [f.plot, f.why, f.making, f.truth?.text]) if (t && /[\n<>*]|\]\(/.test(t)) P.push(`${f.id}: markup or line break in a text`); } }
for (const p of P) console.log('PROBLEM', p); for (const w of W.slice(0, 60)) console.log('warning', w);
for (const [k, v] of Object.entries(miss)) if (v.length) console.log(`without ${k} (${v.length}): ${v.slice(0, 40).join(', ')}`);
const b = [...seen.keys()].map((i) => films.get(i).batch); console.log(`${n} films checked, ${P.length} problems, ${W.length} warnings`);
