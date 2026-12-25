// Loads the classical-music pack's sources (data/): composers, works, learning, places, stories and the checked
// recordings, and puts them in one shape for the builders. Every fact that would break the pack (a point out of range,
// an unknown country, a date the app cannot read) is dropped here with a note, never guessed.
import fs from 'node:fs';
import path from 'node:path';
import { cleanDate, yearOf, okLonLat, round4, plain, fold, uniq } from './util.mjs';

export const ERAS = [
  { id: 'medieval', name: 'Medieval', start: 500, end: 1400, color: '#8d6e63', icon: '📜' },
  { id: 'renaissance', name: 'Renaissance', start: 1400, end: 1600, color: '#2f9e44', icon: '🕊️' },
  { id: 'baroque', name: 'Baroque', start: 1600, end: 1750, color: '#d9480f', icon: '🎻' },
  { id: 'classical', name: 'Classical', start: 1750, end: 1820, color: '#1971c2', icon: '🎹' },
  { id: 'romantic', name: 'Romantic', start: 1820, end: 1900, color: '#c2255c', icon: '🌹' },
  { id: 'modern', name: 'Modern (1900–1945)', start: 1900, end: 1945, color: '#6741d9', icon: '⚡' },
  { id: 'postwar', name: 'Postwar avant-garde (1945–1975)', start: 1945, end: 1975, color: '#0c8599', icon: '🎛️' },
  { id: 'contemporary', name: 'Contemporary (1975–)', start: 1975, end: 2100, color: '#e8590c', icon: '✨' },
];
export const ERA_IDS = ERAS.map((e) => e.id);
export const eraName = (id) => ERAS.find((e) => e.id === id)?.name ?? id;
export const eraShort = (id) => ({ modern: 'Modern', postwar: 'Postwar', contemporary: 'Contemporary' })[id] ?? eraName(id);
/** The era a year falls in (start included, end not). */
export const eraOfYear = (y) => (y == null ? null : (ERAS.find((e) => y >= e.start && y < e.end) ?? (y < 500 ? ERAS[0] : null))?.id ?? null);

export const GENRE_NAMES = {
  chant: 'Chant', organum: 'Organum', conductus: 'Conductus', motet: 'Motet', mass: 'Mass', requiem: 'Requiem', magnificat: 'Magnificat',
  'stabat-mater': 'Stabat Mater', 'te-deum': 'Te Deum', hymn: 'Hymn', chorale: 'Chorale', anthem: 'Anthem', psalm: 'Psalm setting',
  madrigal: 'Madrigal', chanson: 'Chanson', frottola: 'Frottola', villancico: 'Villancico', 'lute-song': 'Lute song', ayre: 'Ayre',
  consort: 'Consort music', canzona: 'Canzona', ricercar: 'Ricercar', toccata: 'Toccata', fantasia: 'Fantasia', prelude: 'Prelude',
  fugue: 'Fugue', 'prelude-fugue': 'Prelude and fugue', 'chorale-prelude': 'Chorale prelude', passacaglia: 'Passacaglia',
  chaconne: 'Chaconne', suite: 'Suite', partita: 'Partita', dance: 'Dance', 'trio-sonata': 'Trio sonata', sonata: 'Sonata',
  'keyboard-sonata': 'Keyboard sonata', 'piano-sonata': 'Piano sonata', 'violin-sonata': 'Violin sonata', 'cello-sonata': 'Cello sonata',
  'flute-sonata': 'Flute sonata', concerto: 'Concerto', 'concerto-grosso': 'Concerto grosso', 'piano-concerto': 'Piano concerto',
  'violin-concerto': 'Violin concerto', 'cello-concerto': 'Cello concerto', 'wind-concerto': 'Wind concerto',
  'sinfonia-concertante': 'Sinfonia concertante', symphony: 'Symphony', overture: 'Overture', 'symphonic-poem': 'Symphonic poem',
  'program-symphony': 'Program symphony', serenade: 'Serenade', divertimento: 'Divertimento', 'string-quartet': 'String quartet',
  'string-quintet': 'String quintet', 'piano-trio': 'Piano trio', 'piano-quartet': 'Piano quartet', 'piano-quintet': 'Piano quintet',
  'wind-quintet': 'Wind quintet', chamber: 'Chamber music', variations: 'Variations', opera: 'Opera', 'opera-seria': 'Opera seria',
  'opera-buffa': 'Opera buffa', 'tragedie-lyrique': 'Tragédie lyrique', singspiel: 'Singspiel', 'grand-opera': 'Grand opera',
  'opera-comique': 'Opéra comique', operetta: 'Operetta', 'music-drama': 'Music drama', zarzuela: 'Zarzuela', 'verismo-opera': 'Verismo opera',
  ballet: 'Ballet', oratorio: 'Oratorio', passion: 'Passion', cantata: 'Cantata', lied: 'Lied (art song)', 'song-cycle': 'Song cycle',
  melodie: 'Mélodie', 'art-song': 'Art song', 'character-piece': 'Character piece', nocturne: 'Nocturne', etude: 'Étude', waltz: 'Waltz',
  mazurka: 'Mazurka', polonaise: 'Polonaise', ballade: 'Ballade', scherzo: 'Scherzo', impromptu: 'Impromptu', rhapsody: 'Rhapsody',
  march: 'March', 'incidental-music': 'Incidental music', 'film-score': 'Film score', electronic: 'Electronic music', choral: 'Choral work',
  'orchestral-suite': 'Orchestral suite', 'organ-symphony': 'Organ symphony', ragtime: 'Ragtime', tango: 'Tango',
  'minimalist-process': 'Minimalist process piece', other: 'Other',
};
/** Genres a listener can tell apart, for "which genre?" questions (families of the GENRES ids). */
export const GENRE_FAMILY = {
  symphony: 'Symphony', 'program-symphony': 'Symphony', 'organ-symphony': 'Organ music',
  concerto: 'Concerto', 'piano-concerto': 'Concerto', 'violin-concerto': 'Concerto', 'cello-concerto': 'Concerto', 'wind-concerto': 'Concerto', 'sinfonia-concertante': 'Concerto', 'concerto-grosso': 'Concerto grosso',
  opera: 'Opera', 'opera-seria': 'Opera', 'opera-buffa': 'Opera', 'tragedie-lyrique': 'Opera', singspiel: 'Opera', 'grand-opera': 'Opera', 'opera-comique': 'Opera', 'music-drama': 'Opera', 'verismo-opera': 'Opera', operetta: 'Operetta', zarzuela: 'Opera',
  'string-quartet': 'String quartet', 'string-quintet': 'Chamber music', 'piano-trio': 'Chamber music', 'piano-quartet': 'Chamber music', 'piano-quintet': 'Chamber music', 'wind-quintet': 'Chamber music', chamber: 'Chamber music', 'trio-sonata': 'Chamber music',
  'piano-sonata': 'Piano sonata', 'keyboard-sonata': 'Keyboard sonata', 'violin-sonata': 'Instrumental sonata', 'cello-sonata': 'Instrumental sonata', 'flute-sonata': 'Instrumental sonata', sonata: 'Instrumental sonata',
  mass: 'Mass', requiem: 'Requiem', motet: 'Motet', madrigal: 'Madrigal', chanson: 'Chanson', 'lute-song': 'Lute song', ayre: 'Lute song',
  lied: 'Art song', 'song-cycle': 'Art song', melodie: 'Art song', 'art-song': 'Art song',
  oratorio: 'Oratorio', passion: 'Oratorio', cantata: 'Cantata', chant: 'Chant', organum: 'Organum',
  ballet: 'Ballet', overture: 'Overture', 'symphonic-poem': 'Symphonic poem', suite: 'Suite', 'orchestral-suite': 'Suite', partita: 'Suite',
  nocturne: 'Piano piece', etude: 'Piano piece', waltz: 'Dance', mazurka: 'Piano piece', polonaise: 'Piano piece', ballade: 'Piano piece', impromptu: 'Piano piece', 'character-piece': 'Piano piece', rhapsody: 'Rhapsody',
  march: 'March', dance: 'Dance', fugue: 'Fugue', 'prelude-fugue': 'Fugue', toccata: 'Organ or keyboard piece', 'chorale-prelude': 'Organ or keyboard piece', prelude: 'Prelude',
  variations: 'Variations', serenade: 'Serenade', divertimento: 'Serenade', ragtime: 'Ragtime', tango: 'Tango',
};
export const FORM_NAMES = {
  'sonata-form': 'Sonata form', binary: 'Binary form', 'rounded-binary': 'Rounded binary', ternary: 'Ternary form', rondo: 'Rondo',
  'sonata-rondo': 'Sonata-rondo', 'theme-variations': 'Theme and variations', fugue: 'Fugue', canon: 'Canon', invention: 'Invention',
  ritornello: 'Ritornello form', 'da-capo-aria': 'Da capo aria', recitative: 'Recitative', arioso: 'Arioso', strophic: 'Strophic',
  'through-composed': 'Through-composed', 'ground-bass': 'Ground bass', passacaglia: 'Passacaglia', chaconne: 'Chaconne',
  'minuet-trio': 'Minuet and trio', 'scherzo-trio': 'Scherzo and trio', cyclic: 'Cyclic form', 'idee-fixe': 'Idée fixe',
  leitmotif: 'Leitmotif', 'thematic-transformation': 'Thematic transformation', isorhythm: 'Isorhythm', 'cantus-firmus': 'Cantus firmus',
  imitation: 'Imitation', polychoral: 'Polychoral (cori spezzati)', organum: 'Organum', hocket: 'Hocket', fauxbourdon: 'Fauxbourdon',
  ostinato: 'Ostinato', 'twelve-tone': 'Twelve-tone', serial: 'Serialism', aleatoric: 'Aleatoric', phasing: 'Phasing',
  'additive-process': 'Additive process', 'arch-form': 'Arch form', 'double-exposition': 'Double exposition',
  'french-overture': 'French overture', 'italian-overture': 'Italian overture', 'chorale-fantasia': 'Chorale fantasia', cadenza: 'Cadenza',
  monothematic: 'Monothematic', 'slow-introduction': 'Slow introduction',
};
export const STYLE_NAMES = {
  chant: 'Chant', troubadour: 'Troubadours', minnesang: 'Minnesang', 'ars-antiqua': 'Ars antiqua', 'notre-dame': 'Notre-Dame school',
  'ars-nova': 'Ars nova', trecento: 'Trecento', 'ars-subtilior': 'Ars subtilior', burgundian: 'Burgundian school',
  'franco-flemish': 'Franco-Flemish school', 'contenance-angloise': 'Contenance angloise', 'roman-school': 'Roman school',
  'venetian-school': 'Venetian school', 'english-madrigal': 'English madrigal school', 'spanish-golden-age': 'Spanish Golden Age',
  lutheran: 'Lutheran tradition', 'early-baroque': 'Early Baroque', 'middle-baroque': 'Middle Baroque', 'late-baroque': 'Late Baroque',
  'french-baroque': 'French Baroque', 'stile-antico': 'Stile antico', 'colonial-baroque': 'Colonial Baroque', galant: 'Galant style',
  empfindsamkeit: 'Empfindsamkeit', 'sturm-und-drang': 'Sturm und Drang', mannheim: 'Mannheim school', 'viennese-classical': 'Viennese Classicism',
  'opera-reform': 'Opera reform', 'early-romantic': 'Early Romanticism', 'bel-canto': 'Bel canto', virtuoso: 'Virtuoso tradition',
  salon: 'Salon music', 'late-romantic': 'Late Romanticism', 'new-german': 'New German School', nationalism: 'Musical nationalism',
  'the-five': 'The Five (Mighty Handful)', verismo: 'Verismo', impressionism: 'Impressionism', symbolism: 'Symbolism',
  expressionism: 'Expressionism', 'second-viennese': 'Second Viennese School', neoclassicism: 'Neoclassicism', primitivism: 'Primitivism',
  'les-six': 'Les Six', futurism: 'Futurism', 'jazz-influenced': 'Jazz-influenced', 'folk-inspired': 'Folk-inspired',
  serialism: 'Serialism', 'total-serialism': 'Total serialism', aleatory: 'Aleatory music', 'musique-concrete': 'Musique concrète',
  electronic: 'Electronic music', sonorism: 'Sonorism', micropolyphony: 'Micropolyphony', minimalism: 'Minimalism',
  'post-minimalism': 'Post-minimalism', 'holy-minimalism': 'Holy minimalism', spectralism: 'Spectralism', 'new-complexity': 'New Complexity',
  polystylism: 'Polystylism', 'neo-romanticism': 'Neo-romanticism', postmodernism: 'Postmodernism',
};

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.warn(`! ${path.basename(f)}: ${e.message}`); return null; } };
/** Every JSON array in a folder (and files named in it), concatenated. */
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

/** The countries the app knows (docs/ADDONS-IDS.md), with their English names. */
export function loadCountries(root) {
  const md = fs.readFileSync(path.join(root, 'docs/ADDONS-IDS.md'), 'utf8');
  const sec = md.slice(md.indexOf('## Countries'), md.indexOf('\n## ', md.indexOf('## Countries') + 5));
  const m = new Map();
  for (const row of sec.matchAll(/^\| ([A-Z]{3}) \| ([^|]+) \|/gm)) m.set(row[1], row[2].trim());
  return m;
}

const LICENSE_OK = /^(public domain|pd\b|pdm|cc0|cc[- ]by(-sa)?[ -]\d|cc by(-sa)? \d|copyrighted free use|attribution|gfdl|fal|free art|e[ef]f oal|bsd)/i;
const LICENSE_BAD = /\b(nc|nd|non[- ]?commercial|fair use|non-free)\b/i;

/** A recording's credit from the Commons metadata, or null when the file is gone or not free. */
export function recordingInfo(meta, file) {
  const m = meta[file];
  if (!m) return { file, verified: false };
  if (m.missing) return null;
  const lic = (m.license || '').trim();
  if (!lic || LICENSE_BAD.test(lic) || !LICENSE_OK.test(lic)) return null;
  const by = plain(m.artist || '').replace(/^(Composer|Performer)s?:\s*/i, '').slice(0, 160);
  // EFF's Open Audio License, as Commons spells it sometimes.
  return { file, verified: true, license: lic.replace(/^EEF /, 'EFF '), by: by || 'Wikimedia Commons', object: plain(m.object || ''), duration: m.duration ?? null };
}

/**
 * A work's era: the one its author gave, unless its date lies more than ten years outside it (Satie's 1888
 * Gymnopédies are Romantic by date, whatever their composer's era); then the era of its date.
 */
function workEra(given, y) {
  if (y == null) return given;
  const e = ERAS.find((x) => x.id === given);
  if (e && y >= e.start - 10 && y < e.end + 10) return given;
  return eraOfYear(y) ?? given;
}

/** Everything the builders read, cleaned. */
export function loadData(dir, root, log) {
  const countries = loadCountries(root);
  const note = (msg) => log.push(msg);
  const pt = (p, where) => { if (p == null) return null; if (!okLonLat(p)) { note(`${where}: bad point ${JSON.stringify(p)}`); return null; } return round4(p); };
  const iso = (c, where) => { if (c == null) return null; const u = String(c).toUpperCase(); if (!countries.has(u)) { note(`${where}: unknown country ${c}`); return null; } return u; };
  const era = (e, where) => { if (e == null) return null; if (!ERA_IDS.includes(e)) { note(`${where}: unknown era ${e}`); return null; } return e; };

  // ---- composers
  const seen = new Set();
  const composers = [];
  for (const c of readAll(path.join(dir, 'composers'))) {
    if (!c?.id || !c.name || seen.has(c.id)) { if (c?.id) note(`composer ${c.id} twice`); continue; }
    seen.add(c.id);
    const born = cleanDate(c.born), died = cleanDate(c.died);
    const life = (Array.isArray(c.life) ? c.life : []).map((e, k) => ({
      date: cleanDate(e.date), place: plain(e.place), at: pt(e.at, `${c.id}.life[${k}]`), title: plain(e.title), text: plain(e.text),
      works: Array.isArray(e.works) ? e.works.filter((x) => typeof x === 'string') : [],
    })).filter((e) => e.date && e.title && e.text);
    composers.push({
      id: c.id, name: plain(c.name), aka: uniq((c.aka ?? []).map(plain).filter(Boolean)),
      born, died, bornApprox: !!c.bornApprox, diedApprox: !!c.diedApprox,
      birthplace: plain(c.birthplace), birthAt: pt(c.birthAt, `${c.id}.birthAt`), country: iso(c.country, `${c.id}.country`),
      deathplace: plain(c.deathplace), deathAt: pt(c.deathAt, `${c.id}.deathAt`), deathCountry: iso(c.deathCountry, `${c.id}.deathCountry`),
      nationality: plain(c.nationality), gender: c.gender === 'f' ? 'f' : 'm',
      era: era(c.era, `${c.id}.era`) ?? eraOfYear((yearOf(born) ?? 0) + 30) ?? 'romantic',
      styles: (c.styles ?? []).filter((s) => STYLE_NAMES[s]), level: [1, 2, 3].includes(c.level) ? c.level : 2,
      roles: (c.roles ?? []).map(plain), teachers: (c.teachers ?? []).map(plain), students: (c.students ?? []).map(plain),
      text: plain(c.text), details: plain(c.details),
      facts: Object.fromEntries(Object.entries(c.facts ?? {}).filter(([k, v]) => k && (typeof v === 'number' || (typeof v === 'string' && v.trim()))).map(([k, v]) => [plain(k), typeof v === 'number' ? v : plain(v)]).slice(0, 8)),
      wiki: plain(c.wiki) || null, life,
    });
  }
  const composerById = new Map(composers.map((c) => [c.id, c]));

  // ---- works
  const works = [];
  const wseen = new Set();
  for (const w of readAll(path.join(dir, 'works'))) {
    if (!w?.id || !w.name || !w.composer) continue;
    if (wseen.has(w.id)) { note(`work ${w.id} twice`); continue; }
    if (!composerById.has(w.composer)) { note(`work ${w.id}: no composer ${w.composer}`); continue; }
    wseen.add(w.id);
    const year = cleanDate(w.year), c = composerById.get(w.composer);
    const pre = w.premiere && typeof w.premiere === 'object' ? { date: cleanDate(w.premiere.date), place: plain(w.premiere.place), at: pt(w.premiere.at, `${w.id}.premiere`) } : null;
    works.push({
      id: w.id, composer: w.composer, name: plain(w.name), catalog: plain(w.catalog) || null, nickname: plain(w.nickname) || null,
      year, yearStart: cleanDate(w.yearStart), yearApprox: !!w.yearApprox, premiere: pre && (pre.date || pre.at) ? pre : null,
      genre: GENRE_NAMES[w.genre] ? w.genre : 'other', forms: (w.forms ?? []).filter((f) => FORM_NAMES[f]),
      key: plain(w.key) || null, mode: plain(w.mode) || null, scoring: plain(w.scoring) || null, instruments: w.instruments ?? [],
      era: workEra(era(w.era, `${w.id}.era`), yearOf(year)) ?? c.era, styles: (w.styles ?? []).filter((s) => STYLE_NAMES[s]),
      level: [1, 2, 3].includes(w.level) ? w.level : 2, text: plain(w.text), details: plain(w.details), listen: plain(w.listen) || null,
      movements: (w.movements ?? []).map(plain).filter(Boolean), parent: w.parent ?? null, tags: (w.tags ?? []).map(plain),
      wiki: plain(w.wiki) || null,
      audio: (w.audio ?? []).filter((a) => a && typeof a.file === 'string').map((a) => ({ file: a.file.trim(), part: plain(a.part), clip: Array.isArray(a.clip) ? a.clip : [0, 30], movement: a.movement ?? null })),
    });
  }
  const workIds = new Set(works.map((w) => w.id));
  for (const w of works) if (w.parent && !workIds.has(w.parent)) { note(`work ${w.id}: no parent ${w.parent}`); w.parent = null; }
  for (const c of composers) for (const e of c.life) e.works = e.works.filter((x) => workIds.has(x));
  setShortNames(composers, works);

  // ---- learning and places (kept close to their files; the builders read what they need)
  const L = (name) => readAll(path.join(dir, 'learning'), (f) => f.startsWith(name));
  const P = (name) => readAll(path.join(dir, 'places'), (f) => f.startsWith(name));
  const learning = {
    terms: L('terms'), keys: L('keys'), questionsTheory: L('questions-theory'), lessonsTheory: L('lessons-theory'),
    forms: L('forms'), eras: L('eras'), lessonsHistory: L('lessons-history'), questionsHistory: L('questions-history'),
  };
  const places = { venues: P('venues'), cities: P('cities'), instruments: P('instruments') };
  const stories = readAll(path.join(dir, 'stories'));
  const meta = readJson(path.join(dir, 'recordings.json')) ?? {};
  const synthDur = readJson(path.join(dir, 'synth-durations.json')) ?? {};
  return { countries, composers, composerById, works, learning, places, stories, meta, synthDur, iso, pt };
}

export const fullCatalog = (w) => (w.catalog ? `${w.name}, ${w.catalog}` : w.name);
/** "Bach: Mass in B minor" */
export const label = (w, composerById) => `${composerById.get(w.composer)?.name.split(' ').slice(-1)[0] ?? ''}: ${w.name}`;
const SHORT = { 'Hildegard of Bingen': 'Hildegard', 'Josquin des Prez': 'Josquin', 'Guido of Arezzo': 'Guido', 'Henry VIII': 'Henry VIII',
  'Alfonso X of Castile': 'Alfonso X', 'Leopold I, Holy Roman Emperor': 'Leopold I', 'Beatriz de Dia': 'Beatriz de Dia', 'Adam de la Halle': 'Adam de la Halle',
  'Bernart de Ventadorn': 'Bernart de Ventadorn', 'Walther von der Vogelweide': 'Walther von der Vogelweide', 'Jacopo da Bologna': 'Jacopo da Bologna',
  'Philippe de Vitry': 'Vitry', 'Juan del Encina': 'Encina', 'Luis de Milán': 'Milán', 'Antonio de Cabezón': 'Cabezón', 'Pierre de La Rue': 'La Rue' };
let shortNames = null;
/** A composer's short name for labels ("Beethoven", "C. P. E. Bach", "Fanny Mendelssohn"), unique in the pack. */
export function surname(c) {
  if (!c) return '';
  return shortNames?.get(c.id) ?? c.name;
}
export function setShortNames(composers, works) {
  const base = (c) => {
    if (SHORT[c.name]) return SHORT[c.name];
    const w = c.name.replace(/,.*$/, '').split(' ');
    const last = w[w.length - 1];
    return /^(I|II|III|IV)$/.test(last) ? w.slice(-2).join(' ') : last;
  };
  const n = new Map(); for (const w of works) n.set(w.composer, (n.get(w.composer) ?? 0) + 1);
  const groups = new Map();
  for (const c of composers) { const b = base(c); if (!groups.has(b)) groups.set(b, []); groups.get(b).push(c); }
  shortNames = new Map();
  for (const [b, cs] of groups) {
    if (cs.length === 1) { shortNames.set(cs[0].id, b); continue; }
    const sorted = cs.slice().sort((x, y) => x.level - y.level || (n.get(y.id) ?? 0) - (n.get(x.id) ?? 0));
    const [a, second] = sorted;
    const primary = a.level < second.level || (n.get(a.id) ?? 0) >= 2 * (n.get(second.id) ?? 0) ? a : null;
    for (const c of cs) {
      if (c === primary) { shortNames.set(c.id, b); continue; }
      const initials = (c.aka ?? []).find((x) => x.endsWith(b) && /^([A-Z]\. ?)+/.test(x) && x.length <= 16);
      shortNames.set(c.id, initials ?? c.name.replace(/,.*$/, ''));
    }
  }
}
export { fold };
