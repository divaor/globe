#!/usr/bin/env node
// What the search box finds in the stories (v0.90.0): the stories themselves, the famous subjects told in one of their
// steps (topics.mjs, by hand), and the battles, works, events, inventions, peoples and people that appear in them.
// Left out: Lives (its own search), what a filter already finds (sports, breeds, inventions, World Heritage), plain
// places, the species of Deep time and the buildings of the search's own list (search/places.json).
// Usage: node scripts/data/search/build-topics.mjs [--list]   writes public/data/search/stories.json
//        node scripts/data/search/build-topics.mjs --check    checks that the file is up to date with the stories
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STORY_AKA, TOPICS } from './topics.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), DATA = path.join(ROOT, 'public/data');
const OUT = path.join(DATA, 'search/stories.json');
const read = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
// The specialised collections first: a thing told in several opens the story that is about it.
const KINDS = ['wars', 'space', 'plagues', 'disasters', 'beliefs', 'structures', 'art', 'music', 'books', 'writing', 'food', 'living', 'society', 'myths', 'games', 'life', 'people', 'eras', 'journeys', 'sports', 'breeds', 'inventions', 'heritage'];
const NO_ITEMS = new Set(['sports', 'breeds', 'inventions', 'heritage']);
const dir = (k) => (k === 'wars' ? 'conflicts' : k);
const problems = [], bad = (m) => problems.push(m);

const stories = new Map(), steps = new Map();
for (const kind of [...KINDS, 'lives']) {
  const idx = read(`${dir(kind)}/index.json`);
  for (const s of idx.stories ?? idx.conflicts) {
    stories.set(`${kind}/${s.id}`, s);
    if (kind === 'lives' && !TOPICS.some((x) => x.at.startsWith(`lives/${s.id}@`))) continue;
    steps.set(`${kind}/${s.id}`, read(`${dir(kind)}/${s.id}.json`).steps);
  }
}
const es = (n) => (n.es && n.es !== n.en ? n.es : 0);

const S = [], no = new Map();
for (const [key, s] of stories) {
  const [kind, id] = key.split('/');
  if (kind === 'lives' && !steps.has(key)) continue;
  no.set(key, S.length);
  S.push([kind, id, s.icon ?? '', s.name.en, es(s.name), String(s.start ?? ''), String(s.end ?? ''), STORY_AKA[key] ?? '']);
}
for (const k of Object.keys(STORY_AKA)) if (!stories.has(k)) bad(`STORY_AKA: no story ${k}`);

const topics = [], named = new Set();
for (const x of TOPICS) {
  const names = x.names.split(' / '), [, key, n] = /^(.+)@(\d+)$/.exec(x.at) ?? [];
  if (names.length !== 5) bad(`${names[0]}: ${names.length} names`);
  const st = steps.get(key)?.[Number(n)];
  if (!st) { bad(`${names[0]}: no step ${x.at}`); continue; }
  if (process.argv.includes('--list')) console.log(`${names[0]} -> ${x.at}: ${st.date} ${st.title.en}`);
  topics.push([no.get(key), Number(n), x.icon, String(st.date ?? ''), ...names.map((m, i) => (i && m === names[0] ? 0 : m)), [...new Set(x.aka.split('|').filter(Boolean))].join('|')]);
  // (What the topic is also called is not listed again as a battle or a person of the story.)
  for (const m of [names[0], ...x.aka.split('|')]) named.add(m.toLowerCase().replace(/^the /, ''));
}

// Things in the stories. Places of the search's own list, and stories of the same name, are found already.
const places = new Set(read('search/places.json').rows.map((r) => r.find((v, i) => i > 0 && typeof v === 'string' && /[A-Z]/.test(v))));
const storyNames = new Set([...stories.values()].map((s) => s.name.en.toLowerCase().replace(/^the /, '')));
const items = [], seen = new Set();
const add = (key, step, icon, name, date, type) => {
  const k = name.en.toLowerCase().replace(/^the /, '');
  if (seen.has(k) || named.has(k) || storyNames.has(k) || (type === 'structure' && places.has(name.en))) return;
  seen.add(k);
  items.push([no.get(key), step, icon === stories.get(key).icon ? 0 : icon, String(date ?? ''), type === 'person' ? 1 : 0, name.en, es(name)]);
};
for (const kind of KINDS) {
  if (NO_ITEMS.has(kind)) continue;
  if (kind === 'wars') {
    for (const [key, list] of steps) if (key.startsWith('wars/')) list.forEach((st, i) => { for (const b of st.battles ?? []) add(key, i, '⚔️', b.name, b.date, 'battle'); });
    continue;
  }
  for (const it of read(`${kind}/items.json`).items) {
    if (it.type === 'place' || (kind === 'life' && it.type === 'species')) continue;
    const key = `${kind}/${it.story}`;
    if (!steps.get(key)?.[it.step]) { bad(`${kind} ${it.id}: no step ${it.story}@${it.step}`); continue; }
    add(key, it.step, it.icon, it.name, it.date, it.type);
  }
}

if (problems.length) { console.error(`stories.json: ${problems.length} problems\n  ${problems.slice(0, 30).join('\n  ')}`); process.exit(1); }
const text = `{"stories":[\n${S.map((r) => JSON.stringify(r)).join(',\n')}\n],"topics":[\n${topics.map((r) => JSON.stringify(r)).join(',\n')}\n],"items":[\n${items.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`;
const say = `${S.length} stories, ${topics.length} topics, ${items.length} things in them`;
if (process.argv.includes('--check')) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) { console.error('stories.json is not up to date with the stories: run node scripts/data/search/build-topics.mjs'); process.exit(1); }
  console.log(`stories.json: ${say}, in order`);
} else { fs.writeFileSync(OUT, text); console.log(`${say}, ${Math.round(text.length / 1000)} kB`); }
