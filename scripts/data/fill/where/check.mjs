#!/usr/bin/env node
// Where is it from? (Fill the map, v0.86.0): checks the lists written by hand in this folder (art, books, music,
// inventions, buildings, dishes). Each item is one thing from one country, ranked within it (1: the best known, asked
// in Easy; 2 and on: less known, asked in Hard), with its name in the five languages, who made it, its year, a short
// clue and a note. An item whose name, maker or clue names its country (its name, its people's, its capital) would
// give the answer away, and is refused.
// Usage: node scripts/data/fill/where/check.mjs [file.json …]   (no files: every list in this folder)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

export const LISTS = ['art', 'books', 'music', 'inventions', 'buildings', 'dishes'];
export const KINDS = {
  art: ['painting', 'sculpture', 'mural', 'fresco', 'print', 'mosaic', 'tapestry', 'carving'],
  books: ['novel', 'epic', 'poetry', 'play', 'stories', 'tales', 'children', 'comic', 'memoir', 'essay'],
  music: ['genre', 'dance', 'song', 'piece', 'opera', 'instrument'],
  inventions: ['invention', 'discovery'],
  buildings: ['tower', 'cathedral', 'church', 'mosque', 'temple', 'palace', 'castle', 'fortress', 'mausoleum', 'monument', 'statue', 'bridge', 'stadium', 'theatre', 'skyscraper', 'ruins', 'pyramid', 'wall', 'monastery', 'dam', 'square', 'house', 'museum', 'library', 'station', 'market', 'gate', 'old-town'],
  dishes: ['dish', 'soup', 'stew', 'dessert', 'bread', 'snack', 'sauce', 'cheese', 'salad', 'drink'],
};
export const MAX_RANK = 3;
const LANGS = ['en', 'es', 'pt', 'fr', 'de'];

const deck = J('public/data/master/deck.json').countries;
const meta = J('public/data/base/countries-meta.json');
const files = Object.fromEntries(['pt', 'fr', 'de'].map((l) => [l, J(`public/data/i18n/${l}-data.json`)]));
const demonyms = fs.existsSync(path.join(HERE, 'demonyms.json')) ? JSON.parse(fs.readFileSync(path.join(HERE, 'demonyms.json'), 'utf8')).demonyms : {};

export const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** The words that give a country away: its names in the five languages, its capital's, its people's. */
export function giveaways(id) {
  const m = meta[id] ?? {}, c = deck.find((x) => x.id === id);
  const names = [m.n, m.es, m.sn, m.ses, c?.cap?.en, c?.cap?.es];
  for (const l of ['pt', 'fr', 'de']) for (const x of [m.n, m.sn, c?.cap?.en]) if (x && files[l][x]) names.push(files[l][x]);
  const out = new Set(names.filter((x) => x && fold(x).length >= 4).map(fold));
  for (const l of LANGS) for (const x of demonyms[id]?.[l] ?? []) if (fold(x).length >= 3) out.add(fold(x));
  return [...out];
}
/** Words that begin like a country's give-away but are not one: Berners-Lee, the Bernoullis and the St Bernard (named
 *  after a mountain pass, not after Bern). */
const NOT_GIVEAWAY = { CHE: ['berners', 'bernoulli', 'bernard', 'bernardo', 'bernhard', 'bernhardiner'] };
/** The first give-away word a text holds (at the start of a word), or null. */
export function givesAway(id, text, words = giveaways(id)) {
  const t = fold(text).replace(new RegExp(`(^|[^a-z])(${(NOT_GIVEAWAY[id] ?? ['$^']).join('|')})(?![a-z])`, 'g'), '$1');
  return words.find((w) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t)) ?? null;
}

/** The problems of one list (an empty array when it is right). */
export function check(cat, list) {
  const bad = [];
  const ids = new Set(deck.map((c) => c.id));
  if (!KINDS[cat]) return [`unknown list "${cat}" (one of ${LISTS.join(', ')})`];
  if (!list || !Array.isArray(list.items)) return ['no "items" array'];
  if (typeof list.about !== 'string' || list.about.length < 20) bad.push('"about" should say where the list comes from');
  const seen = new Set(), ranks = new Map();
  const text = (where, s, max) => {
    if (typeof s !== 'string' || !s.trim()) { bad.push(`${where}: missing`); return; }
    if (s.length > max) bad.push(`${where}: longer than ${max} characters`);
    if (s.includes("'")) bad.push(`${where}: a straight apostrophe (write ’)`);
    if (/\s$|^\s|  /.test(s)) bad.push(`${where}: extra spaces`);
  };
  const fr = (where, s) => {
    if (typeof s !== 'string') return;
    if (/[^  ][:;?!]/.test(s.replace(/https?:\/\/\S+/g, ''))) bad.push(`${where}: French needs a non-breaking space (\\u00a0) before : ; ? !`);
    if (/«[^ ]|[^ ]»/.test(s)) bad.push(`${where}: French « » need non-breaking spaces inside`);
  };
  list.items.forEach((it, i) => {
    const w = `${cat}[${i}] ${it?.id ?? '?'}`;
    if (!it || typeof it !== 'object') { bad.push(`${w}: not an object`); return; }
    const extra = Object.keys(it).filter((k) => !['c', 'r', 'id', 'k', 'n', 'by', 'y', 'cl', 'no'].includes(k));
    if (extra.length) bad.push(`${w}: unknown fields ${extra.join(', ')}`);
    if (!ids.has(it.c)) bad.push(`${w}: "${it.c}" is not a country of the map`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(it.id ?? '')) bad.push(`${w}: id should be a lowercase slug`);
    if (seen.has(it.id)) bad.push(`${w}: id used twice`);
    seen.add(it.id);
    if (!Number.isInteger(it.r) || it.r < 1 || it.r > MAX_RANK) bad.push(`${w}: r should be 1 to ${MAX_RANK}`);
    else { if (!ranks.has(it.c)) ranks.set(it.c, []); ranks.get(it.c).push(it.r); }
    if (!KINDS[cat].includes(it.k)) bad.push(`${w}: kind "${it.k}" is not one of ${KINDS[cat].join(', ')}`);
    if (!it.n || typeof it.n !== 'object') bad.push(`${w}: no names`);
    else {
      text(`${w} n.en`, it.n.en, 80); text(`${w} n.es`, it.n.es, 80);
      for (const l of ['pt', 'fr', 'de']) if (it.n[l] != null) text(`${w} n.${l}`, it.n[l], 80);
      for (const l of Object.keys(it.n)) if (!LANGS.includes(l)) bad.push(`${w}: n.${l} is not a language of the app`);
      fr(`${w} n.fr`, it.n.fr);
    }
    if (it.by != null) text(`${w} by`, it.by, 70);
    if (it.y != null && (!Number.isInteger(it.y) || it.y > 2026 || it.y < -100000)) bad.push(`${w}: y should be a year (negative before Christ)`);
    if (it.cl != null) {
      for (const l of LANGS) text(`${w} cl.${l}`, it.cl?.[l], 70);
      fr(`${w} cl.fr`, it.cl?.fr);
    }
    if (it.no != null) { text(`${w} no.en`, it.no?.en, 260); text(`${w} no.es`, it.no?.es, 300); }
    // Nothing asked may name its country.
    const words = giveaways(it.c);
    for (const [k, s] of [...Object.entries(it.n ?? {}).map(([l, s]) => [`n.${l}`, s]), ['by', it.by], ...Object.entries(it.cl ?? {}).map(([l, s]) => [`cl.${l}`, s])]) {
      if (typeof s !== 'string') continue;
      const g = givesAway(it.c, s, words);
      if (g) bad.push(`${w}: ${k} "${s}" gives the country away ("${g}")`);
    }
  });
  for (const [c, rs] of ranks) {
    const s = rs.slice().sort((a, b) => a - b);
    if (s.some((r, i) => r !== i + 1)) bad.push(`${c}: ranks should be 1, 2, 3… once each (got ${rs.join(', ')})`);
  }
  return bad;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const todo = args.length ? args : LISTS.map((c) => path.join(HERE, `${c}.json`)).filter((p) => fs.existsSync(p));
  let fails = 0;
  for (const p of todo) {
    const cat = path.basename(p, '.json').split('-')[0];
    let list;
    try { list = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { console.log(`${p}: not JSON (${e.message})`); fails++; continue; }
    const bad = check(cat, list);
    const n = list.items?.length ?? 0, cs = new Set((list.items ?? []).map((x) => x.c));
    const hard = new Set((list.items ?? []).filter((x) => x.r >= 2).map((x) => x.c));
    if (bad.length) { fails++; console.log(`${cat}: ${bad.length} problems`); for (const b of bad.slice(0, 60)) console.log(`  ${b}`); if (bad.length > 60) console.log(`  … ${bad.length - 60} more`); }
    else console.log(`${cat}: ok, ${n} items, ${cs.size} countries (${hard.size} with a less-known one for Hard)`);
  }
  process.exit(fails ? 1 : 0);
}
