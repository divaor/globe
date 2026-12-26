// Loads the world-cinema pack's sources (data/): what Wikidata says of each film and director (wikidata.json,
// directors-wikidata.json), what was written for the pack (films/, directors/, learning/, places/, stories/), and puts
// them in one shape for the builders. A fact that would break the pack (a point out of range, an unknown country, a date
// the app cannot read) is dropped with a note, never guessed; a quoted line over 15 words is dropped too.
import fs from 'node:fs';
import path from 'node:path';
import { cleanDate, yearOf, okLonLat, round4, plain, fold, uniq, slug } from '../../shared/util.mjs';

export const ERAS = [
  { id: 'pioneers', name: 'Pioneers (1895–1918)', short: 'Pioneer years', start: 1895, end: 1919, color: '#8d6e63', icon: '🎞️' },
  { id: 'silent', name: 'The silent age (1919–1928)', short: 'Silent age', start: 1919, end: 1929, color: '#495057', icon: '🤫' },
  { id: 'studio', name: 'Sound and the studios (1929–1945)', short: 'Studio age', start: 1929, end: 1946, color: '#e67700', icon: '🏛️' },
  { id: 'postwar', name: 'After the war (1946–1958)', short: 'Postwar', start: 1946, end: 1959, color: '#2f9e44', icon: '🕊️' },
  { id: 'new-waves', name: 'New waves (1959–1974)', short: 'New waves', start: 1959, end: 1975, color: '#1971c2', icon: '🌊' },
  { id: 'blockbuster', name: 'Blockbusters and auteurs (1975–1989)', short: 'Blockbuster age', start: 1975, end: 1990, color: '#c2255c', icon: '🦈' },
  { id: 'global', name: 'World cinema (1990–2006)', short: '1990–2006', start: 1990, end: 2007, color: '#7048e8', icon: '🌍' },
  { id: 'digital', name: 'The digital age (since 2007)', short: 'Since 2007', start: 2007, end: 2100, color: '#0c8599', icon: '💾' },
];
export const eraName = (id) => ERAS.find((e) => e.id === id)?.name ?? id;
export const eraShort = (id) => ERAS.find((e) => e.id === id)?.short ?? id;
export const eraOfYear = (y) => (y == null ? null : ERAS.find((e) => y >= e.start && y < e.end)?.id ?? null);

export const GENRES = {
  drama: ['Drama', '🎭'], comedy: ['Comedy', '😄'], romance: ['Romance', '💞'], musical: ['Musical', '🎶'], western: ['Western', '🤠'], war: ['War film', '🪖'], crime: ['Crime film', '🔫'], noir: ['Film noir', '🕶️'],
  thriller: ['Thriller', '😰'], spy: ['Spy film', '🕵️'], horror: ['Horror', '👻'], 'science-fiction': ['Science fiction', '🚀'], fantasy: ['Fantasy', '🧙'], adventure: ['Adventure', '🧭'], action: ['Action', '💥'],
  'martial-arts': ['Martial arts', '🥋'], historical: ['Historical film', '📜'], biopic: ['Biopic', '👤'], 'road-movie': ['Road movie', '🛣️'], 'coming-of-age': ['Coming-of-age', '🌱'], documentary: ['Documentary', '🎥'],
  animation: ['Animation', '✏️'], disaster: ['Disaster film', '🌋'], sport: ['Sports film', '🥊'], satire: ['Satire', '🃏'], mystery: ['Mystery', '🔎'], heist: ['Heist film', '💰'], epic: ['Epic', '⚔️'],
};
export const genreName = (g) => GENRES[g]?.[0] ?? 'Film';
export const TRUTH = {
  'true-story': ['True story', 'A true story: real people and events'], inspired: ['Inspired by real events', 'Inspired by real events, with much invented'],
  'real-setting': ['Invented story, real setting', 'An invented story in a real place and time'], invented: ['Invented world', 'An invented place or world'], documentary: ['Documentary', 'A documentary'],
};
export const SOURCES = { novel: 'A novel', 'short-story': 'A short story', play: 'A play', musical: 'A stage musical', comic: 'A comic', memoir: 'A memoir', nonfiction: 'A non-fiction book', 'true-events': 'True events', 'myth-legend': 'A myth or legend', film: 'An earlier film', original: 'An original screenplay' };
/** The prizes asked about: Wikidata's name, the words used, and the festival's place. */
export const PRIZES = {
  'Academy Award for Best Picture': ['the Oscar for Best Picture', 'Oscar: Best Picture', [-118.3401, 34.1027]],
  'Academy Award for Best International Feature Film': ['the Oscar for best foreign-language (international) film', 'Oscar: International Film', [-118.3401, 34.1027]],
  'Academy Award for Best Animated Feature': ['the Oscar for best animated feature', 'Oscar: Animated Feature', [-118.3401, 34.1027]],
  "Palme d'Or": ['the top prize at Cannes (the Palme d’Or)', 'Palme d’Or, Cannes', [7.0174, 43.5513]], 'Golden Lion': ['the Golden Lion at Venice', 'Golden Lion, Venice', [12.3667, 45.4056]], 'Golden Bear': ['the Golden Bear at Berlin', 'Golden Bear, Berlin', [13.3728, 52.5096]],
  'European Film Award for Best Film': ['the European Film Award for Best Film', 'European Film Award', [13.405, 52.52]],
};

/** Wikidata's country names on ISO codes of today (a state that is gone takes its capital's country). */
const ISO = Object.fromEntries(`United States=USA|Kingdom of Italy=ITA|British Raj=IND|Occupied Palestinian territory=PSE|France=FRA|United Kingdom=GBR|Germany=DEU|Italy=ITA|Japan=JPN|Spain=ESP|India=IND|Australia=AUS|Sweden=SWE|Mexico=MEX|Denmark=DNK|Kingdom of Denmark=DNK|Soviet Union=RUS|Belgium=BEL|Hong Kong=HKG|British Hong Kong=HKG|Brazil=BRA|People's Republic of China=CHN|China=CHN|Republic of China=CHN|Canada=CAN|Norway=NOR|Iran=IRN|Poland=POL|Republic of Ireland=IRL|Ireland=IRL|South Korea=KOR|Netherlands=NLD|Kingdom of the Netherlands=NLD|Austria=AUT|New Zealand=NZL|Switzerland=CHE|Argentina=ARG|Czech Republic=CZE|Czechoslovakia=CZE|Czechoslovak Socialist Republic=CZE|Taiwan=TWN|Turkey=TUR|Greece=GRC|Thailand=THA|Chile=CHL|Iceland=ISL|Hungary=HUN|Egypt=EGY|Russia=RUS|Israel=ISR|Senegal=SEN|Lebanon=LBN|South Africa=ZAF|West Germany=DEU|German Democratic Republic=DEU|East Germany=DEU|Nazi Germany=DEU|German Reich=DEU|Weimar Republic=DEU|German Empire=DEU|Finland=FIN|Cuba=CUB|Jordan=JOR|Colombia=COL|Algeria=DZA|Morocco=MAR|Uruguay=URY|Portugal=PRT|Romania=ROU|Bulgaria=BGR|Serbia=SRB|Yugoslavia=SRB|Socialist Federal Republic of Yugoslavia=SRB|Federal Republic of Yugoslavia=SRB|Croatia=HRV|Slovenia=SVN|Bosnia and Herzegovina=BIH|North Macedonia=MKD|Peru=PER|Bolivia=BOL|Venezuela=VEN|Ecuador=ECU|Paraguay=PRY|Guatemala=GTM|Philippines=PHL|Indonesia=IDN|Vietnam=VNM|Cambodia=KHM|Malaysia=MYS|Singapore=SGP|Mongolia=MNG|Kazakhstan=KAZ|Georgia=GEO|Armenia=ARM|Ukraine=UKR|Estonia=EST|Latvia=LVA|Lithuania=LTU|Tunisia=TUN|Mali=MLI|Burkina Faso=BFA|Chad=TCD|Mauritania=MRT|Ethiopia=ETH|Kenya=KEN|Nigeria=NGA|Sudan=SDN|Lesotho=LSO|Zambia=ZMB|Iraq=IRQ|Syria=SYR|Palestine=PSE|State of Palestine=PSE|Saudi Arabia=SAU|United Arab Emirates=ARE|Qatar=QAT|Afghanistan=AFG|Pakistan=PAK|Bangladesh=BGD|Nepal=NPL|Bhutan=BTN|Sri Lanka=LKA|Luxembourg=LUX|Malta=MLT|Cyprus=CYP|Albania=ALB|Kosovo=XKX|Montenegro=MNE|Slovakia=SVK|Belarus=BLR|Moldova=MDA|Libya=LBY|Ivory Coast=CIV|Cameroon=CMR|Congo=COG|Democratic Republic of the Congo=COD|Angola=AGO|Rwanda=RWA|Zimbabwe=ZWE|Uganda=UGA|Tanzania=TZA|Ghana=GHA|Guinea=GIN|Dominican Republic=DOM|Haiti=HTI|Costa Rica=CRI|Panama=PAN|Jamaica=JAM`.split('|').map((x) => x.split('=')));

// Births that Wikidata places in a hospital: its city.
const HOSPITAL = { 'UCSF Health Saint Francis Hospital': 'San Francisco', 'Cedars-Sinai Medical Center': 'Los Angeles', 'Socialist Republic of Macedonia': 'North Macedonia' };

// Birth countries Wikidata leaves out or gives in an old form.
const BORN = { 'paul-verhoeven': 'NLD', 'jan-de-bont': 'NLD', 'marleen-gorris': 'NLD', 'rolf-de-heer': 'NLD', 'ljubomir-stefanov': 'MKD' };

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.warn(`! ${path.basename(f)}: ${e.message}`); return null; } };
function readAll(dir, test = () => true) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json') && test(x)).sort()) { const v = readJson(path.join(dir, f)); if (Array.isArray(v)) out.push(...v); }
  return out;
}
/** The countries Mundora knows, by ISO code (docs/ADDONS-IDS.md). */
export function loadCountries(root) {
  const md = fs.readFileSync(path.join(root, 'docs/ADDONS-IDS.md'), 'utf8');
  const sec = md.slice(md.indexOf('## Countries'), md.indexOf('\n## ', md.indexOf('## Countries') + 5));
  return new Map([...sec.matchAll(/^\| ([A-Z]{3}) \| ([^|]+) \|/gm)].map((r) => [r[1], r[2].trim()]));
}
const words = (s) => String(s).trim().split(/\s+/).length;

export function loadData(dir, root, log) {
  const countries = loadCountries(root);
  const iso = (c, what) => { if (!c) return null; const u = String(c).toUpperCase(); if (countries.has(u)) return u; if (what) log.push(`${what}: unknown country ${c}`); return null; };
  const pt = (p, what) => { if (p == null) return null; if (!okLonLat(p)) { log.push(`${what}: bad point ${JSON.stringify(p)}`); return null; } return round4(p); };
  const wd = readJson(path.join(dir, 'wikidata.json')) ?? [], dwd = readJson(path.join(dir, 'directors-wikidata.json')) ?? [];
  const qOf = new Map(dwd.map((d) => [d.name, d.q])); qOf.set('Alberto Rodríguez', qOf.get('Alberto Rodríguez Librero'));
  const written = new Map();
  for (const f of readAll(path.join(dir, 'films'))) { if (!f?.id) continue; if (written.has(f.id)) log.push(`film ${f.id}: written twice`); else written.set(f.id, f); }

  // ---- films
  const films = [];
  for (const g of wd) {
    const f = written.get(g.id);
    if (!f) { log.push(`film ${g.id}: not written yet, left out`); continue; }
    const fix = f.fix ?? {}, year = Number.isInteger(fix.year) ? fix.year : g.year;
    const text = (k, n = 700) => plain(f[k]).slice(0, n);
    const directors = (fix.directors ?? g.directors ?? []).map(plain).filter(Boolean);
    const s = f.setting ?? null;
    const yr = (v) => { const d = cleanDate(v); return d ? yearOf(d) : null; };
    const setting = s && (s.place || s.at) ? { place: plain(s.place), at: pt(s.at, `${g.id}.setting`), country: iso(s.country, `${g.id}.setting`), from: yr(s.from), to: yr(s.to ?? s.from), approx: !!s.approx, text: plain(s.text) } : null;
    const places = (Array.isArray(f.places) ? f.places : []).map((p) => ({ name: plain(p.name), at: pt(p.at, `${g.id}.places`), role: plain(p.role), date: cleanDate(p.date) })).filter((p) => p.name && p.at);
    const filmed = (Array.isArray(f.filmed) ? f.filmed : []).map((p) => ({ place: plain(p.place), at: pt(p.at, `${g.id}.filmed`), country: iso(p.country, `${g.id}.filmed`), as: plain(p.as), itself: !!p.itself || (!p.as && !p.studio), studio: !!p.studio, text: plain(p.text) })).filter((p) => p.place && p.at);
    let line = f.line?.text ? { text: plain(f.line.text), original: plain(f.line.original), speaker: plain(f.line.speaker) } : null;
    if (line && (words(line.text) > 15 || (line.original && words(line.original) > 18))) { log.push(`${g.id}: line dropped (over 15 words)`); line = null; }
    const original = uniq(g.original ?? []).find((o) => o && fold(o) !== fold(g.title)) ?? '';
    const truth = TRUTH[f.truth?.kind] ? { kind: f.truth.kind, text: plain(f.truth.text) } : null;
    films.push({
      id: g.id, title: plain(g.title), original, year, era: eraOfYear(year) ?? 'digital', level: [1, 2, 3].includes(f.level) ? f.level : g.level, q: g.q, wiki: g.wiki,
      released: g.released && !/-01-01$/.test(g.released) && yearOf(g.released) === year ? g.released : null,
      directors, dq: fix.directors ? fix.directors.map((n) => qOf.get(n)).filter(Boolean) : g.dq ?? [], countries: uniq((fix.countries ?? g.countries ?? []).map((c) => (countries.has(c) ? c : ISO[c] ?? (log.push(`${g.id}: country “${c}” unknown`), null))).filter((c) => c && countries.has(c))), languages: (g.languages ?? []).map(plain),
      genre: GENRES[f.genre] ? f.genre : 'drama', movement: f.movement ?? null, source: SOURCES[f.source] ? f.source : null, sourceTitle: plain(f.sourceTitle), sourceAuthor: plain(f.sourceAuthor), truth, setting, places, travels: !!f.travels && places.length >= 3, filmed,
      plot: text('plot'), why: text('why'), making: text('making'), characters: (f.characters ?? []).filter((c) => c?.name).map((c) => ({ name: plain(c.name), actor: plain(c.actor), real: c.real === true, role: plain(c.role) })), line,
      music: (f.music ?? []).filter((m) => m?.composer && m.title), emoji: plain(f.emoji), clues: (f.clues ?? []).map(plain).filter(Boolean).slice(0, 3), awards: (g.awards ?? []).filter((a) => PRIZES[a]), composer: (g.composer ?? []).map(plain),
    });
  }
  const filmById = new Map(films.map((f) => [f.id, f]));
  // What a place plays goes inside sentences ("shows the plains…"): its first word loses its capital when the pack's own
  // texts mostly write that word small in mid-sentence (a name keeps it).
  const small = new Map(), big = new Map(), count = (m, w) => m.set(w, (m.get(w) ?? 0) + 1);
  for (const f of films) for (const t of [f.plot, f.why, f.making, f.setting?.text, f.truth?.text, ...f.filmed.map((p) => p.text), ...f.places.map((p) => p.role), ...f.characters.map((c) => c.role)]) for (const m of (t ?? '').matchAll(/(?<=[\p{L},;:] )[\p{L}’'-]+/gu)) { const w = m[0], l = w.toLowerCase(); count(w === l ? small : big, l); }
  for (const f of films) for (const p of f.filmed) if (p.as) { const w = /^[\p{L}’'-]+/u.exec(p.as)?.[0] ?? '', l = w.toLowerCase(); if (['the', 'a', 'an'].includes(l) || ((small.get(l) ?? 0) > (big.get(l) ?? 0) && !/^\s+\p{Lu}/u.test(p.as.slice(w.length)))) p.as = l + p.as.slice(w.length); }

  // ---- directors: every one of the pack's films; the great ones with a life
  const lives = new Map(readAll(path.join(dir, 'directors')).filter((d) => d?.id).map((d) => [d.id, d]));
  const day = (d) => { const c = cleanDate(d); return c && /-01-01$/.test(c) ? c.slice(0, -6) : c; };   // Wikidata writes a year alone as its first day
  const directors = [];
  for (const g of dwd) {
    const own = films.filter((f) => f.dq.includes(g.q)).sort((a, b) => a.year - b.year); if (!own.length) continue;
    const d = lives.get(g.id) ?? {}, fix = d.fix ?? {};
    const life = (Array.isArray(d.life) ? d.life : []).map((e, k) => ({ date: cleanDate(e.date), place: plain(e.place), at: pt(e.at, `${g.id}.life[${k}]`), title: plain(e.title), text: plain(e.text), films: (e.films ?? []).filter((x) => filmById.has(x)) })).filter((e) => e.date && e.title);
    const x = { id: `d-${g.id}`, name: plain(g.name), q: g.q, fame: g.s, gender: g.gender ?? null, born: day(fix.born ?? g.born), died: day(fix.died ?? g.died), birthplace: plain(fix.birthplace ?? HOSPITAL[g.birthplace] ?? g.birthplace), birthAt: pt(fix.birthAt ?? (fix.birthplace && okLonLat(d.life?.[0]?.at) ? d.life[0].at : g.birthAt), `${g.id}.birthAt`),
      deathplace: plain(fix.deathplace ?? g.deathplace), deathAt: pt(fix.deathAt ?? g.deathAt, `${g.id}.deathAt`), country: iso(fix.country ?? BORN[g.id] ?? (g.birthplace === 'Hong Kong' ? 'HKG' : g.country)), text: plain(d.text), details: plain(d.details), style: (d.style ?? []).map(plain).filter(Boolean), life, films: own.map((f) => f.id) };
    x.level = life.length ? (own.length >= 4 || own.some((f) => f.level === 1) ? 1 : 2) : own.some((f) => f.level === 1) ? 2 : 3;
    directors.push(x);
  }
  const directorByQ = new Map(directors.map((d) => [d.q, d]));
  for (const f of films) { f.dirs = f.dq.map((q) => directorByQ.get(q)).filter(Boolean); f.by = f.directors.join(' and '); }

  const L = (n) => readAll(path.join(dir, 'learning'), (x) => x.startsWith(n));
  const P = (n) => readAll(path.join(dir, 'places'), (x) => x.startsWith(n));
  const learning = { terms: L('terms'), movements: L('movements'), eras: L('eras'), genres: L('genres'), lessons: L('lessons'), questions: L('questions') };
  const places = { spots: P('film-places').filter((p) => p?.id && okLonLat(p.at)), cities: P('film-cities').filter((c) => c?.id && okLonLat(c.at)), days: P('film-days').filter((d) => d?.id && d.title) };
  const stories = readAll(path.join(dir, 'stories'), (x) => x.startsWith('stories'));
  const cname = (c) => ({ USA: 'the United States', GBR: 'the United Kingdom', NLD: 'the Netherlands', PHL: 'the Philippines', CZE: 'the Czech Republic', ARE: 'the United Arab Emirates', DOM: 'the Dominican Republic' })[c] ?? countries.get(c) ?? c;
  void slug;
  // Films of books that the world-literature pack holds: its record of the book, for the tour of books on screen.
  const lit = path.join(root, 'addons', 'world-literature', 'data');
  if (fs.existsSync(lit)) {
    const rows = (dir, key) => fs.readdirSync(path.join(lit, dir)).filter((x) => x.endsWith('.json')).flatMap((x) => { const d = JSON.parse(fs.readFileSync(path.join(lit, dir, x), 'utf8')); return Array.isArray(d) ? d : d[key] ?? []; });
    const names = new Map(rows('authors', 'authors').map((a) => [a.id, a.name])), bare = (t) => fold(plain(t)).replace(/^(the|a|an) /, ''), last = (n) => fold(plain(n)).split(' ').pop(), books = new Map();
    for (const b of rows('works', 'works')) books.set(`${bare(b.title)}|${last(names.get(b.author) ?? b.author)}`, { ...b, writer: names.get(b.author) ?? b.author });
    for (const f of films) if (f.sourceTitle && f.sourceAuthor) { const b = books.get(`${bare(f.sourceTitle)}|${last(f.sourceAuthor)}`); if (b?.setting?.at) f.book = { title: plain(b.title), writer: plain(b.writer), year: b.year, place: plain(b.setting.place), at: round4(b.setting.at), plot: plain(b.plot), why: plain(b.why) }; }
  }
  return { countries, cname, iso, films, filmById, directors, learning, places, stories };
}
