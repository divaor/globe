// Checks add-ons (v0.58.0; music, groups and listening questions v0.59.0; a story's trail v0.100.0; clue-by-clue questions v0.101.0) with Node: the pack checker (src/addons/validate.ts) accepts a good pack and finds each
// kind of mistake with its place; rounds of quizzes and dailies (src/addons/questions.ts) have the right length and
// answers, the same daily questions for everyone on a day; achievements and their tiers (src/addons/progress.ts);
// zips written and read back, and a zip made by the zip tool (src/addons/zip.ts); Commons addresses (MD5); and the
// sample pack in public/data/addons/ installs.
// Usage: node scripts/test/addons.mjs
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
const load = async (file) => {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
};
// progress.ts keeps its state in localStorage.
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const V = await load('src/addons/validate.ts');
const Q = await load('src/addons/questions.ts');
const P = await load('src/addons/progress.ts');
const Z = await load('src/addons/zip.ts');

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-meta.json'), 'utf8'));
const countries = new Set(Object.keys(meta.countries ?? meta));
const ctx = { countries };
const has = (r, pathPart, text) => r.errors.some((e) => e.path.includes(pathPart) && (!text || e.msg.includes(text)));

// ---- a good pack
const good = {
  mundora: 1, id: 'test-pack', version: '1.2.0', name: { en: 'Test', es: 'Prueba' }, icon: '🎻', color: '#c2255c', languages: ['en', 'es'],
  media: { aria: { src: 'commons:Goldberg Variations 01 Aria.ogg', by: 'Kimiko Ishizaka', license: 'CC0', end: 20 } },
  categories: [{ id: 'person', name: 'Person', color: '#e64980' }, { id: 'work', name: 'Work' }],
  eras: [{ id: 'baroque', name: 'Baroque', start: 1600, end: 1750 }, { id: 'classical', name: 'Classical', start: 1750, end: 1820 }, { id: 'romantic', name: 'Romantic', start: 1820, end: 1910 }],
  places: [{ id: 'vienna', name: 'Vienna', at: [16.37, 48.21] }, { id: 'tranquility', name: 'Tranquility Base', at: [23.47, 0.67], world: 'moon' }],
  items: [
    { id: 'bach', name: 'Bach', cat: 'person', date: '1685-03-31', end: '1750-07-28', country: 'DEU', at: [12.37, 51.34] },
    { id: 'mozart', name: 'Mozart', cat: 'person', date: '1756-01-27', country: 'AUT', place: 'vienna' },
    { id: 'beethoven', name: 'Beethoven', cat: 'person', date: '1770-12-16', country: 'DEU', at: [7.1, 50.73] },
    { id: 'chopin', name: 'Chopin', cat: 'person', date: '1810-03-01', country: 'POL', at: [21, 52.2] },
    { id: 'vivaldi', name: 'Vivaldi', cat: 'person', date: '1678-03-04', country: 'ITA', at: [12.33, 45.44] },
    { id: 'w1', name: 'Goldberg Variations', cat: 'work', by: 'bach', date: '1741', audio: '@aria', facts: { movements: 32 } },
    { id: 'w2', name: 'Requiem', cat: 'work', by: 'mozart', date: '1791', facts: { movements: 14 } },
    { id: 'w3', name: 'Fifth Symphony', cat: 'work', by: 'beethoven', date: '1808', facts: { movements: 4 } },
    { id: 'w4', name: 'The Four Seasons', cat: 'work', by: 'vivaldi', date: '1725', facts: { movements: 12 } },
  ],
  quizzes: [
    { id: 'q1', name: 'Basics', count: 5, questions: [
      { q: 'Who wrote it?', answer: 'Vivaldi', wrong: ['Bach', 'Handel'] },
      { type: 'truefalse', q: 'Mozart was Austrian.', answer: true },
      { type: 'year', q: 'Bach was born in?', year: 1685 },
      { type: 'tap', q: 'Tap Vienna', place: 'vienna' },
      { type: 'tap', q: 'Tap Poland', country: 'POL' },
      { type: 'order', q: 'Order', things: [{ text: 'A', value: 1 }, { text: 'B', value: 2 }, { text: 'C', value: 3 }] },
      { type: 'tap', q: 'Where did Apollo 11 land?', world: 'moon', at: [23.47, 0.67] },
    ] },
    { id: 'q2', name: 'Made from items', count: 8, generate: [{ ask: 'by', from: { cat: 'work' } }, { ask: 'era', from: { cat: 'person' } }, { ask: 'where', from: { cat: 'person' }, count: 1 }, { ask: 'order', from: { cat: 'person' }, count: 1 }, { ask: 'fact:movements', from: { cat: 'work' }, count: 1 }] },
  ],
  fills: [{ id: 'homes', name: 'Homelands', targets: [{ country: 'DEU', item: 'bach', clues: ['Leipzig', 'Thuringia'] }, { country: 'POL', name: 'Chopin' }] }],
  decks: [{ id: 'd1', name: 'Works', generate: { ask: 'by', from: { cat: 'work' } } }],
  tours: [{ id: 't1', name: 'Trip', music: '@aria', stops: [{ title: 'Vienna', text: 'Music city.', place: 'vienna' }, { title: 'The Moon', text: 'Up there.', world: 'moon', at: [23.47, 0.67], zoom: 4 }, { title: 'Sky', text: 'Orion.', sky: { target: 'Ori' } }] }],
  stories: [{ id: 's1', name: 'A story', start: '1700', end: '1800', sides: [{ id: 'a', name: 'Austria', color: '#e03131' }], steps: [{ date: '1750', title: 'Then', text: 'Words.', areas: { a: ['AUT', { circle: { at: [16, 48], km: 200 } }] }, show: ['bach'] }] }],
  filters: [{ id: 'f1', name: 'Homes', type: 'points', items: { cat: 'person' } }, { id: 'f2', name: 'Count', type: 'countries', values: { DEU: 2, AUT: 1 } }],
  dailies: [{ id: 'day', name: 'Daily', count: 4 }],
  achievements: [
    { id: 'a1', name: 'First', icon: '🎵', how: 'Finish a quiz', when: { quiz: 'any' } },
    { id: 'a2', name: 'Perfect', icon: '🏆', how: 'All right', when: { quiz: 'q1', perfect: true } },
    { id: 'a3', name: 'Regular', icon: '🔁', how: 'Play', when: { plays: 1 }, tiers: [1, 3, 10] },
    { id: 'a4', name: 'Space', icon: '🚀', how: 'Visit', when: { worlds: ['moon'] } },
    { id: 'a5', name: 'All', icon: '👑', how: 'Everything', when: { achievements: ['a1', 'a4'] } },
    { id: 'a6', name: 'Homes', icon: '🗺️', how: 'Fill', when: { fill: 'homes' } },
  ],
};
let r = V.checkPack(good, ctx);
check(r.ok, `a good pack passes (${r.errors.map((e) => `${e.path}: ${e.msg}`).join('; ') || 'no errors'})`);
check(r.counts.items === 9 && r.counts.quizzes === 2 && r.counts.questions === 7, 'counts what it has');

// ---- mistakes, each found where it is
const bad = (f) => { const p = structuredClone(good); f(p); return V.checkPack(p, ctx); };
check(has(bad((p) => { delete p.mundora; }), 'mundora'), 'missing "mundora"');
check(has(bad((p) => { p.mundora = 9; }), 'mundora', 'Update Mundora'), 'a newer format asks for an update');
check(has(bad((p) => { p.id = 'Bad Id'; }), 'id'), 'a bad pack id');
check(has(bad((p) => { p.version = 'one'; }), 'version'), 'a bad version');
check(has(bad((p) => { p.items[0].at = [51.34, 212.37]; }), 'items[0].at', 'latitude, longitude'), 'a point out of range says it may be swapped');
check(has(bad((p) => { p.items[0].country = 'GER'; }), 'items[0].country', 'Unknown country'), 'an unknown country code');
check(has(bad((p) => { p.items[0].country = 'de'; }), 'items[0].country', 'alpha-3'), 'a country not in alpha-3 capitals');
check(has(bad((p) => { p.places[1].world = 'pandora'; }), 'places[1].world', 'Unknown world'), 'an unknown world');
check(has(bad((p) => { p.items.push({ ...p.items[0] }); }), 'items[9].id', 'twice'), 'a repeated id');
check(has(bad((p) => { p.quizzes[0].questions[0].wrong = []; }), 'questions[0].wrong'), 'a choice with no wrong answers');
check(has(bad((p) => { p.quizzes[0].questions[3] = { type: 'tap', q: 'Tap' }; }), 'questions[3]', 'needs "at"'), 'a tap question with nowhere');
check(has(bad((p) => { p.quizzes[0].questions[5].things[1].value = 1; }), 'questions[5].things', 'same value'), 'an order with two equal values');
check(has(bad((p) => { p.quizzes[0].questions[1].type = 'essay'; }), 'questions[1].type'), 'an unknown question type');
check(has(bad((p) => { p.quizzes[1].generate[0].from = { cat: 'nothing' }; }), 'generate[0].from.cat'), 'a generator from an unknown category');
check(has(bad((p) => { p.quizzes[1].generate[0].from = { ids: ['w1'] }; }), 'generate[0]', 'needs at least'), 'a generator with too few items');
check(has(bad((p) => { p.quizzes.push({ id: 'empty', name: 'Empty' }); }), 'quizzes[2]', '"questions" or "generate"'), 'a quiz with nothing to ask');
check(has(bad((p) => { p.items[5].audio = '@nothing'; }), 'items[5].audio', 'No media'), 'a missing named media');
check(has(bad((p) => { p.items[5].img = 'http://example.org/x.jpg'; }), 'items[5].img', 'https'), 'an http address');
check(has(bad((p) => { p.items[5].audio = 'media/x.jpg'; }), 'items[5].audio', 'picture'), 'a picture where a sound goes');
check(has(V.checkPack({ ...good, items: [...good.items.slice(0, 5), { ...good.items[5], audio: 'media/aria.mp3' }, ...good.items.slice(6)] }, { countries, files: new Set(['media/other.mp3']) }), 'items[5].audio', 'no file'), 'a file missing from the zip');
check(has(bad((p) => { p.stories[0].steps[0].areas = { b: 'AUT' }; }), 'areas.b', 'No side'), 'a story area for an unknown side');
check(has(bad((p) => { p.stories[0].steps[0].show = ['w2']; }), 'show[0]', 'no "at"'), 'a story pin for an item with no place');
check(has(bad((p) => { p.filters[1].values = { DEU: 2, AUT: 'x' }; }), 'filters[1].values'), 'a countries filter mixing numbers and categories');
check(has(bad((p) => { p.filters[0] = { id: 'f1', name: 'X', type: 'points' }; }), 'filters[0]', '"points" or "items"'), 'a points filter with no points');
check(has(bad((p) => { p.tours[0].stops[2].sky = { target: 'Ori', fov: 500 }; }), 'stops[2].sky.fov'), 'a sky view out of range');
check(has(bad((p) => { p.tours[0].stops[0].solar = { date: '1977-09-05' }; p.tours[0].stops[0].sky = { target: 'Ori' }; }), 'stops[0]', 'One of solar'), 'a stop with two kinds of view');
check(has(bad((p) => { p.achievements[0].when = { quiz: 'nope' }; }), 'achievements[0].when.quiz'), 'an achievement on an unknown quiz');
check(has(bad((p) => { p.achievements[1].tiers = [1, 2]; }), 'achievements[1].tiers', 'counts'), 'tiers on a condition that does not count');
check(has(bad((p) => { p.achievements[2].tiers = [5, 3]; }), 'achievements[2].tiers'), 'tiers that do not grow');
check(has(bad((p) => { p.achievements[0].when = { banana: 1 }; }), 'achievements[0].when', 'Unknown condition'), 'an unknown condition');
check(has(bad((p) => { p.dailies[0].quizzes = ['nope']; }), 'dailies[0].quizzes[0]'), 'a daily from an unknown quiz');
check(!V.checkPack([], ctx).ok && !V.checkPack('x', ctx).ok, 'a pack that is not an object');
check(V.checkPack({ mundora: 1, id: 'aa', version: '1', name: 'A' }, ctx).warnings.length > 0, 'an empty pack installs with a warning');

// ---- rounds
const words = { tr: (t) => (t == null ? '' : typeof t === 'string' ? t : t.en ?? Object.values(t)[0]), country: (c) => `<${c}>`, year: (y) => String(y), yes: 'True', no: 'False', ask: (a, s) => `${a}/${s} {name}`, earliest: 'E', latest: 'L' };
const rand = Q.seeded(42);
const r1 = Q.quizRound(good, good.quizzes[0], words, rand);
check(r1.length === 5, `a round has its count (${r1.length})`);
check(r1.filter((x) => x.kind === 'choice').every((x) => x.options.includes(x.answer)), 'every choice has its answer among the options');
const all1 = Q.quizRound(good, { ...good.quizzes[0], count: 20 }, words, Q.seeded(1));
check(all1.length === 7, 'a round asks no more than there is');
const moonTap = all1.find((x) => x.tap?.world === 'moon');
check(moonTap && Math.abs(moonTap.tap.km - Math.round(500 * 1737.4 / 6371)) <= 1, `a tap on the Moon is as near as 500 km on the Earth (${moonTap?.tap.km} km)`);
check(all1.find((x) => x.tap?.country === 'POL')?.tap.label === '<POL>', 'a country tap names the country');
const given = Q.quizRound(good, { ...good.quizzes[0], count: 7, order: 'given' }, words, Q.seeded(3));
check(given.map((x) => x.q).join('|') === good.quizzes[0].questions.map((x) => x.q).join('|'), 'order "given" keeps the questions in order');
const r2 = Q.quizRound(good, good.quizzes[1], words, Q.seeded(7));
check(r2.length === 8, `a generated round has its count (${r2.length})`);
const byQ = r2.filter((x) => x.q.startsWith('by/'));
check(byQ.length > 0 && byQ.every((x) => { const it = good.items.find((i) => i.id === x.item); return x.answer === good.items.find((i) => i.id === it.by).name; }), 'who made it: the answer is the maker');
const eraQ = r2.filter((x) => x.q.startsWith('era/'));
check(eraQ.every((x) => { const it = good.items.find((i) => i.id === x.item); const y = parseInt(it.date, 10); const e = good.eras.find((e) => y >= e.start && y < e.end); return x.answer === e.name; }), 'which era: by the date');
const ord = r2.find((x) => x.kind === 'order');
check(!!ord && ord.things.length === 4 && new Set(ord.things.map((t) => t.value)).size === 4, 'put in order: four things, four dates');
const fact = r2.find((x) => x.q.startsWith('fact/'));
check(!!fact && fact.options.length === 2, 'which has more: two to choose from');
const audioQ = Q.generated(good, { ask: 'name', from: { cat: 'work', has: ['audio'] }, show: 'audio' }, 5, words, Q.seeded(2));
check(audioQ.every((x) => x.audio === '@aria'), 'a sound question plays the item’s sound');
const d1 = Q.dailyRound(good, good.dailies[0], '2026-11-28', words).map((x) => x.q).join('|');
const d2 = Q.dailyRound(good, good.dailies[0], '2026-11-28', words).map((x) => x.q).join('|');
check(d1 === d2 && Q.dailyRound(good, good.dailies[0], '2026-11-28', words).length === 4, 'a daily is the same for everyone on a day, of its count');

// ---- achievements
let got = P.record(good, { kind: 'quiz', id: 'q1', score: 3, n: 5 });
check(got.some((x) => x.a.id === 'a1') && got.some((x) => x.a.id === 'a3' && x.tier === 1), 'a quiz round earns "any quiz" and the first tier');
check(!got.some((x) => x.a.id === 'a2'), 'not perfect, not "all right"');
got = P.record(good, { kind: 'world', id: 'moon' });
check(got.some((x) => x.a.id === 'a4') && got.some((x) => x.a.id === 'a5'), 'a world visited, and the one for both');
P.record(good, { kind: 'fill', id: 'homes', country: 'DEU', stars: 2 });
got = P.record(good, { kind: 'fill', id: 'homes', country: 'POL', stars: 3 });
check(got.some((x) => x.a.id === 'a6'), 'every country of a set found');
got = P.record(good, { kind: 'quiz', id: 'q1', score: 5, n: 5 });
check(got.some((x) => x.a.id === 'a2'), 'a perfect round');
P.record(good, { kind: 'tour', id: 't1' });
check(Object.keys(P.packProgress('test-pack').badges).includes('a3#2'), 'the second tier at three plays');
check(P.measure(good, { tours: 'all' }).have === 1 && P.measure(good, { tours: 'all' }).goal === 1, 'every tour followed');

// ---- zips
const enc = new TextEncoder();
const zip = await Z.writeZip([{ path: 'addon.json', blob: new Blob([JSON.stringify(good)]) }, { path: 'media/a b.txt', blob: new Blob([enc.encode('ünïcödé')]) }]);
const back = await Z.readZip(zip);
check(back.length === 2 && JSON.parse(await back[0].blob.text()).id === 'test-pack' && (await back[1].blob.text()) === 'ünïcödé', 'a zip written and read back');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'addon-'));
fs.mkdirSync(path.join(tmp, 'pack/media'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'pack/addon.json'), JSON.stringify(good));
fs.writeFileSync(path.join(tmp, 'pack/media/tone.txt'), 'x'.repeat(5000));
execFileSync('zip', ['-qr', path.join(tmp, 'p.zip'), 'pack'], { cwd: tmp });
const z2 = await Z.readZip(new Blob([fs.readFileSync(path.join(tmp, 'p.zip'))]));
check(z2.some((f) => f.path === 'pack/addon.json') && (await z2.find((f) => f.path === 'pack/media/tone.txt').blob.text()) === 'x'.repeat(5000), 'a zip made by the zip tool (deflated, in a folder)');
fs.rmSync(tmp, { recursive: true });

// ---- music, groups and listening questions (v0.59.0)
const listen = { type: 'listen', q: 'Which one is Baroque?', answer: { text: 'Goldberg', audio: '@aria' }, wrong: [{ text: 'Other', audio: { src: '@aria', start: 30, end: 50 } }] };
const v59 = bad((p) => {
  p.quizzes[0].questions.push(listen); p.quizzes[0].music = ['@aria']; p.quizzes[0].volume = 0.3; p.quizzes[0].group = { en: 'Basics', es: 'Básico' };
  p.fills[0].music = '@aria'; p.decks[0].music = '@aria'; p.decks[0].group = { en: 'Works', es: 'Obras' }; p.dailies[0].music = '@aria';
  p.tours[0].group = { en: 'Trips', es: 'Viajes' }; p.tours[0].quiz = 'q1'; p.stories[0].group = { en: 'Lives', es: 'Vidas' };
});
check(v59.ok, `music, groups and a listening question pass (${v59.errors.map((e) => `${e.path}: ${e.msg}`).join('; ') || 'no errors'})`);
check(has(bad((p) => { p.quizzes[0].music = '@nothing'; }), 'quizzes[0].music', 'No media'), 'a quiz’s music must exist');
check(has(bad((p) => { p.fills[0].volume = 2; }), 'fills[0].volume'), 'a volume above 1');
check(has(bad((p) => { p.tours[0].quiz = 'nope'; }), 'tours[0].quiz', 'No quiz'), 'a tour’s quiz must exist');
check(has(bad((p) => { p.quizzes[0].questions.push({ ...listen, wrong: [] }); }), 'wrong', '1 to 3'), 'a listening question with no other sound');
check(has(bad((p) => { p.quizzes[0].questions.push({ ...listen, answer: { text: 'X' } }); }), 'answer.audio', 'Missing audio'), 'a listening choice with no sound');
check(has(bad((p) => { p.quizzes[0].questions.push({ ...listen, wrong: [{ text: 'Goldberg', audio: '@aria' }] }); }), 'wrong', 'own words'), 'a listening question with two sounds of the same words');
const lr = Q.quizRound(good, { id: 'l', name: 'L', count: 1, questions: [listen] }, words, Q.seeded(3));
check(lr.length === 1 && lr[0].kind === 'choice' && lr[0].options.length === 2 && lr[0].answer === 'Goldberg' && lr[0].sounds?.Goldberg === '@aria' && lr[0].sounds?.Other?.start === 30, 'a listening question becomes a choice with a sound for each answer');
// ---- clue by clue (v0.101.0)
const clues = { type: 'clues', q: 'Which traveller?', clues: [{ text: 'Sets off', place: 'vienna' }, { at: [2.35, 48.86], label: 'Paris' }, { text: 'Arrives', at: [-0.13, 51.51], label: 'London' }], answer: 'Mozart', wrong: ['Bach', 'Chopin'] };
const vc = bad((p) => { p.quizzes[0].questions.push(clues); });
check(vc.ok, `a clue-by-clue question passes (${vc.errors.map((e) => `${e.path}: ${e.msg}`).join('; ') || 'no errors'})`);
check(has(bad((p) => { p.quizzes[0].questions.push({ ...clues, clues: clues.clues.slice(0, 1) }); }), 'clues', '2 to 10'), 'one clue only is refused');
check(has(bad((p) => { p.quizzes[0].questions.push({ ...clues, clues: [clues.clues[0], { label: 'Nothing to show' }] }); }), 'clues[1]', 'A clue needs'), 'a clue with nothing to show');
check(has(bad((p) => { p.quizzes[0].questions.push({ ...clues, clues: [clues.clues[0], { place: 'atlantis' }] }); }), 'clues[1].place'), 'a clue at an unknown place');
check(has(bad((p) => { p.quizzes[0].questions.push({ ...clues, wrong: [] }); }), 'wrong'), 'a clue-by-clue question with no other answer');
const cr = Q.quizRound(good, { id: 'c', name: 'C', count: 1, questions: [clues] }, words, Q.seeded(3));
check(cr.length === 1 && cr[0].kind === 'choice' && cr[0].options.length === 3 && cr[0].answer === 'Mozart' && cr[0].seen === 1 && cr[0].clues.length === 3
  && cr[0].clues[0].at?.[0] === 16.37 && cr[0].clues[0].label === 'Vienna' && cr[0].clues[1].label === 'Paris' && cr[0].route === true && cr[0].world === 'earth', 'its clues keep their order, places and names, one on show');
// ---- a story's trail (v0.100.0)
check(bad((p) => { p.stories[0].trail = true; }).ok, 'a story with a trail passes');
check(has(bad((p) => { p.stories[0].trail = 'yes'; }), 'stories[0].trail', 'true or false'), 'a trail is true or false');
check(bad((p) => { p.tours[0].stops[1].world = undefined; p.tours[0].stops[1].zoom = 400; }).ok, 'a camera can come as close as a city (zoom 400)');
check(has(bad((p) => { p.tours[0].stops[1].zoom = 500; }), 'tours[0].stops[1].zoom', ''), 'a zoom past 400 is refused');
const T = await load('src/addons/text.ts');
const gs = T.byGroup([{ id: 1 }, { id: 2, group: 'B' }, { id: 3, group: 'A' }, { id: 4 }, { id: 5, group: 'B' }]);
check(gs.map((g) => `${g.name}:${g.xs.map((x) => x.id).join('')}`).join(' ') === ':14 B:25 A:3', 'lists split by their groups, in the order they first appear');

// ---- Commons addresses
const M = await load('src/addons/media.ts');
const name = 'Goldberg_Variations_01_Aria.ogg';
check(M.md5(name) === crypto.createHash('md5').update(name).digest('hex') && M.md5('ünïcödé') === crypto.createHash('md5').update('ünïcödé').digest('hex'), 'MD5 as Node computes it');
const c = M.commonsFile('Goldberg Variations 01 Aria.ogg');
const h = crypto.createHash('md5').update(name).digest('hex');
check(c.mp3 === `https://upload.wikimedia.org/wikipedia/commons/transcoded/${h[0]}/${h.slice(0, 2)}/${name}/${name}.mp3`, 'a Commons sound’s MP3 copy');

// ---- the JSON Schema (docs/addon.schema.json) takes what the checker takes
let Ajv = null;
try { Ajv = (await import('ajv/dist/2020.js')).default; } catch { /* not installed: skipped */ }
if (Ajv) {
  const ajv = new Ajv({ allErrors: true, strict: false, logger: false });
  const validate = ajv.compile(JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/addon.schema.json'), 'utf8')));
  check(validate(good), `the schema takes a good pack (${JSON.stringify(validate.errors?.slice(0, 2) ?? '')})`);
  check(!validate({ ...good, items: [{ id: 'x', name: 'X', at: [10, 100] }] }), 'the schema refuses a latitude out of range');
}

// ---- the sample pack
const sample = path.join(ROOT, 'public/data/addons/sample.zip');
if (fs.existsSync(sample)) {
  const entries = await Z.readZip(new Blob([fs.readFileSync(sample)]));
  const main = entries.find((f) => f.path === 'addon.json');
  const files = new Set(entries.filter((f) => f !== main).map((f) => f.path));
  const sr = V.checkPack(JSON.parse(await main.blob.text()), { countries, files });
  check(sr.ok, `the sample pack installs (${sr.errors.slice(0, 3).map((e) => `${e.path}: ${e.msg}`).join('; ') || `${sr.warnings.length} warnings`})`);
} else check(false, 'the sample pack is in public/data/addons/sample.zip');

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
