// Builds the world-cinema add-on for Mundora from data/ (films and directors from Wikidata, what was written about them,
// the learning files, places and stories) and the music of the classical-music pack and of Mundora: dist/addon.json and
// dist/world-cinema.zip, then checks it with the app's own rules (scripts/addons/check.mjs).
// Usage: node addons/world-cinema/build.mjs [--release] [--compat-0.100] [--no-zip] [--data <folder>] [--out <folder>]
// --compat-0.100: for Mundora 0.100, which has no clue-by-clue questions: each becomes a choice with its clues at once.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadData, ERAS } from './lib/data.mjs';
import { buildCore } from './lib/core.mjs';
import { buildQuizzes } from './lib/quizzes.mjs';
import { buildLessons, buildTours, buildStories } from './lib/learn.mjs';
import { buildFills, buildDecks, buildFilters, buildAchievements } from './lib/games.mjs';
import { cap } from '../shared/util.mjs';
import { zoomsToMap } from '../shared/zoom.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const argv = process.argv.slice(2);
const args = new Set(argv);
const log = [];
const dataDir = argv.includes('--data') ? path.resolve(argv[argv.indexOf('--data') + 1]) : path.join(HERE, 'data');
const D = loadData(dataDir, ROOT, log);
const K = buildCore(D, ROOT, log);
const lessons = buildLessons(D, K, log);
const { quizzes, dailies } = buildQuizzes(D, K, lessons, log);
const tours = buildTours(D, K, lessons, log);
const stories = buildStories(D, K, log);
const fills = buildFills(D, K, log);
const decks = buildDecks(D, K, log);
const filters = buildFilters(D, K, log);
// No background music where the questions, targets or cards play their own sounds.
const hasSound = (q) => q.audio || q.type === 'listen';
const soundy = new Set(quizzes.filter((z) => (z.questions ?? []).some(hasSound) || (z.generate ?? []).some((g) => g.show === 'audio')).map((z) => z.id));
for (const z of quizzes) if (soundy.has(z.id)) { delete z.music; delete z.volume; }
for (const z of quizzes) if (Array.isArray(z.music) && !z.music.length) delete z.music;
for (const d of dailies) if ((d.quizzes ?? []).some((id) => soundy.has(id))) { delete d.music; delete d.volume; }
for (const f of fills) if (f.targets.some((t) => t.audio)) { delete f.music; delete f.volume; }
for (const d of decks) if ((d.cards ?? []).some((c) => c.audio)) { delete d.music; delete d.volume; }
for (const x of [...tours, ...fills, ...decks, ...dailies]) if (Array.isArray(x.music) && !x.music.length) delete x.music;
// Every stop marked where it is: a labelled pin at its point (the card covers the top of the map, the pin says where).
for (const t of tours) for (const st of t.stops) if (st.at && !st.pins && !st.world) st.pins = [{ at: st.at, label: cap(st.title.replace(/^\d+\. /, ''), 60), icon: st.icon ?? '📍' }];
const quizIds = new Set(quizzes.map((z) => z.id));
for (const t of tours) if (quizIds.has(`lq-${t.id}`)) t.quiz = `lq-${t.id}`;
const P = { quizzes, tours, stories, fills, decks, filters, dailies };
if (args.has('--compat-0.100')) for (const z of quizzes) for (const q of z.questions ?? []) if (q.type === 'clues') {
  const at = q.clues.filter((c) => c.at), lines = q.clues.map((c, i) => `${i + 1}. ${c.text}`).join('  ');
  if (at.length >= 2) { q.view = { at: at[0].at, zoom: 2.5, pins: at.map((c) => ({ at: c.at, label: String(q.clues.indexOf(c) + 1) })), route: at.map((c) => c.at) }; q.after ??= { at: at[0].at, zoom: 3, pins: at.map((c) => ({ at: c.at, label: c.label })), route: at.map((c) => c.at) }; }
  q.q = `${q.q} ${lines}`; delete q.type; delete q.clues;
}
const achievements = buildAchievements(P);
// Optional words left empty (a note with nothing to say) are dropped: the format refuses empty text.
const PROSE = new Set(['text', 'details', 'summary', 'note', 'desc', 'q', 'caption', 'explain']);
const OPTIONAL = new Set(['note', 'details', 'desc', 'summary', 'caption', 'quote', 'label', 'text']);
const prune = (x) => {
  if (Array.isArray(x)) { x.forEach(prune); return; }
  if (!x || typeof x !== 'object') return;
  for (const [k, v] of Object.entries(x)) {
    if (typeof v === 'string' && PROSE.has(k)) x[k] = v.replace(/(?<!\.)([.!?])\.(?!\.)/g, '$1').replace(/ {2,}/g, ' ').trim();   // "Athens.." from joined sentences
    if (OPTIONAL.has(k) && typeof x[k] === 'string' && !x[k].trim()) delete x[k]; else prune(v);
  }
};

const version = JSON.parse(fs.readFileSync(path.join(HERE, 'version.json'), 'utf8')).version;
const pack = {
  mundora: 1,
  id: 'world-cinema',
  version,
  name: 'World cinema: where films are set and shot',
  description: `Films on the map: ${D.films.length} films from every part of the world, where and when they are set, where they were really shot, which tell a true story, the journeys they make, and ${D.directors.length} directors. Guess the film by its journey, find the countries that played others, follow shoots and lives in Time travel, and learn the craft and history of cinema, with music of each time and place.`,
  author: 'Mundora add-on',
  license: 'CC BY 4.0',
  icon: '🎬',
  color: '#e8590c',
  languages: ['en'],
  media: K.media,
  categories: [
    { id: 'film', name: 'Film', icon: '🎬', color: '#e8590c' }, { id: 'director', name: 'Director', icon: '🎥', color: '#a61e4d' }, { id: 'character', name: 'Character', icon: '🎭', color: '#7048e8' },
    { id: 'place', name: 'Film place', icon: '🏜️', color: '#2f9e44' }, { id: 'city', name: 'Film city', icon: '🏙️', color: '#0c8599' }, { id: 'day', name: 'A day of cinema', icon: '📅', color: '#5f3dc4' },
    { id: 'term', name: 'Term', icon: '🎞️', color: '#495057' }, { id: 'movement', name: 'Movement', icon: '🌊', color: '#1971c2' }, { id: 'genre', name: 'Genre', icon: '🍿', color: '#d6336c' },
  ],
  eras: ERAS.map((e) => {
    const x = D.learning.eras.find((y) => y.id === e.id);
    return { id: e.id, name: e.name, start: e.start, end: e.end, color: e.color, icon: e.icon, ...(x?.text ? { text: String(x.text).slice(0, 400) } : {}) };
  }),
  places: K.places,
  items: K.items,
  quizzes, dailies, tours, stories, fills, decks, filters, achievements,
};
prune(pack);
// The camera on the map's own scale (stories written on it are left as they are).
zoomsToMap(pack, { max: 400 });
if (fs.existsSync(path.join(HERE, 'update.txt'))) pack.update = fs.readFileSync(path.join(HERE, 'update.txt'), 'utf8').trim();

const DIST = argv.includes('--out') ? path.resolve(argv[argv.indexOf('--out') + 1]) : args.has('--compat-0.100') ? path.join(HERE, 'dist-0.100', 'dist') : path.join(HERE, 'dist');
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
const json = JSON.stringify(pack);
fs.writeFileSync(path.join(DIST, 'addon.json'), json);
// Files of the classical pack the music uses (its own rendered examples), copied in.
let copied = 0;
for (const m of Object.values(K.media)) if (typeof m.src === 'string' && m.src.startsWith('media/')) { fs.mkdirSync(path.dirname(path.join(DIST, m.src)), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'addons/classical-music', m.src), path.join(DIST, m.src)); copied++; }
const count = (k) => (pack[k] ?? []).length;
const qn = quizzes.reduce((n, z) => n + (z.questions?.length ?? 0), 0);
console.log(`world-cinema ${version}: ${count('items')} items (${D.films.length} films, ${D.directors.length} directors, ${D.characters.length} characters), ${Object.keys(K.media).length} media (${copied} files), ${count('quizzes')} quizzes (${qn} questions), ${count('dailies')} dailies, ${count('tours')} tours, ${count('stories')} stories, ${count('fills')} fills, ${count('decks')} decks, ${count('filters')} filters, ${count('achievements')} achievements; addon.json ${(json.length / 1048576).toFixed(1)} MB`);
fs.writeFileSync(path.join(DIST, 'build-log.txt'), log.join('\n') + '\n');
if (log.length) console.log(`${log.length} notes in dist/build-log.txt (first: ${log.slice(0, 3).join(' | ')})`);
if (!args.has('--no-zip')) {
  const zip = path.join(DIST, 'world-cinema.zip');
  execFileSync('zip', ['-q', '-r', '-X', zip, ...fs.readdirSync(DIST).filter((f) => f === 'addon.json' || f === 'media')], { cwd: DIST });
  console.log(`zip: ${(fs.statSync(zip).size / 1048576).toFixed(1)} MB`);
  try {
    execFileSync('node', [path.join(ROOT, 'scripts/addons/check.mjs'), zip], { stdio: 'inherit' });
    if (args.has('--release')) {
      const name = args.has('--compat-0.100') ? 'world-cinema-mundora-0.100.zip' : 'world-cinema.zip';
      fs.mkdirSync(path.join(HERE, 'release'), { recursive: true }); fs.copyFileSync(zip, path.join(HERE, 'release', name)); console.log(`release/${name} updated`);
    }
  } catch { process.exitCode = 1; }
}
