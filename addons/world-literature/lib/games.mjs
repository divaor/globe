// Fill the map sets (writers' homelands, where books are set, national epics, Nobel laureates), Master decks (who wrote
// it, first lines, characters, pen names, settings answered on the map, terms), map filters (birthplaces, settings,
// characters, literary places, the routes of the journeys as lines, countries by writers and by books) and the
// achievements on the way to "Master of world literature".
import { ERAS, eraShort, eraName, GENRE_NAMES } from './data.mjs';
import { fmtYear } from './core.mjs';
import { playlists, REGIONS, regionOf } from './quizzes.mjs';
import { yearOf, plain, cap, slug, fold, uniq, okLonLat } from '../../shared/util.mjs';
import { fits } from '../../classical-music/lib/core.mjs';

export function buildFills(D, K, log) {
  const music = playlists(D, K);
  const fills = [];
  const famous = (a) => D.works.filter((w) => w.author === a.id).sort((x, y) => x.level - y.level)[0];
  const authorTarget = (a) => {
    if (!a.country) return null;
    const w = famous(a);
    const clues = [`${eraShort(a.era)}${a.born ? `, born ${fmtYear(yearOf(a.born))}` : ''}`, a.languages.length ? `Wrote in ${a.languages.join(' and ')}` : null, w ? `Wrote “${w.title}”` : null, a.birthplace ? `Born in ${a.birthplace}` : null].filter(Boolean);
    return { _y: yearOf(a.born) ?? ERAS.find((e) => e.id === a.era)?.start ?? 0, country: a.country, item: a.id, clues: clues.slice(0, 4), note: cap(`${a.name} was born in ${a.birthplace || D.countries.get(a.country)}${a.born ? ` in ${fmtYear(yearOf(a.born))}` : ''}. ${a.text}`, 320) };
  };
  // A set is a game to finish: one with more than CAP targets is cut, in time order, into parts named by their years.
  const CAP = 60;
  // Settings are cut by number (I, II…): their story times would make odd spans. `take` keeps one set, spread over time.
  const ROMAN = ['', ' I', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII'];
  const set = (id, group, name, icon, desc, targets, prompt, mus, { spans = true, take = 0 } = {}) => {
    let t = targets.filter(Boolean).map(noGive).filter((x) => x.clues.length).sort((a, b) => a._y - b._y);
    if (take && t.length > take) t = Array.from({ length: take }, (_, k) => t[Math.floor((k * t.length) / take)]);
    if (t.length < 4) return;
    const parts = Math.ceil(t.length / CAP);
    for (let k = 0; k < parts; k++) {
      const part = t.slice(Math.floor((k * t.length) / parts), Math.floor(((k + 1) * t.length) / parts));
      const span = parts < 2 ? '' : spans ? ` (${fmtYear(part[0]._y)}–${fmtYear(part[part.length - 1]._y)})` : ROMAN[k + 1] ?? ` ${k + 1}`;
      fills.push({ id: k ? `${id}-p${k + 1}` : id, group, name: cap(`${name}${span}`, 60), icon, desc, prompt, targets: part.map(({ _y, ...x }) => x), music: mus, volume: 0.3 });
    }
  };
  // A clue must not give the answer away: the place's name holds the country's.
  const noGive = (t) => (t ? { ...t, clues: t.clues.filter((c) => !fold(c).includes(fold(D.countries.get(t.country) ?? '~'))).slice(0, 4) } : null);
  set('homelands', 'Homelands', 'Writers’ homelands', '✍️', 'The great writers: tap the country where each was born', D.authors.filter((a) => a.level === 1).map(authorTarget), 'Where is {name} from?', music.mixed);
  set('homelands-2', 'Homelands', 'Homelands II', '✍️', 'Writers a reader knows', D.authors.filter((a) => a.level === 2).map(authorTarget), 'Where is {name} from?', music.mixed);
  set('homelands-3', 'Homelands', 'Homelands III', '✍️', 'Writers for the specialist', D.authors.filter((a) => a.level === 3).map(authorTarget), 'Where is {name} from?', music.mixed);
  for (const e of ERAS) set(`homelands-${e.id}`, 'Homelands by era', `${eraShort(e.id)} writers`, e.icon, `${eraName(e.id)}: where its writers come from`, D.authors.filter((a) => a.era === e.id).map(authorTarget), 'Where is {name} from?', music.era[e.id]);
  set('homelands-women', 'Homelands', 'Women writers’ homelands', '✒️', 'From Enheduanna to Toni Morrison', D.authors.filter((a) => a.gender === 'f').map(authorTarget), 'Where is {name} from?', music.calm);
  set('nobel', 'Homelands', 'Nobel laureates', '🏅', 'Where the pack’s Nobel Prize winners were born', D.authors.filter((a) => a.nobel).map(authorTarget), 'Where is {name} from?', music.mixed);
  // Where books are set (the country of the setting)
  const setTarget = (w) => (w.setting?.country ? { _y: w.setting.from ?? yearOf(w.year) ?? 0, country: w.setting.country, name: `${w.title}${w.author ? ` (${K.short(w.author)})` : ''}`, item: w.id, ...(w.music?.length ? { audio: w.music[0].clip } : {}),
    clues: [w.setting.from != null ? `Set ${K.setWhen(w.setting)}` : null, w.setting.place ? `In ${w.setting.place.split(',')[0]}` : null].filter(Boolean).slice(0, 2).concat(w.author ? [`By ${K.authorName(w.author)}`] : []).filter(Boolean),
    note: cap(`${w.setting.place}. ${w.setting.text || w.plot}`, 320) } : null);
  set('settings', 'Where books are set', 'Where are the great books set?', '🗺️', 'Great books from every age: tap the country where each happens', D.works.filter((w) => w.level === 1).map((w) => setTarget(w) && { ...setTarget(w), _y: yearOf(w.year) ?? 0 }), 'Where is {name} set?', music.mixed, { take: CAP });
  for (const e of ERAS) set(`settings-${e.id}`, 'Where books are set', `Where are they set? ${eraShort(e.id)}`, e.icon, `${eraName(e.id)}: tap the country where each book of the age happens`, D.works.filter((w) => w.era === e.id && w.level <= 2).map((w) => setTarget(w) && { ...setTarget(w), _y: yearOf(w.year) ?? 0 }), 'Where is {name} set?', music.era[e.id], { spans: false });
  const epics = D.works.filter((w) => w.genre === 'epic' && w.setting?.country);
  set('epics', 'Where books are set', 'Epics of the world', '⚔️', 'Gilgamesh, the Iliad, the Mahabharata, the Shahnameh…', epics.map(setTarget), 'Where does {name} happen?', music.era.antiquity);
  for (const [rid, [rname, icon]] of Object.entries(REGIONS)) {
    const as = D.authors.filter((a) => regionOf(a.country) === rid);
    set(`homelands-${rid}`, 'Literatures of the world', `${rname}: writers`, icon, `Where the writers of ${rname.replace(/^The /, 'the ')} were born`, as.map(authorTarget), 'Where is {name} from?', music.region[rid]);
  }
  log.push(`fills: ${fills.length}`);
  return fills;
}

export function buildDecks(D, K, log) {
  const music = playlists(D, K);
  const decks = [];
  const uniqBy = (xs, k) => { const s = new Set(); return xs.filter((x) => (s.has(x[k]) ? false : (s.add(x[k]), true))); };
  decks.push({ id: 'who-wrote', group: 'Books', name: 'Who wrote it?', icon: '✍️', desc: 'The great books and their writers', music: music.mixed, generate: { from: { cat: 'work', tags: ['level-1'] }, show: 'name', ask: 'by' } });
  decks.push({ id: 'who-wrote-2', group: 'Books', name: 'Who wrote it? II', icon: '✍️', desc: 'The next circle of books', music: music.mixed, generate: { from: { cat: 'work', tags: ['level-2'] }, show: 'name', ask: 'by' } });
  decks.push({ id: 'writer-countries', group: 'Writers', name: 'Writers’ countries', icon: '🌍', desc: 'Pick, then tap, then type the country', music: music.mixed, generate: { from: { cat: 'author', tags: ['level-1'] }, show: 'name', ask: 'country' } });
  decks.push({ id: 'writer-eras', group: 'Writers', name: 'Writers’ eras', icon: '🕰️', desc: 'Every writer of the pack and their era', music: music.mixed, generate: { from: { cat: 'author' }, show: 'name', ask: 'era' } });
  const settingCards = D.works.filter((w) => w.setting?.country && w.level <= 2).map((w) => ({ id: slug(w.id), q: `Where is “${w.title}”${w.author ? ` (${K.short(w.author)})` : ''} set?`, answer: plain(w.setting.place || D.countries.get(w.setting.country)), country: w.setting.country, note: cap(w.setting.text, 200) }));
  // The answer is a country here (the card is answered on the map once known): use the country's name.
  for (const c of settingCards) c.answer = D.countries.get(c.country) ?? c.answer;
  if (settingCards.length >= 8) decks.push({ id: 'settings', group: 'Books', name: 'Where is it set?', icon: '🗺️', desc: 'Pick, then tap on the map, then type the country', music: music.mixed, cards: uniqBy(settingCards, 'id') });
  const fl = D.works.filter((w) => w.firstLine);
  if (fl.length >= 8) decks.push({ id: 'first-lines', group: 'Lines', name: 'First lines', icon: '📜', desc: 'From the opening words to the book', music: music.calm,
    cards: uniqBy(fl.map((w) => ({ id: slug(w.id), q: cap(w.firstLine.english ? `“${w.firstLine.english}”` : `“${w.firstLine.original}”`, 300), answer: w.title, ...(w.original && w.original.length < 80 ? { aka: [w.original] } : {}), note: w.author ? K.authorName(w.author) : 'Anonymous' })), 'id') });
  const cc = new Map(); for (const c of D.characters) cc.set(fold(c.name), (cc.get(fold(c.name)) ?? 0) + 1);
  // Two decks (a deck holds at most 3000 cards): the great books' characters, then the others'.
  const charCard = (c) => { const w = K.workById.get(c.work); return { id: slug(c.id), q: c.name, answer: w.title, ...(w.original && w.original.length < 80 ? { aka: [w.original] } : {}), note: cap(c.text, 200) }; };
  for (const [id, name, lv] of [['characters', 'Characters and their books', 1], ['characters-2', 'Characters and their books II', 2]]) {
    const chars = D.characters.filter((c) => cc.get(fold(c.name)) === 1 && K.workById.get(c.work)?.level === lv);
    if (chars.length >= 8) decks.push({ id, group: 'Characters', name, icon: '🎭', desc: lv === 1 ? 'The great books: from the character to the book' : 'More books: from the character to the book', music: music.mixed, cards: uniqBy(chars.map(charCard), 'id').slice(0, 3000) });
  }
  const pens = D.authors.filter((a) => a.penName && a.aka.some((x) => x.includes(' ')));
  if (pens.length >= 6) decks.push({ id: 'pen-names', group: 'Writers', name: 'Pen names', icon: '🎭', desc: 'From the pen name to the real name', music: music.mixed,
    cards: pens.map((a) => ({ id: a.id, q: a.name, answer: a.aka.find((x) => x.includes(' ') && fold(x) !== fold(a.name)) ?? a.aka[0], note: cap(a.text, 200) })) });
  const orig = D.works.filter((w) => w.original && fold(w.original) !== fold(w.title) && w.original.length < 80 && w.level <= 2);
  if (orig.length >= 8) decks.push({ id: 'original-titles', group: 'Books', name: 'Original titles', icon: '🔤', desc: 'From the original title to the English one', music: music.mixed,
    cards: uniqBy(orig.map((w) => ({ id: slug(w.id), q: w.original, answer: w.title, note: `${w.language ?? ''}${w.author ? `, ${K.authorName(w.author)}` : ''}` })), 'id') });
  const terms = D.learning.terms.filter((t) => t?.term && t.short);
  for (const lv of [1, 2, 3]) {
    const ts = terms.filter((t) => (t.level ?? 1) === lv);
    if (ts.length < 6) continue;
    decks.push({ id: `terms-${lv}`, group: 'Craft', name: ['Literary terms I', 'Literary terms II', 'Literary terms III (master)'][lv - 1], icon: '📖', desc: `${ts.length} terms`, music: music.calm,
      cards: uniqBy(ts.map((t) => ({ id: slug(t.id), q: plain(t.term), answer: cap(t.short, 120), ...(t.aka?.length ? { aka: t.aka.map(plain) } : {}), note: cap(t.text, 220) })), 'id') });
  }
  const t12 = terms.filter((t) => (t.level ?? 1) <= 2);
  if (t12.length >= 6) decks.push({ id: 'terms-reverse', group: 'Craft', name: 'Name the term', icon: '🔤', desc: 'From the meaning to the word (you will type it)', music: music.calm,
    cards: uniqBy(t12.map((t) => ({ id: slug(t.id), q: cap(t.short, 140), answer: plain(t.term), ...(t.aka?.length ? { aka: t.aka.map(plain) } : {}) })), 'id') });
  const inspired = D.works.filter((w) => w.music?.length);
  if (inspired.length >= 6) decks.push({ id: 'books-in-music', group: 'Books in music', name: 'Hear the book', icon: '🎼', desc: 'Music made from books: name the book', volume: 0.2,
    cards: uniqBy(inspired.map((w) => ({ id: slug(w.id), q: 'Which book does this music tell?', answer: w.title, audio: w.music[0].clip, note: `${w.music[0].composer}: ${w.music[0].title}` })), 'id') });
  const ok = decks.filter((d) => !d.generate || fits(K.items, ERAS, d.generate.from, d.generate.ask, 4));
  log.push(`decks: ${ok.length}`);
  return ok;
}

export function buildFilters(D, K, log) {
  const filters = [];
  const eraCats = ERAS.map((e) => ({ id: e.id, name: eraShort(e.id), color: e.color, icon: e.icon }));
  filters.push({ id: 'birthplaces', type: 'points', name: 'Where writers were born', icon: '✍️', desc: 'Every writer of the pack, coloured by era', categories: eraCats,
    points: D.authors.filter((a) => a.birthAt).map((a) => ({ name: a.name, at: a.birthAt, cat: a.era, item: a.id })) });
  filters.push({ id: 'settings', type: 'points', name: 'Where books are set', icon: '🗺️', desc: 'The world of the books, coloured by the era they were written in', categories: eraCats,
    points: D.works.filter((w) => w.setting?.at).map((w) => ({ id: `s-${w.id}`, name: w.title, at: w.setting.at, cat: w.era, item: w.id })) });
  // The story time of each book: when it happens, not when it was written.
  const storyEra = (y) => ERAS.find((e) => y >= e.start && y < e.end)?.id ?? 'antiquity';
  filters.push({ id: 'story-time', type: 'points', name: 'Books by the time they happen', icon: '⌛', desc: 'Settings coloured by the story’s own time: Troy, medieval Paris, Napoleon’s Russia…', categories: eraCats,
    points: D.works.filter((w) => w.setting?.at && w.setting.from != null).map((w) => ({ id: `t-${w.id}`, name: w.title, at: w.setting.at, cat: storyEra(w.setting.from), item: w.id, date: w.setting.from < 0 ? `-${String(-w.setting.from).padStart(4, '0')}` : String(w.setting.from).padStart(4, '0'), text: `${w.setting.place}, ${K.setWhen(w.setting)}.` })) });
  filters.push({ id: 'places-in-books', type: 'points', name: 'Places inside the books', icon: '📍', desc: 'Inns, castles, islands and streets the books visit', categories: eraCats,
    points: D.works.flatMap((w) => w.places.map((p, k) => ({ id: `p-${w.id}-${k}`, name: `${p.name} (${w.title})`, at: p.at, cat: w.era, item: w.id, text: p.role }))) });
  const placedChars = D.characters.filter((c) => c.at);
  if (placedChars.length >= 10) filters.push({ id: 'characters', type: 'points', name: 'Characters on the map', icon: '🎭', desc: 'Where the great characters live and act', categories: eraCats,
    points: placedChars.map((c) => ({ name: c.name, at: c.at, cat: K.workById.get(c.work)?.era ?? 'realism', item: c.id })) });
  const kinds = { house: ['Writers’ houses', '#c2255c', '🏠'], museum: ['Museums', '#1971c2', '🏛️'], library: ['Libraries', '#2f9e44', '📚'], theatre: ['Theatres', '#e8590c', '🎭'], cafe: ['Cafés', '#7048e8', '☕'], grave: ['Graves', '#495057', '🪦'], bookshop: ['Bookshops', '#0c8599', '📖'], landmark: ['Landmarks of books', '#d6336c', '📍'], school: ['Schools', '#5c940d', '🎓'], monument: ['Monuments', '#868e96', '🗿'] };
  const lp = D.places.lit.filter((p) => okLonLat(p.at));
  if (lp.length) filters.push({ id: 'literary-places', type: 'points', name: 'Houses, libraries, theatres and cafés', icon: '🏛️', desc: 'The places of literature',
    categories: Object.entries(kinds).map(([id, [name, color, icon]]) => ({ id, name, color, icon })), points: lp.map((p) => ({ name: plain(p.name), at: p.at, cat: kinds[p.kind] ? p.kind : 'landmark', item: `place-${slug(p.id)}` })) });
  const cs = D.places.cities.filter((c) => okLonLat(c.at));
  if (cs.length) filters.push({ id: 'cities', type: 'points', name: 'Literary cities', icon: '🏙️', desc: 'Cities that books built', points: cs.map((c) => ({ name: plain(c.name), at: c.at, icon: '🏙️', item: `city-${slug(c.id)}` })) });
  const days = D.places.days.filter((d) => okLonLat(d.at) && d.date);
  if (days.length) filters.push({ id: 'days-in-fiction', type: 'points', name: 'Days in fiction', icon: '📅', desc: 'Bloomsday and the other dates books give', points: days.map((d) => ({ name: plain(d.title), at: d.at, date: String(d.date), icon: '📅', item: `day-${slug(d.id)}` })) });
  // The journeys as lines (GeoJSON), coloured by era, named by the book.
  const feats = [];
  for (const w of D.works.filter((x) => x.journey.length >= 2)) feats.push({ type: 'Feature', properties: { name: w.title, era: w.era, by: w.author ? K.authorName(w.author) : 'Anonymous', stops: w.journey.map((p) => p.place).join(' → ') }, geometry: { type: 'LineString', coordinates: w.journey.map((p) => p.at) } });
  for (const s of D.journeys) {
    const pts = (s.steps ?? []).filter((st) => okLonLat(st.at) && s.kind !== 'history').map((st) => st.at);
    if (pts.length >= 3 && !feats.some((f) => fold(f.properties.name) === fold(s.work ?? s.name))) feats.push({ type: 'Feature', properties: { name: plain(s.name), era: K.workById.get(s.work)?.era ?? 'realism', by: s.author ? K.authorName(s.author) ?? '' : '', stops: (s.steps ?? []).map((st) => plain(st.place ?? st.title)).slice(0, 30).join(' → ') }, geometry: { type: 'LineString', coordinates: pts } });
  }
  if (feats.length >= 3) filters.push({ id: 'journeys', type: 'lines', name: 'Journeys of the books', icon: '🧳', desc: `${feats.length} routes: the Odyssey, the Canterbury pilgrims, Phileas Fogg…`, categories: eraCats, geojson: { type: 'FeatureCollection', features: feats }, colorBy: 'era', nameBy: 'name' });
  const count = {}, setCount = {}, nobel = {};
  for (const a of D.authors) if (a.country) { count[a.country] = (count[a.country] ?? 0) + 1; if (a.nobel) nobel[a.country] = (nobel[a.country] ?? 0) + 1; }
  for (const w of D.works) if (w.setting?.country) setCount[w.setting.country] = (setCount[w.setting.country] ?? 0) + 1;
  filters.push({ id: 'writers-per-country', type: 'countries', name: 'Writers born in each country', icon: '🗺️', desc: 'How many of the pack’s writers each country gave', unit: 'writers', colors: ['#fff0f6', '#a61e4d'], values: count });
  filters.push({ id: 'books-per-country', type: 'countries', name: 'Books set in each country', icon: '📚', desc: 'Where the pack’s books happen', unit: 'books', colors: ['#e7f5ff', '#1864ab'], values: setCount });
  if (Object.keys(nobel).length >= 3) filters.push({ id: 'nobel-per-country', type: 'countries', name: 'Nobel laureates of the pack', icon: '🏅', desc: 'Nobel Prizes in Literature by the writer’s birth country (the pack’s writers)', unit: 'prizes', colors: ['#fff9db', '#e67700'], values: nobel });
  const langOf = {};
  for (const a of D.authors) if (a.country && a.languages[0]) { const m = (langOf[a.country] ??= {}); m[a.languages[0]] = (m[a.languages[0]] ?? 0) + 1; }
  const main = Object.fromEntries(Object.entries(langOf).map(([c, m]) => [c, Object.entries(m).sort((x, y) => y[1] - x[1])[0][0]]));
  const langs = uniq(Object.values(main));
  const PAL = ['#c92a2a', '#1864ab', '#2b8a3e', '#e67700', '#5f3dc4', '#0b7285', '#a61e4d', '#5c940d', '#d9480f', '#364fc7', '#087f5b', '#862e9c', '#495057', '#e64980', '#74b816', '#1098ad'];
  if (langs.length >= 3) filters.push({ id: 'languages', type: 'countries', name: 'Languages of literature', icon: '🗣️', desc: 'The language most of each country’s writers in the pack wrote in', categories: langs.map((l, i) => ({ id: slug(l), name: l, color: PAL[i % PAL.length] })), values: Object.fromEntries(Object.entries(main).map(([c, l]) => [c, slug(l)])) });
  for (const e of ERAS) {
    const ps = D.authors.filter((a) => a.era === e.id && a.birthAt);
    if (ps.length >= 5) filters.push({ id: `era-${e.id}`, type: 'points', name: `${eraShort(e.id)} writers`, icon: e.icon, desc: `${eraName(e.id)}: where its writers were born`, categories: [{ id: e.id, name: eraShort(e.id), color: e.color }], points: ps.map((a) => ({ id: `${e.id}-${a.id}`, name: a.name, at: a.birthAt, cat: e.id, item: a.id })) });
  }
  log.push(`filters: ${filters.length}`);
  return filters;
}

export function buildAchievements(P) {
  const qids = new Set(P.quizzes.map((q) => q.id)), fids = new Set(P.fills.map((f) => f.id)), dids = new Set(P.decks.map((d) => d.id));
  const inGroup = (g) => P.quizzes.filter((q) => q.group === g).map((q) => q.id);
  const A = [];
  const add = (a) => A.push(a);
  add({ id: 'first-page', name: 'First page', icon: '📖', how: 'Finish any quiz of the pack', when: { quiz: 'any' } });
  add({ id: 'reader', name: 'Reader', icon: '📚', how: 'Play quiz rounds, tours, stories or dailies', when: { plays: 1 }, tiers: [10, 50, 200, 500] });
  if (qids.has('who-wrote')) add({ id: 'bookworm', name: 'Bookworm', icon: '🐛', how: 'A perfect round of “Who wrote it?”', when: { quiz: 'who-wrote', perfect: true } });
  if (qids.has('first-lines')) add({ id: 'opening-lines', name: 'Call me a reader', icon: '📜', how: 'A perfect round of “First lines”', when: { quiz: 'first-lines', perfect: true } });
  if (qids.has('set-where')) add({ id: 'atlas-of-fiction', name: 'Atlas of fiction', icon: '🗺️', how: 'A perfect round of “Where is it set?”', when: { quiz: 'set-where', perfect: true } });
  if (qids.has('journeys')) add({ id: 'fellow-traveller', name: 'Fellow traveller', icon: '🧳', how: 'At least 10 of 12 in “Follow the journey”', when: { quiz: 'journeys', score: 10 } });
  if (qids.has('who-says')) add({ id: 'ear-for-voices', name: 'An ear for voices', icon: '💬', how: 'At least 8 right in “Who says it?”', when: { quiz: 'who-says', score: 8 } });
  if (qids.has('music-books')) add({ id: 'books-in-music', name: 'Books in music', icon: '🎼', how: 'At least 8 right in “Which book is this music?”', when: { quiz: 'music-books', score: 8 } });
  const groups = [['Writers', 'who-is-who', 'Who’s who', '✍️', 8], ['Books', 'library', 'The library', '📚', 8], ['The map of books', 'cartographer', 'Cartographer of fiction', '🧭', 8], ['Characters', 'cast', 'The whole cast', '🎭', 8], ['Lines', 'by-heart', 'By heart', '📜', 8], ['Craft', 'craftsman', 'Master of the craft', '🪶', 9], ['History', 'historian', 'Literary historian', '🏛️', 9], ['Literatures of the world', 'world-reader', 'World reader', '🌐', 9], ['Eras', 'all-eras', 'Five thousand years', '⏳', 9]];
  for (const [g, id, name, icon, score] of groups) { const ids = inGroup(g); if (ids.length) add({ id, name, icon, how: `Every quiz of “${g}” with at least ${score} right`, when: { quizzes: ids, score } }); }
  for (const z of P.quizzes.filter((q) => q.group === 'Eras')) add({ id: `master-${z.id}`, name: `${z.name.replace(/ \(.*\)$/, '')} expert`, icon: z.icon, how: `At least 10 of 12 in “${z.name}”`, when: { quiz: z.id, score: 10 } });
  for (const z of P.quizzes.filter((q) => q.group === 'Literatures of the world')) add({ id: `master-${z.id}`, name: `Reader of ${z.name.replace(/^The /, 'the ')}`, icon: z.icon, how: `At least 10 of 12 in “${z.name}”`, when: { quiz: z.id, score: 10 } });
  for (const g of uniq(P.tours.filter((t) => t.group?.startsWith('Lessons: ')).map((t) => t.group))) {
    const name = g.replace('Lessons: ', '');
    add({ id: `lessons-${slug(name)}`, name: `Studied: ${name}`, icon: '🎓', how: `Follow every lesson of “${name}” to the end`, when: { tours: P.tours.filter((t) => t.group === g).map((t) => t.id) } });
    const lq = inGroup(`Lesson quizzes: ${name}`);
    if (lq.length) add({ id: `lessonq-${slug(name)}`, name: `Graduate: ${name}`, icon: '🧑‍🎓', how: `Pass every “${name}” lesson quiz with at least 7 right`, when: { quizzes: lq, score: 7 } });
  }
  add({ id: 'pilgrim', name: 'Literary pilgrim', icon: '🧭', how: 'Follow guided tours to their end', when: { tour: 'any', times: 1 }, tiers: [3, 10, 30, 60] });
  const city = P.tours.filter((t) => t.group === 'Literary cities').map((t) => t.id);
  if (city.length) add({ id: 'cities', name: 'Cities of letters', icon: '🏙️', how: 'Every literary city tour', when: { tours: city } });
  const jt = P.tours.filter((t) => t.group === 'Journeys in books').map((t) => t.id);
  if (jt.length) add({ id: 'all-journeys-tours', name: 'Around the world in books', icon: '🎈', how: 'Follow every journey tour', when: { tours: jt } });
  for (const g of uniq(P.stories.map((s) => s.group))) {
    const ids = P.stories.filter((s) => s.group === g).map((s) => s.id);
    if (ids.length < 2) continue;
    add({ id: `stories-${slug(g)}`, name: g.startsWith('Lives: ') ? `${g.slice(7)} lives` : g, icon: g.startsWith('Lives') ? '✍️' : g === 'Journeys' ? '🧳' : '📜', how: `Read every story of “${g}” in Time travel`, when: { stories: ids } });
  }
  if (fids.has('homelands')) { add({ id: 'homelands', name: 'Homelands', icon: '🗺️', how: 'Find every great writer’s homeland', when: { fill: 'homelands' } }); add({ id: 'homelands-3', name: 'Homelands, three stars', icon: '⭐', how: 'All the great writers’ homelands at the first try', when: { fill: 'homelands', stars: 3 } }); }
  if (fids.has('settings')) add({ id: 'settings-fill', name: 'The world of books', icon: '🌍', how: 'Fill the map with where the great books are set', when: { fill: 'settings' } });
  add({ id: 'map-of-letters', name: 'The map of letters', icon: '🧭', how: 'Complete every Fill the map set of the pack', when: { all: P.fills.map((f) => ({ fill: f.id })) } });
  if (dids.has('terms-1')) add({ id: 'vocabulary', name: 'Vocabulary', icon: '📖', how: 'Master literary terms (right on three different days)', when: { deck: 'terms-1', mastered: 10 }, tiers: [10, 40, 80] });
  if (dids.has('who-wrote')) add({ id: 'canon-deck', name: 'The canon by heart', icon: '✍️', how: 'Master “Who wrote it?” cards', when: { deck: 'who-wrote', mastered: 25 }, tiers: [25, 100, 200] });
  if (dids.has('first-lines')) add({ id: 'first-lines-deck', name: 'Openings by heart', icon: '📜', how: 'Master the first lines', when: { deck: 'first-lines', mastered: 20 }, tiers: [20, 60] });
  if (dids.has('characters')) add({ id: 'characters-deck', name: 'Old friends', icon: '🎭', how: 'Master the characters deck', when: { deck: 'characters', mastered: 25 }, tiers: [25, 100] });
  if (P.dailies.length) { add({ id: 'daily', name: 'A page a day', icon: '🗓️', how: 'Play the pack’s daily challenges', when: { daily: 1 }, tiers: [7, 30, 100, 365] }); add({ id: 'streak', name: 'Habitual reader', icon: '📆', how: 'Daily challenges on days in a row', when: { streak: 3 }, tiers: [3, 7, 30] }); }
  if (P.filters.some((f) => f.id === 'settings')) add({ id: 'explorer', name: 'Explorer of fiction', icon: '📍', how: 'Open books’ cards on the map (the settings filter)', when: { seen: 'settings', count: 10 }, tiers: [10, 50, 150] });
  if (P.filters.some((f) => f.id === 'literary-places')) add({ id: 'visitor', name: 'Visitor', icon: '🏠', how: 'Open the cards of writers’ houses, libraries and theatres', when: { seen: 'literary-places', count: 10 }, tiers: [10, 40] });
  for (const [id, name, icon, score] of [['exam-reader', 'Well read', '🥉', 15], ['exam-scholar', 'Scholar', '🥈', 20], ['exam-master', 'Man or woman of letters', '🥇', 25]])
    if (qids.has(id)) add({ id: `passed-${id}`, name, icon, how: `At least ${score} right in “${P.quizzes.find((q) => q.id === id).name}”`, when: { quiz: id, score } });
  add({ id: 'master', name: 'Master of world literature', icon: '👑', how: 'Earn every other achievement of the pack', when: { achievements: 'all' }, secret: true });
  void GENRE_NAMES;
  return A;
}
