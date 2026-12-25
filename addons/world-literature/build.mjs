// Builds the world-literature add-on for Mundora from data/ (writers, works with their settings, places, characters and
// journeys, the learning files, literary places, the stories) and the music of the classical-music pack and of Mundora:
// dist/addon.json and dist/world-literature.zip, then checks it with the app's own rules (scripts/addons/check.mjs).
// Usage: node addons/world-literature/build.mjs [--release] [--compat-0.58] [--no-zip] [--data <folder>] [--out <folder>]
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
if (args.has('--compat-0.58')) {
  for (const z of quizzes) if (z.questions) z.questions = z.questions.filter((q) => q.type !== 'listen');
  const gone = new Set(quizzes.filter((z) => !z.questions?.length && !z.generate?.length).map((z) => z.id));
  const kept = quizzes.filter((z) => !gone.has(z.id));
  quizzes.splice(0, quizzes.length, ...kept);
  for (const d of dailies) d.quizzes = d.quizzes.filter((id) => !gone.has(id));
  for (const t of tours) if (t.quiz && gone.has(t.quiz)) delete t.quiz;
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
  id: 'world-literature',
  version,
  name: 'World literature: from Gilgamesh to the modern classics',
  description: `Five thousand years of the world's books on the map: ${D.authors.length} writers and ${D.works.length} works, where and when they are set, their characters and first lines, the journeys they make across the globe, the music they inspired, lessons on the craft and history of literature, writers' lives in Time travel, and the path to becoming a master.`,
  author: 'Mundora add-on',
  license: 'CC BY 4.0',
  icon: '📚',
  color: '#a61e4d',
  languages: ['en'],
  media: K.media,
  categories: [
    { id: 'author', name: 'Writer', icon: '✍️', color: '#a61e4d' },
    { id: 'work', name: 'Work', icon: '📖', color: '#1971c2' },
    { id: 'character', name: 'Character', icon: '🎭', color: '#e8590c' },
    { id: 'place', name: 'Literary place', icon: '🏛️', color: '#2f9e44' },
    { id: 'city', name: 'Literary city', icon: '🏙️', color: '#0c8599' },
    { id: 'day', name: 'A day in fiction', icon: '📅', color: '#5f3dc4' },
    { id: 'term', name: 'Term', icon: '🪶', color: '#495057' },
    { id: 'movement', name: 'Movement', icon: '🌊', color: '#d6336c' },
    { id: 'form', name: 'Form or genre', icon: '📐', color: '#7048e8' },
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
// Zoom: the builder writes it on the old docs' scale (5 a country, 8 a city); the map's own is a plain scale (16 a
// country, 400 a city, the closest; v0.100.0). Stories written on the map's scale are left as they are. Mundora 0.58 stops at 40.
const realZoom = (z) => Math.round(Math.min(400, z <= 1 ? z : 2 ** (z - 1)) * 100) / 100;
const zoomWalk = (x, conv) => {
  if (Array.isArray(x)) { for (const y of x) zoomWalk(y, conv); return; }
  if (!x || typeof x !== 'object') return;
  const own = conv && !x._realZoom;
  delete x._realZoom;
  for (const [k, v] of Object.entries(x)) {
    if (k === 'zoom' && typeof v === 'number') { x[k] = own ? realZoom(v) : v; if (args.has('--compat-0.58')) x[k] = Math.min(40, x[k]); }
    else if (k !== 'space') zoomWalk(v, own);
  }
};
zoomWalk(pack, true);
if (fs.existsSync(path.join(HERE, 'update.txt'))) pack.update = fs.readFileSync(path.join(HERE, 'update.txt'), 'utf8').trim();

const DIST = argv.includes('--out') ? path.resolve(argv[argv.indexOf('--out') + 1]) : args.has('--compat-0.58') ? path.join(HERE, 'dist', 'compat-0.58') : path.join(HERE, 'dist');
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
const json = JSON.stringify(pack);
fs.writeFileSync(path.join(DIST, 'addon.json'), json);
// Files of the classical pack the music uses (its own rendered examples), copied in.
let copied = 0;
for (const m of Object.values(K.media)) if (typeof m.src === 'string' && m.src.startsWith('media/')) { fs.mkdirSync(path.dirname(path.join(DIST, m.src)), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'addons/classical-music', m.src), path.join(DIST, m.src)); copied++; }
const count = (k) => (pack[k] ?? []).length;
const qn = quizzes.reduce((n, z) => n + (z.questions?.length ?? 0), 0);
console.log(`world-literature ${version}: ${count('items')} items (${D.authors.length} writers, ${D.works.length} works, ${D.characters.length} characters), ${Object.keys(K.media).length} media (${copied} files), ${count('quizzes')} quizzes (${qn} questions), ${count('dailies')} dailies, ${count('tours')} tours, ${count('stories')} stories, ${count('fills')} fills, ${count('decks')} decks, ${count('filters')} filters, ${count('achievements')} achievements; addon.json ${(json.length / 1048576).toFixed(1)} MB`);
fs.writeFileSync(path.join(DIST, 'build-log.txt'), log.join('\n') + '\n');
if (log.length) console.log(`${log.length} notes in dist/build-log.txt (first: ${log.slice(0, 3).join(' | ')})`);
if (!args.has('--no-zip')) {
  const zip = path.join(DIST, 'world-literature.zip');
  execFileSync('zip', ['-q', '-r', '-X', zip, ...fs.readdirSync(DIST).filter((f) => f === 'addon.json' || f === 'media')], { cwd: DIST });
  console.log(`zip: ${(fs.statSync(zip).size / 1048576).toFixed(1)} MB`);
  try {
    execFileSync('node', [path.join(ROOT, 'scripts/addons/check.mjs'), zip], { stdio: 'inherit' });
    if (args.has('--release')) {
      const name = args.has('--compat-0.58') ? 'world-literature-mundora-0.58.zip' : 'world-literature.zip';
      fs.mkdirSync(path.join(HERE, 'release'), { recursive: true }); fs.copyFileSync(zip, path.join(HERE, 'release', name)); console.log(`release/${name} updated`);
    }
  } catch { process.exitCode = 1; }
}
