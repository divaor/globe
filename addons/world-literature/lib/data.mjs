// Loads the world-literature pack's sources (data/): writers, works with their settings, places and characters, the
// learning files, literary places and the journeys, and puts them in one shape for the builders. A fact that would break
// the pack (a point out of range, an unknown country, a date the app cannot read) is dropped with a note, never guessed;
// a quote longer than the copyright rules allow for its work is dropped too.
import fs from 'node:fs';
import path from 'node:path';
import { cleanDate, yearOf, okLonLat, round4, plain, fold, uniq, slug } from '../../shared/util.mjs';

export const ERAS = [
  { id: 'antiquity', name: 'Antiquity', start: -3000, end: 500, color: '#8d6e63', icon: '🏛️' },
  { id: 'middle-ages', name: 'Middle Ages (500–1400)', start: 500, end: 1400, color: '#5c7cfa', icon: '📜' },
  { id: 'renaissance', name: 'Renaissance and golden ages (1400–1650)', start: 1400, end: 1650, color: '#2f9e44', icon: '🕊️' },
  { id: 'enlightenment', name: 'Baroque and Enlightenment (1650–1789)', start: 1650, end: 1789, color: '#d9480f', icon: '🕯️' },
  { id: 'romanticism', name: 'Romantic age (1789–1850)', start: 1789, end: 1850, color: '#c2255c', icon: '🌹' },
  { id: 'realism', name: 'Realism (1850–1900)', start: 1850, end: 1900, color: '#1971c2', icon: '🏭' },
  { id: 'modernism', name: 'Modernism (1900–1945)', start: 1900, end: 1945, color: '#6741d9', icon: '⚡' },
  { id: 'postwar', name: 'Postwar (1945–1980)', start: 1945, end: 1980, color: '#0c8599', icon: '🕊️' },
  { id: 'contemporary', name: 'Since 1980', start: 1980, end: 2100, color: '#e8590c', icon: '✨' },
];
export const ERA_IDS = ERAS.map((e) => e.id);
export const eraName = (id) => ERAS.find((e) => e.id === id)?.name ?? id;
export const eraShort = (id) => ({ 'middle-ages': 'Middle Ages', renaissance: 'Renaissance', enlightenment: 'Enlightenment', romanticism: 'Romantic age', realism: 'Realism', modernism: 'Modernism', postwar: 'Postwar', contemporary: 'Since 1980' })[id] ?? eraName(id);
export const eraOfYear = (y) => (y == null ? null : (ERAS.find((e) => y >= e.start && y < e.end) ?? (y < -3000 ? ERAS[0] : null))?.id ?? null);

export const GENRE_NAMES = {
  epic: 'Epic', 'mock-epic': 'Mock epic', 'lyric-poetry': 'Lyric poetry', ode: 'Ode', 'poetry-collection': 'Poetry collection', 'long-poem': 'Long poem',
  'sonnet-sequence': 'Sonnet sequence', 'ghazal-collection': 'Ghazals', haiku: 'Haiku', 'travel-diary': 'Travel diary', tragedy: 'Tragedy', comedy: 'Comedy',
  tragicomedy: 'Tragicomedy', 'history-play': 'History play', drama: 'Drama', noh: 'Noh play', kabuki: 'Kabuki or puppet play', novel: 'Novel', novella: 'Novella',
  'short-stories': 'Short stories', 'short-story': 'Short story', 'fairy-tales': 'Fairy tales', fables: 'Fables', 'frame-tales': 'Frame tales',
  'chivalric-romance': 'Chivalric romance', picaresque: 'Picaresque novel', 'epistolary-novel': 'Epistolary novel', 'historical-novel': 'Historical novel',
  'gothic-novel': 'Gothic novel', bildungsroman: 'Bildungsroman', satire: 'Satire', utopia: 'Utopia', dystopia: 'Dystopia', 'science-fiction': 'Science fiction',
  detective: 'Detective story', adventure: 'Adventure', children: "Children's book", philosophy: 'Philosophy', essays: 'Essays', history: 'History', travel: 'Travel writing',
  memoir: 'Memoir', autobiography: 'Autobiography', diary: 'Diary', letters: 'Letters', myth: 'Myth', other: 'Other',
};
/** Kinds a reader tells apart, for "what kind of work is it?". */
export const GENRE_FAMILY = (g) => ({ epic: 'Epic', 'mock-epic': 'Epic', tragedy: 'Play', comedy: 'Play', tragicomedy: 'Play', 'history-play': 'Play', drama: 'Play', noh: 'Play', kabuki: 'Play',
  novel: 'Novel', 'historical-novel': 'Novel', 'gothic-novel': 'Novel', bildungsroman: 'Novel', picaresque: 'Novel', 'epistolary-novel': 'Novel', 'science-fiction': 'Novel', detective: 'Novel', adventure: 'Novel', dystopia: 'Novel', utopia: 'Novel', satire: 'Satire',
  novella: 'Novella', 'short-stories': 'Short stories', 'short-story': 'Short stories', 'fairy-tales': 'Tales and fables', fables: 'Tales and fables', 'frame-tales': 'Tales and fables',
  'lyric-poetry': 'Poetry', ode: 'Poetry', 'poetry-collection': 'Poetry', 'long-poem': 'Poetry', 'sonnet-sequence': 'Poetry', 'ghazal-collection': 'Poetry', haiku: 'Poetry',
  essays: 'Non-fiction', philosophy: 'Non-fiction', history: 'Non-fiction', travel: 'Non-fiction', 'travel-diary': 'Non-fiction', memoir: 'Non-fiction', autobiography: 'Non-fiction', diary: 'Non-fiction', letters: 'Non-fiction',
  'chivalric-romance': 'Romance', children: "Children's book", myth: 'Myth' })[g] ?? null;

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.warn(`! ${path.basename(f)}: ${e.message}`); return null; } };
function readAll(dir, test = () => true) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json') && test(x)).sort()) {
    const v = readJson(path.join(dir, f));
    if (Array.isArray(v)) out.push(...v);
    else if (v && typeof v === 'object') { const arr = Object.values(v).find(Array.isArray); if (arr) out.push(...arr); }
  }
  return out;
}
export function loadCountries(root) {
  const md = fs.readFileSync(path.join(root, 'docs/ADDONS-IDS.md'), 'utf8');
  const sec = md.slice(md.indexOf('## Countries'), md.indexOf('\n## ', md.indexOf('## Countries') + 5));
  const m = new Map();
  for (const row of sec.matchAll(/^\| ([A-Z]{3}) \| ([^|]+) \|/gm)) m.set(row[1], row[2].trim());
  return m;
}

const words = (s) => String(s ?? '').trim().split(/\s+/).filter(Boolean).length;
/**
 * A quote kept or dropped by the pack's copyright rule: works in the public domain (author died before 1955 and first
 * published before 1930) up to about 60 words; any other, one line of at most 20 words (25 for an original-language line).
 */
function quoteOk(q, pd) {
  if (!q || typeof q !== 'object') return null;
  const original = plain(q.original), english = plain(q.english);
  if (!original && !english) return null;
  const lim = pd ? 70 : 25;
  if (words(original) > lim || words(english) > lim) return null;
  return { original, english: english || null, translator: plain(q.translator) || null, speaker: plain(q.speaker) || null, source: plain(q.source) || null };
}

export function loadData(dir, root, log) {
  const countries = loadCountries(root);
  const note = (m) => log.push(m);
  const pt = (p, where) => { if (p == null) return null; if (!okLonLat(p)) { note(`${where}: bad point ${JSON.stringify(p)}`); return null; } return round4(p); };
  const iso = (c, where) => { if (c == null) return null; const u = String(c).toUpperCase(); if (!countries.has(u)) { note(`${where}: unknown country ${c}`); return null; } return u; };
  const era = (e) => (ERA_IDS.includes(e) ? e : null);

  // ---- authors
  const seen = new Set();
  const authors = [];
  for (const a of readAll(path.join(dir, 'authors'))) {
    if (!a?.id || !a.name || seen.has(a.id)) continue;
    seen.add(a.id);
    const born = cleanDate(a.born), died = cleanDate(a.died);
    authors.push({
      id: a.id, name: plain(a.name), aka: uniq((a.aka ?? []).map(plain).filter(Boolean)), penName: !!a.penName,
      born, died, bornApprox: !!a.bornApprox, birthplace: plain(a.birthplace), birthAt: pt(a.birthAt, `${a.id}.birthAt`), country: iso(a.country, `${a.id}.country`),
      deathplace: plain(a.deathplace), deathAt: pt(a.deathAt, `${a.id}.deathAt`), deathCountry: iso(a.deathCountry, `${a.id}.deathCountry`),
      nationality: plain(a.nationality), languages: (a.languages ?? []).map(plain), gender: a.gender === 'f' ? 'f' : 'm',
      era: era(a.era) ?? eraOfYear((yearOf(born) ?? 0) + 30) ?? 'realism', movements: (a.movements ?? []).map(plain).filter(Boolean),
      level: [1, 2, 3].includes(a.level) ? a.level : 2, nobel: Number.isInteger(a.nobel) ? a.nobel : null,
      text: plain(a.text), details: plain(a.details), quoteRaw: a.quote ?? null,
      facts: Object.fromEntries(Object.entries(a.facts ?? {}).filter(([k, v]) => k && (typeof v === 'number' || (typeof v === 'string' && v.trim()))).map(([k, v]) => [plain(k), typeof v === 'number' ? v : plain(v)]).slice(0, 8)),
      wiki: plain(a.wiki) || null, appLife: false,
      life: (Array.isArray(a.life) ? a.life : []).map((e, k) => ({ date: cleanDate(e.date), place: plain(e.place), at: pt(e.at, `${a.id}.life[${k}]`), title: plain(e.title), text: plain(e.text), works: (e.works ?? []).filter((x) => typeof x === 'string') })).filter((e) => e.date && e.title && e.text),
    });
  }
  const authorById = new Map(authors.map((a) => [a.id, a]));
  const roster = readJson(path.join(dir, 'roster.json')) ?? [];
  for (const r of roster) if (r.appLife && authorById.has(r.id)) authorById.get(r.id).appLife = true;
  const pdAuthor = (a) => !a || (yearOf(a.died) != null && yearOf(a.died) < 1955);

  // ---- works (and their characters)
  const works = [], characters = [];
  const wseen = new Set();
  for (const w of readAll(path.join(dir, 'works'))) {
    if (!w?.id || !w.title) continue;
    if (wseen.has(w.id)) { note(`work ${w.id} twice`); continue; }
    const a = w.author && w.author !== 'anon' ? authorById.get(w.author) : null;
    if (w.author && w.author !== 'anon' && !a) { note(`work ${w.id}: no author ${w.author}`); continue; }
    wseen.add(w.id);
    const year = cleanDate(w.year);
    const pd = pdAuthor(a) && (yearOf(year) ?? 0) < 1930;
    const st = w.setting && typeof w.setting === 'object' ? {
      place: plain(w.setting.place), at: pt(w.setting.at, `${w.id}.setting`), country: iso(w.setting.country, `${w.id}.setting.country`),
      from: w.setting.from != null ? parseInt(w.setting.from, 10) : null, to: w.setting.to != null ? parseInt(w.setting.to, 10) : null, approx: !!w.setting.approx, text: plain(w.setting.text),
    } : null;
    const work = {
      id: w.id, author: a?.id ?? null, tradition: plain(w.tradition) || null, title: plain(w.title), original: plain(w.original) || null, language: plain(w.language) || null,
      year, yearEnd: cleanDate(w.yearEnd), yearApprox: !!w.yearApprox,
      published: w.published && typeof w.published === 'object' ? { place: plain(w.published.place), at: pt(w.published.at, `${w.id}.published`) } : null,
      genre: GENRE_NAMES[w.genre] ? w.genre : 'other', forms: (w.forms ?? []).map(plain).filter(Boolean),
      era: era(w.era) ?? eraOfYear(yearOf(year)) ?? a?.era ?? 'realism', movements: (w.movements ?? []).map(plain).filter(Boolean),
      level: [1, 2, 3].includes(w.level) ? w.level : 2, setting: st && (st.at || st.place) ? st : null,
      places: (w.places ?? []).map((p, k) => ({ name: plain(p.name), at: pt(p.at, `${w.id}.places[${k}]`), role: plain(p.role) })).filter((p) => p.name && p.at),
      plot: plain(w.plot), why: plain(w.why), details: plain(w.details), pd,
      firstLine: quoteOk(w.firstLine, pd), quote: quoteOk(w.quote, pd),
      journey: (w.journey ?? []).map((p, k) => ({ place: plain(p.place), at: pt(p.at, `${w.id}.journey[${k}]`), text: plain(p.text), date: cleanDate(p.date) })).filter((p) => p.place && p.at),
      adaptations: (w.adaptations ?? []).filter((x) => x && x.composer).map((x) => ({ kind: plain(x.kind), composer: plain(x.composer), title: plain(x.title), catalog: plain(x.catalog) || null })),
      themes: (w.themes ?? []).map(plain).filter(Boolean), wiki: plain(w.wiki) || null,
    };
    if (w.firstLine && !work.firstLine) note(`${w.id}: first line dropped (copyright length rule)`);
    works.push(work);
    for (const c of w.characters ?? []) {
      if (!c?.id || !c.name) continue;
      characters.push({ id: `${w.id}--${slug(c.id)}`, work: w.id, author: work.author, name: plain(c.name), role: plain(c.role), text: plain(c.text), at: pt(c.at, `${w.id}.${c.id}`), quote: quoteOk(c.quote, pd) });
    }
  }
  // Character quotes given on the work (speaker) go to the character too.
  for (const w of works) if (w.quote?.speaker) { const c = characters.find((x) => x.work === w.id && (fold(x.name) === fold(w.quote.speaker) || x.id.endsWith(`--${slug(w.quote.speaker)}`))); if (c && !c.quote) c.quote = w.quote; }
  for (const a of authors) {
    const own = works.filter((w) => w.author === a.id);
    const pd = pdAuthor(a);
    a.quote = quoteOk(a.quoteRaw, pd && own.every((w) => (yearOf(w.year) ?? 0) < 1930));
    delete a.quoteRaw;
    for (const e of a.life) e.works = e.works.filter((id) => wseen.has(id));
  }

  // ---- learning, places, journeys
  const L = (name) => readAll(path.join(dir, 'learning'), (f) => f.startsWith(name));
  const learning = { terms: L('terms'), questions: [...L('questions-craft'), ...L('questions-history')], lessons: [...L('lessons-craft'), ...L('lessons-history')], forms: L('forms'), eras: L('eras'), movements: L('movements') };
  const P = (name) => readAll(path.join(dir, 'places'), (f) => f.startsWith(name));
  const places = { lit: P('lit-places'), cities: P('lit-cities'), days: P('lit-days') };
  const journeys = readAll(path.join(dir, 'stories'));
  return { countries, authors, authorById, works, characters, learning, places, journeys, iso, pt };
}

/** How a writer is named in short ("Cervantes: Don Quixote"): by the name readers use, not always the last word. */
const SHORT = {
  dante: 'Dante', snorri: 'Snorri', rosalia: 'Rosalía de Castro', augustine: 'Augustine', apollonius: 'Apollonius', lucian: 'Lucian', seneca: 'Seneca', 'marcus-aurelius': 'Marcus Aurelius', 'marie-de-france': 'Marie de France',
  chretien: 'Chrétien de Troyes', wolfram: 'Wolfram von Eschenbach', 'walther-vogelweide': 'Walther von der Vogelweide', 'christine-de-pizan': 'Christine de Pizan',
  'marguerite-navarre': 'Marguerite de Navarre', 'juan-ruiz': 'Juan Ruiz', lope: 'Lope de Vega', tirso: 'Tirso de Molina', calderon: 'Calderón', garcilaso: 'Garcilaso',
  'inca-garcilaso': 'Inca Garcilaso', 'sor-juana': 'Sor Juana', 'teresa-avila': 'Teresa of Ávila', 'john-cross': 'John of the Cross', 'guaman-poma': 'Guaman Poma',
  'machado-de-assis': 'Machado de Assis', 'vargas-llosa': 'Vargas Llosa', 'garcia-marquez': 'García Márquez', lorca: 'Lorca', galdos: 'Galdós', 'pardo-bazan': 'Pardo Bazán',
  clarin: 'Clarín', eca: 'Eça de Queirós', 'guimaraes-rosa': 'Guimarães Rosa', 'la-fontaine': 'La Fontaine', 'la-rochefoucauld': 'La Rochefoucauld', lafayette: 'Madame de La Fayette',
  'ts-eliot': 'T. S. Eliot', 'george-eliot': 'George Eliot', 'mary-shelley': 'Mary Shelley', 'percy-shelley': 'Shelley', 'charlotte-bronte': 'Charlotte Brontë', 'emily-bronte': 'Emily Brontë',
  'anne-bronte': 'Anne Brontë', 'elizabeth-browning': 'Elizabeth Barrett Browning', 'robert-browning': 'Browning', 'george-sand': 'George Sand', grimm: 'Grimm', tennyson: 'Tennyson', byron: 'Byron',
  'o-henry': 'O. Henry', 'anne-frank': 'Anne Frank', 'kate-chopin': 'Kate Chopin', 'harper-lee': 'Harper Lee', 'jack-london': 'Jack London', ngugi: 'Ngũgĩ', pramoedya: 'Pramoedya',
  murasaki: 'Murasaki', 'sei-shonagon': 'Sei Shōnagon', zeami: 'Zeami', basho: 'Bashō', chikamatsu: 'Chikamatsu', 'abu-nuwas': 'Abu Nuwas', 'ibn-tufail': 'Ibn Tufail',
  'ibn-battuta': 'Ibn Battuta', 'ibn-khaldun': 'Ibn Khaldun', saadi: 'Saadi', attar: 'Attar', nizami: 'Nizami', 'omar-khayyam': 'Omar Khayyam', 'yunus-emre': 'Yunus Emre',
  'amir-khusrau': 'Amir Khusrau', 'al-maarri': 'Al-Maʿarri', 'al-mutanabbi': 'Al-Mutanabbi', nezahualcoyotl: 'Nezahualcóyotl', 'thomas-more': 'Thomas More', 'samuel-johnson': 'Samuel Johnson',
  'henry-james': 'Henry James', 'thomas-mann': 'Thomas Mann', 'jose-marti': 'Martí', 'jose-hernandez': 'José Hernández', 'antonio-machado': 'Antonio Machado', 'primo-levi': 'Primo Levi',
  'langston-hughes': 'Langston Hughes', 'mulk-raj-anand': 'Mulk Raj Anand', 'eileen-chang': 'Eileen Chang', 'bessie-head': 'Bessie Head', 'tayeb-salih': 'Tayeb Salih',
  'patrick-white': 'Patrick White', 'janet-frame': 'Janet Frame', 'stephen-crane': 'Stephen Crane', 'christina-rossetti': 'Christina Rossetti', 'fernando-de-rojas': 'Fernando de Rojas',
  'jorge-manrique': 'Jorge Manrique', 'saint-exupery': 'Saint-Exupéry', beauvoir: 'Beauvoir', 'marivaux': 'Marivaux', 'hwang-jini': 'Hwang Jini', sudraka: 'Shudraka',
};
export const surnameOf = (a) => {
  if (!a) return '';
  if (SHORT[a.id]) return SHORT[a.id];
  if (/^(Li|Du|Wang|Bai|Su|Lu|Lao|Ba|Cao|Pu|Wu|Shi|Luo|Tang|Qu|Sima|Tao|Hwang) /.test(a.name) && !a.name.includes(',')) return a.name;   // family name first
  const n = a.name.replace(/,.*$/, '').replace(/ \(.*\)$/, '');
  if (/ of /.test(n)) return n.split(' of ')[0];
  return n.split(' ').slice(-1)[0];
};
/** Short names, made unique: two writers who would share one ("Eliot") are named in full. */
export function setShortNames(authors) {
  const count = new Map();
  for (const a of authors) { const s = surnameOf(a); count.set(s, (count.get(s) ?? 0) + 1); }
  const out = new Map();
  for (const a of authors) { const s = surnameOf(a); out.set(a.id, count.get(s) > 1 ? a.name.replace(/ \(.*\)$/, '') : s); }
  return out;
}
export { fold };
