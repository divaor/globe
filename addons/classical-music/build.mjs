// Builds the classical-music add-on for Mundora from data/ (composers, works, learning, places, stories, recordings)
// and media/ (the examples rendered for it): dist/addon.json, dist/media/…, and dist/classical-music.zip, then checks it
// with the app's own rules (scripts/addons/check.mjs).
// Usage: node addons/classical-music/build.mjs [--release] [--compat-0.58] [--verified-only] [--no-zip] [--data <folder>] [--out <folder>]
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
import { zoomsToMap, fitSteps } from '../shared/zoom.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const args = new Set(process.argv.slice(2));
const opts = { unverified: !args.has('--verified-only') };
const log = [];
const argv = process.argv.slice(2);
const dataDir = argv.includes('--data') ? path.resolve(argv[argv.indexOf('--data') + 1]) : path.join(HERE, 'data');
const D = loadData(dataDir, ROOT, log);
const K = buildCore(D, opts, log);
const lessons = buildLessons(D, K, log);
const { quizzes, dailies } = buildQuizzes(D, K, lessons, log);
const tours = buildTours(D, K, lessons, log);
const stories = buildStories(D, K, log);
const fills = buildFills(D, K, log);
const decks = buildDecks(D, K, log);
const filters = buildFilters(D, K, log);
// No background music where the questions, targets or cards play recordings: the music is in the clips.
const hasSound = (q) => q.audio || q.type === 'listen';
const soundy = new Set(quizzes.filter((z) => (z.questions ?? []).some(hasSound) || (z.generate ?? []).some((g) => g.show === 'audio' || g.from?.has?.includes('audio'))).map((z) => z.id));
for (const z of quizzes) if (soundy.has(z.id)) { delete z.music; delete z.volume; }
for (const d of dailies) if ((d.quizzes ?? []).some((id) => soundy.has(id))) { delete d.music; delete d.volume; }
for (const f of fills) if (f.targets.some((t) => t.audio || K.items.find((i) => i.id === t.item)?.audio)) { delete f.music; delete f.volume; }
for (const d of decks) if ((d.cards ?? []).some((c) => c.audio) || d.generate?.show === 'audio') { delete d.music; delete d.volume; }
// Each lesson ends with its quiz ("Test yourself" at the last stop, Mundora 0.59).
const quizIds = new Set(quizzes.map((z) => z.id));
for (const t of tours) if (quizIds.has(`lq-${t.id}`)) t.quiz = `lq-${t.id}`;
// Every stop marked where it is: a pin with its name (a lesson's page: the place's), kept short:
// the map leaves out a name that does not fit.
for (const t of tours) for (const st of t.stops) if (st.at && !st.pins) st.pins = [{ at: st.at, label: cap((st._place ?? st.title).replace(/ *\([^()]*\)/g, ''), 40), icon: st.icon ?? '📍' }];
for (const t of tours) for (const st of t.stops) delete st._place;
const P = { quizzes, tours, stories, fills, decks, filters, dailies };
// --compat-0.58: a copy for Mundora 0.58, which has no listening questions (the music and groups it ignores).
if (args.has('--compat-0.58')) {
  for (const z of quizzes) if (z.questions) z.questions = z.questions.filter((q) => q.type !== 'listen');
  const gone = new Set(quizzes.filter((z) => !z.questions?.length && !z.generate?.length).map((z) => z.id));
  P.quizzes = quizzes.splice(0, quizzes.length, ...quizzes.filter((z) => !gone.has(z.id))) && quizzes;
  for (const d of dailies) d.quizzes = d.quizzes.filter((id) => !gone.has(id));
  for (const t of tours) if (t.quiz && gone.has(t.quiz)) delete t.quiz;
}
const achievements = buildAchievements(P);

const version = JSON.parse(fs.readFileSync(path.join(HERE, 'version.json'), 'utf8')).version;
const pack = {
  mundora: 1,
  id: 'classical-music',
  version,
  name: 'Classical music: from chant to now',
  description: `A thousand years of Western classical music: ${D.composers.length} composers, ${D.works.length} works, their recordings, lessons on eras, forms, keys and modes, biographies in Time travel, and the path to becoming a master.`,
  author: 'Mundora add-on',
  license: 'CC BY 4.0',
  icon: '🎼',
  color: '#7048e8',
  languages: ['en'],
  media: K.media,
  categories: [
    { id: 'composer', name: 'Composer', icon: '🎼', color: '#c2255c' },
    { id: 'work', name: 'Work', icon: '🎵', color: '#7048e8' },
    { id: 'venue', name: 'Venue', icon: '🏛️', color: '#1971c2' },
    { id: 'city', name: 'Musical city', icon: '🏙️', color: '#0c8599' },
    { id: 'instrument', name: 'Instrument', icon: '🎺', color: '#e8590c' },
    { id: 'term', name: 'Term', icon: '📖', color: '#2f9e44' },
    { id: 'form', name: 'Form or genre', icon: '📐', color: '#5f3dc4' },
    { id: 'key', name: 'Key', icon: '🔑', color: '#495057' },
  ],
  eras: ERAS.map((e) => {
    const x = D.learning.eras.find((y) => y.id === e.id);
    return { id: e.id, name: e.name, start: e.start, end: e.end, color: e.color, icon: e.icon, ...(x?.text ? { text: String(x.text).slice(0, 400) } : {}) };
  }),
  places: K.places,
  items: K.items,
  quizzes, dailies, tours, stories, fills, decks, filters, achievements,
};
// The camera on the map's own scale: halls and cities up close. Mundora before 0.100.0 stops at 40.
zoomsToMap(pack, { max: args.has('--compat-0.58') ? 40 : 400 });
fitSteps(stories, { max: 64 });   // nearer, Time travel's map has nothing to show around a city
if (fs.existsSync(path.join(HERE, 'update.txt'))) pack.update = fs.readFileSync(path.join(HERE, 'update.txt'), 'utf8').trim();

// ---- write dist/
const DIST = args.has('--compat-0.58') && !argv.includes('--out') ? path.join(HERE, 'dist', 'compat-0.58') : argv.includes('--out') ? path.resolve(argv[argv.indexOf('--out') + 1]) : path.join(HERE, 'dist');
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'media/synth'), { recursive: true });
const json = JSON.stringify(pack);
fs.writeFileSync(path.join(DIST, 'addon.json'), json);
let copied = 0;
for (const m of Object.values(K.media)) {
  if (typeof m.src === 'string' && m.src.startsWith('media/')) { fs.copyFileSync(path.join(HERE, m.src), path.join(DIST, m.src)); copied++; }
}
const count = (k) => (pack[k] ?? []).length;
const qn = quizzes.reduce((n, z) => n + (z.questions?.length ?? 0), 0);
console.log(`classical-music ${version}: ${count('items')} items (${D.composers.length} composers, ${D.works.length} works), ${Object.keys(K.media).length} media (${copied} files), ${count('quizzes')} quizzes (${qn} questions), ${count('dailies')} dailies, ${count('tours')} tours, ${count('stories')} stories, ${count('fills')} fills, ${count('decks')} decks, ${count('filters')} filters, ${count('achievements')} achievements; addon.json ${(json.length / 1048576).toFixed(1)} MB`);
fs.writeFileSync(path.join(DIST, 'build-log.txt'), log.join('\n') + '\n');
if (log.length) console.log(`${log.length} notes in dist/build-log.txt (first: ${log.slice(0, 3).join(' | ')})`);
if (!args.has('--no-zip')) {
  const zip = path.join(DIST, 'classical-music.zip');
  execFileSync('zip', ['-q', '-r', '-X', zip, 'addon.json', 'media'], { cwd: DIST });
  console.log(`zip: ${(fs.statSync(zip).size / 1048576).toFixed(1)} MB`);
  try {
    execFileSync('node', [path.join(ROOT, 'scripts/addons/check.mjs'), zip], { stdio: 'inherit' });
    // The release: the zip readers install from (by link, from the repository) when the build is for one.
    if (args.has('--release')) {
      const name = args.has('--compat-0.58') ? 'classical-music-mundora-0.58.zip' : 'classical-music.zip';
      fs.mkdirSync(path.join(HERE, 'release'), { recursive: true }); fs.copyFileSync(zip, path.join(HERE, 'release', name)); console.log(`release/${name} updated`);
    }
  } catch { process.exitCode = 1; }
}
