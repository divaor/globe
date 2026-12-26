// The world-cinema pack's catalogue: its items (films, directors, characters, places a film lover can visit, film
// cities, days, terms, movements, genres), its places, and its music. Film scores are under copyright, so the music is of
// the film's time and place: the classical pack's checked recordings and Mundora's own of the world's music, and the
// classical pieces really heard in the films, all with their credits.
import { ERAS, GENRES, genreName, TRUTH, SOURCES, PRIZES, eraShort } from './data.mjs';
import { buildMusic } from '../../shared/music.mjs';
import { yearOf, plain, cap, slug, fold, uniq, okLonLat, round4 } from '../../shared/util.mjs';

export const fmtYear = (y) => (y < 0 ? `${-y} BC` : String(y));
export const km = (a, b) => { const R = 6371, t = Math.PI / 180; const dLat = (b[1] - a[1]) * t, dLon = (b[0] - a[0]) * t; const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(x))); };
export const KINDS = {
  location: ['Film locations', '🎬', '#e8590c'], landscape: ['Landscapes', '🏜️', '#c2255c'], set: ['Sets you can visit', '🏚️', '#7048e8'], studio: ['Studios', '🏭', '#1971c2'], cinema: ['Cinemas', '🍿', '#2f9e44'],
  festival: ['Festivals', '🏆', '#f08c00'], museum: ['Film museums', '🏛️', '#0c8599'], street: ['Streets and stairs', '🪜', '#5c940d'], building: ['Buildings', '🏢', '#495057'],
};

export function buildCore(D, root, log) {
  const media = {}, items = [], itemIds = new Set(), places = [], placeIds = new Set();
  const add = (it) => { if (itemIds.has(it.id)) { log.push(`item ${it.id} twice`); return; } itemIds.add(it.id); items.push(it); };
  const addPlace = (p) => { if (!placeIds.has(p.id) && okLonLat(p.at)) { placeIds.add(p.id); places.push(p); } };
  const { C, KC, useClassical, musicFor: timeMusic } = buildMusic(root, media);
  /** Music for a story's time and place; American films of the jazz age and film noir start with jazz, blues and ragtime. */
  const musicFor = ({ year, country, genre, n = 12 }) => timeMusic({ year: year == null ? 1900 : Math.min(year, 1928), country, n, regions: country === 'USA' && year >= 1890 && year < 1965 ? (genre === 'noir' || year >= 1918 ? ['us-jazz', 'us-black'] : ['us-black']) : [] });
  const setWhen = (s) => (s?.from != null ? `${s.approx ? 'around ' : ''}${fmtYear(s.from)}${s.to != null && s.to !== s.from ? `–${fmtYear(s.to)}` : ''}` : '');
  const setWords = (f) => [f.setting?.place, setWhen(f.setting)].filter(Boolean).join(', ');
  const label = (f) => `${f.title} (${f.year})`;
  /** The classical pieces heard in a film that have a free recording (a clip for questions, the whole track for stories). */
  const heard = (f) => f.music.map((m) => {
    const w = KC.resolveWork({ composer: m.composer, work: m.title, catalog: m.catalog });
    const composer = C.composerById.get(w?.composer ?? m.composer)?.name; if (!composer) return null;
    const clip = w ? KC.clipOf(w) : null, track = w ? KC.trackOf(w) : null;
    if (track) useClassical(track);
    return { title: w?.name ?? plain(m.title), composer, ...(clip && track ? { clip, track } : {}) };
  }).filter(Boolean);

  // ---- films
  for (const f of D.films) {
    f.heard = heard(f); f.sound = f.heard.filter((x) => x.clip);
    // Every film stands somewhere: where it is set, or else where it was shot, or else where its story goes.
    f.at = f.setting?.at ?? f.filmed.find((p) => !p.studio)?.at ?? f.places[0]?.at ?? f.filmed[0]?.at ?? null;
    const real = f.filmed.filter((p) => !p.studio);
    // Stand-ins: shot in another country than the one it shows (a story that also goes there itself does not count).
    f.standin = f.setting?.country ? real.filter((p) => p.as && p.country && p.country !== f.setting.country && !f.places.some((x) => km(x.at, p.at) < 250) && !fold(p.as).includes(fold(D.countries.get(p.country))) && !fold(p.place).split(' ').some((w) => w.length > 4 && fold(p.as).split(' ').includes(w))) : [];
    const facts = {};
    if (f.original) facts['Original title'] = cap(f.original, 90);
    if (f.by) facts.Director = cap(f.by, 90);
    facts.Kind = genreName(f.genre);
    if (setWords(f)) facts['Set in'] = cap(setWords(f), 100);
    if (f.filmed.length) facts['Filmed in'] = cap(f.filmed.map((p) => p.place).join('; '), 140);
    if (f.truth) facts['True story?'] = TRUTH[f.truth.kind][0];
    if (f.source && f.source !== 'original') facts['Based on'] = cap(f.sourceTitle ? `${f.sourceTitle}${f.sourceAuthor ? ` by ${f.sourceAuthor}` : ''}` : SOURCES[f.source], 110);
    if (f.awards.length) facts.Prizes = cap(uniq(f.awards.map((a) => PRIZES[a][1])).join('; '), 110);
    if (f.heard.length) facts['Classical music in it'] = cap(f.heard.map((m) => `${m.composer}: ${m.title}`).join('; '), 150);
    const details = [f.plot, f.truth?.text, f.setting?.text, f.making, f.filmed.some((p) => p.text || p.as) ? `Shot in ${f.filmed.map((p) => `${p.place}${p.as ? ` (as ${p.as})` : ''}${p.text ? `: ${p.text.replace(/\.$/, '')}` : ''}`).join('; ')}.` : '',
      f.characters.length ? `With ${f.characters.map((c) => `${c.actor ? `${c.actor} as ` : ''}${c.name}`).join(', ')}.` : ''].filter(Boolean).join(' ');
    add({ id: f.id, name: f.title, cat: 'film', icon: GENRES[f.genre]?.[1] ?? '🎬', ...(f.by ? { by: f.dirs.length === 1 ? f.dirs[0].id : f.by } : {}),
      tags: uniq([`level-${f.level}`, f.era, `genre-${f.genre}`, ...(f.movement ? [f.movement] : []), ...(f.truth ? [`truth-${f.truth.kind}`] : []), ...(f.setting?.at ? ['set'] : []), ...(real.length ? ['filmed'] : []), ...(f.standin.length ? ['stand-in'] : []), ...(f.travels ? ['journey'] : []), ...(f.sound.length ? ['music'] : []), ...(f.awards.length ? ['prize'] : []), ...(f.dirs.some((d) => d.gender === 'f') ? ['by-woman'] : [])]),
      ...(f.at ? { at: f.at } : {}), ...(f.setting?.country ? { country: f.setting.country } : {}), date: f.released ?? String(f.year), era: f.era,
      text: cap(f.why || f.plot || `${genreName(f.genre)} by ${f.by}.`, 420), ...(details ? { details: cap(details, 2400) } : {}), ...(f.line ? { quote: `${f.line.text}${f.line.original && fold(f.line.original) !== fold(f.line.text) ? ` (${f.line.original})` : ''}` } : {}),
      ...(f.sound.length ? { audio: f.sound[0].clip } : {}), facts, ...(f.wiki ? { wiki: f.wiki } : {}), ...(f.original && f.original.length < 80 ? { aka: [f.original] } : {}) });
  }
  // ---- directors
  for (const d of D.directors) {
    const own = d.films.map((id) => D.filmById.get(id));
    const first = own[0];
    add({ id: d.id, name: d.name, cat: 'director', icon: '🎬', tags: uniq([`level-${d.level}`, first.era, d.gender === 'f' ? 'woman' : 'man', ...(d.life.length ? ['biography'] : [])]), ...(d.birthAt ? { at: d.birthAt } : {}), ...(d.country ? { country: d.country } : {}),
      ...(d.born ? { date: d.born } : {}), ...(d.died ? { end: d.died } : {}), era: first.era, text: cap(d.text || `Director of ${own.slice(0, 4).map(label).join(', ')}.`, 420),
      details: cap([d.details, d.style.length ? `Marks of the style: ${d.style.join('; ')}.` : '', `In this pack: ${own.map(label).join(', ')}.`].filter(Boolean).join(' '), 2400),
      facts: { ...(d.birthplace ? { 'Born in': d.birthplace } : {}), ...(d.deathplace ? { 'Died in': d.deathplace } : {}), Films: String(own.length) } });
  }
  // ---- characters (the real people among them marked)
  const seen = new Set();
  D.characters = [];
  for (const f of D.films) for (const c of f.characters) {
    const id = `c-${slug(c.name)}-${slug(f.id)}`.slice(0, 80).replace(/-$/, ''); if (!slug(c.name) || seen.has(id)) continue; seen.add(id);
    D.characters.push({ ...c, id, film: f });
    add({ id, name: c.name, cat: 'character', icon: c.real ? '👤' : '🎭', tags: uniq([`level-${f.level}`, f.era, c.real ? 'real-person' : 'invented']), ...(f.at ? { at: f.at } : {}), ...(f.setting?.country ? { country: f.setting.country } : {}), era: f.era,
      text: cap(`${c.role ? `${c.role[0].toUpperCase()}${c.role.slice(1).replace(/\.$/, '')}, in` : 'In'} ${label(f)}${c.actor ? `, played by ${c.actor}` : ''}.${c.real ? ' A real person.' : ''}`, 420), facts: { Film: label(f), ...(c.actor ? { Actor: c.actor } : {}) } });
  }
  // ---- places to visit, film cities, days
  const names = (ids) => (ids ?? []).map((id) => D.filmById.get(id)).filter(Boolean).map(label);
  for (const c of D.places.cities) {
    const id = c.id.startsWith('city-') ? slug(c.id) : `city-${slug(c.id)}`; c.item = id;
    addPlace({ id, name: plain(c.name), at: round4(c.at), zoom: 10, icon: '🏙️' });
    add({ id, name: plain(c.name), cat: 'city', icon: '🏙️', at: round4(c.at), ...(D.iso(c.country) ? { country: D.iso(c.country) } : {}), text: cap(c.text || c.name, 420), details: cap([c.details, names(c.films).length ? `Films: ${names(c.films).join('; ')}.` : ''].filter(Boolean).join(' '), 2400), wiki: plain(c.name) });
  }
  for (const p of D.places.spots) {
    const id = `place-${slug(p.id)}`, k = KINDS[p.kind] ? p.kind : 'location'; p.item = id; p.kind = k;
    addPlace({ id, name: cap(p.name, 60), at: round4(p.at), zoom: k === 'landscape' ? 8 : 16, icon: KINDS[k][1] });
    add({ id, name: plain(p.name), cat: 'place', icon: KINDS[k][1], at: round4(p.at), ...(D.iso(p.country) ? { country: D.iso(p.country) } : {}), ...(/^\d{4}$/.test(String(p.opened ?? '')) ? { date: String(p.opened) } : {}), tags: [`kind-${k}`],
      text: cap(p.text || p.name, 420), details: cap([p.details, names(p.films).length ? `Films: ${names(p.films).join('; ')}.` : ''].filter(Boolean).join(' '), 2400), facts: { Kind: KINDS[k][0], ...(p.city ? { City: plain(p.city) } : {}) } });
  }
  for (const d of D.places.days) {
    const md = /^\d{2}-\d{2}$/.test(d.date ?? '') ? d.date : null, df = D.filmById.get(d.film), y = yearOf(d.year) ?? (d.kind === 'story' ? df?.setting?.from : null) ?? df?.year ?? null;
    const date = y != null && md ? `${y < 0 ? '-' : ''}${String(Math.abs(y)).padStart(4, '0')}-${md}` : null; if (!date || !okLonLat(d.at)) continue;
    const id = `day-${slug(d.id)}`; d.item = id; d.when = date;
    add({ id, name: cap(d.title, 100), cat: 'day', icon: '📅', at: round4(d.at), date, text: cap(d.text || d.title, 420), facts: { ...(d.film && D.filmById.get(d.film) ? { Film: label(D.filmById.get(d.film)) } : {}), ...(d.place ? { Place: plain(d.place) } : {}) } });
  }
  // ---- terms, movements, genres
  for (const t of D.learning.terms) {
    if (!t?.id || !t.term) continue;
    const ex = (t.examples ?? []).map((e) => { const f = D.filmById.get(e?.film); return f ? `${label(f)}${e.note ? `: ${plain(e.note).replace(/\.$/, '')}` : ''}` : null; }).filter(Boolean);
    add({ id: `term-${slug(t.id)}`, name: plain(t.term), cat: 'term', icon: '🎞️', tags: [`kind-${t.kind ?? 'other'}`, `level-${t.level ?? 1}`], text: cap(t.text || t.short, 420), details: cap([t.details, ex.length ? `See it in ${ex.join('; ')}.` : ''].filter(Boolean).join(' ') || t.short, 2400),
      ...(t.aka?.length ? { aka: t.aka.map(plain).filter(Boolean).slice(0, 6) } : {}), facts: { Meaning: cap(t.short ?? '', 120) } });
  }
  for (const m of D.learning.movements) {
    if (!m?.id || !m.name) continue;
    add({ id: `movement-${slug(m.id)}`, name: plain(m.name), cat: 'movement', icon: '🌊', ...(okLonLat(m.at) ? { at: round4(m.at) } : {}), ...(Number.isInteger(m.start) ? { date: String(m.start) } : {}), text: cap(m.text || m.name, 420),
      details: cap([m.details, m.hallmarks?.length ? `Hallmarks: ${m.hallmarks.map(plain).join('; ')}.` : '', names(m.films).length ? `Films: ${names(m.films).join('; ')}.` : ''].filter(Boolean).join(' '), 2400), facts: { ...(m.start ? { From: String(m.start) } : {}), ...(m.end ? { To: String(m.end) } : {}), ...(m.place ? { 'Born in': plain(m.place) } : {}) } });
  }
  for (const g of D.learning.genres) { if (g?.id && g.name) add({ id: `genre-${slug(g.id)}`, name: plain(g.name), cat: 'genre', icon: GENRES[g.id]?.[1] ?? '🎬', text: cap(g.text || g.name, 420), ...(g.details ? { details: cap(g.details, 2400) } : {}) }); }
  log.push(`films ${D.films.length}, with a setting ${D.films.filter((f) => f.setting?.at).length}, with a filming place ${D.films.filter((f) => f.filmed.length).length}, stand-ins ${D.films.filter((f) => f.standin.length).length}, journeys ${D.films.filter((f) => f.places.length >= 3).length}, with classical music ${D.films.filter((f) => f.sound.length).length}`);
  void eraShort; void ERAS;
  return { media, items, places, itemIds, musicFor, setWhen, setWords, label, names, KC, C };
}
