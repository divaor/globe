// The world-literature pack's catalogue: its items (writers, works, characters, literary places and cities, days in
// fiction, terms, movements, forms), its places, and its music: recordings of the time and place of each book (Mundora's
// own world-music recordings by region, the classical-music pack's checked recordings by period and country) and the
// music each book inspired (operas, symphonic poems, songs), all with their credits.
import fs from 'node:fs';
import path from 'node:path';
import { loadData as loadClassical } from '../../classical-music/lib/data.mjs';
import { buildCore as coreClassical } from '../../classical-music/lib/core.mjs';
import { GENRE_NAMES, eraName, eraShort, surnameOf, setShortNames } from './data.mjs';
import { yearOf, plain, cap, slug, fold, uniq, okLonLat, round4, shortHash } from '../../shared/util.mjs';

/** Mundora's own recordings of the world's music (public/data/music and books items), by the region they suit. */
const WORLD = {
  'seikilos-epitaph': 'greece-ancient', 'hurrian-hymn': 'near-east-ancient', guqin: 'china', pipa: 'china', erhu: 'china', abing: 'china',
  koto: 'japan', shamisen: 'japan', raga: 'india', sitar: 'india', tabla: 'india', oud: 'islamic', gamelan: 'southeast-asia',
  'gregorian-chant': 'medieval-europe', 'guido-of-arezzo': 'medieval-europe', 'hildegard-of-bingen': 'medieval-europe', perotin: 'medieval-europe', troubadours: 'medieval-europe',
  kalevala: 'finland', charango: 'andes', siku: 'andes', tango: 'river-plate', 'la-cumparsita': 'river-plate', 'el-choclo': 'river-plate', 'mi-noche-triste': 'river-plate',
  berimbau: 'brazil', capoeira: 'brazil', habanera: 'cuba', djembe: 'africa', spirituals: 'us-black', blues: 'us-black', 'fisk-jubilee-singers': 'us-black',
  'st-louis-blues': 'us-black', 'crazy-blues': 'us-black', 'maple-leaf-rag': 'us-black', ragtime: 'us-black', jazz: 'us-jazz', 'louis-armstrong': 'us-jazz', 'king-oliver': 'us-jazz',
  'great-highland-bagpipe': 'scotland', 'irish-dance': 'ireland', didgeridoo: 'australia', 'aloha-oe': 'pacific',
};
const REGION_OF_COUNTRY = {
  CHN: 'china', TWN: 'china', HKG: 'china', JPN: 'japan', IND: 'india', PAK: 'india', BGD: 'india', NPL: 'india', LKA: 'india',
  IRN: 'islamic', AFG: 'islamic', TJK: 'islamic', IRQ: 'islamic', SYR: 'islamic', LBN: 'islamic', EGY: 'islamic', SAU: 'islamic', TUR: 'islamic', MAR: 'islamic', TUN: 'islamic', DZA: 'islamic', AZE: 'islamic', UZB: 'islamic', SDN: 'islamic', PSE: 'islamic', JOR: 'islamic', YEM: 'islamic',
  IDN: 'southeast-asia', MYS: 'southeast-asia', THA: 'southeast-asia', FIN: 'finland', PER: 'andes', BOL: 'andes', ECU: 'andes', ARG: 'river-plate', URY: 'river-plate',
  BRA: 'brazil', CUB: 'cuba', NGA: 'africa', SEN: 'africa', MLI: 'africa', GIN: 'africa', GHA: 'africa', KEN: 'africa', ZAF: 'africa', BWA: 'africa', CMR: 'africa', CIV: 'africa', TZA: 'africa', UGA: 'africa', ETH: 'africa', MTQ: 'africa',
  IRL: 'ireland', AUS: 'australia', NZL: 'pacific',
};

export function buildCore(D, root, log) {
  const media = {};
  const items = [], itemIds = new Set(), places = [], placeIds = new Set();
  const add = (it) => { if (itemIds.has(it.id)) { log.push(`item ${it.id} twice`); return; } itemIds.add(it.id); items.push(it); };
  const addPlace = (p) => { if (!placeIds.has(p.id) && okLonLat(p.at)) { placeIds.add(p.id); places.push(p); } };
  const authorName = (id) => D.authorById.get(id)?.name ?? null;
  const shortNames = setShortNames(D.authors);
  const short = (id) => shortNames.get(id) ?? surnameOf(D.authorById.get(id));
  const byLine = (w) => (w.author ? authorName(w.author) : `Anonymous${w.tradition ? ` (${w.tradition})` : ''}`);

  // ---- music: the classical pack's checked recordings, and the app's world recordings
  const clog = [];
  const C = loadClassical(path.join(root, 'addons/classical-music/data'), root, clog);
  const KC = coreClassical(C, { unverified: false }, clog);
  const useClassical = (mid) => { if (!mid) return null; const id = mid.replace(/^@/, ''); if (!media[id] && KC.media[id]) media[id] = KC.media[id]; return media[id] ? `@${id}` : null; };
  const world = [];
  for (const f of ['music', 'books']) {
    let d; try { d = JSON.parse(fs.readFileSync(path.join(root, `public/data/${f}/items.json`), 'utf8')).items; } catch { continue; }
    for (const it of d) {
      const a = it.audio, region = WORLD[it.id];
      if (!a?.src || !a.license || !region) continue;
      const id = `w-${slug(it.id)}`;
      media[id] = { src: a.src, by: typeof a.by === 'string' ? a.by : a.by?.en ?? '', license: a.license, ...(a.page ? { page: a.page } : {}), title: plain(it.name?.en ?? it.id) };
      world.push({ id, region, year: yearOf(it.date) ?? 0 });
    }
  }
  const classicalTracks = KC.worksWithSound.map((w) => ({ w, track: KC.trackOf(w), year: yearOf(w.year) ?? null, country: C.composerById.get(w.composer)?.country ?? null, level: w.level })).filter((x) => x.track && x.year != null);
  /**
   * Music for a time and place: the world recordings of its region first, then classical recordings of its country and
   * nearest years, then of its years anywhere (several by a composer at most); up to n tracks.
   */
  const musicFor = ({ year, country, n = 12 }) => {
    const out = [];
    const region = REGION_OF_COUNTRY[country] ?? (year != null && year < 500 && ['GRC', 'ITA', 'TUR'].includes(country) ? 'greece-ancient' : year != null && year < 0 && ['IRQ', 'SYR', 'EGY', 'ISR'].includes(country) ? 'near-east-ancient' : null);
    const scot = country === 'GBR' ? null : null;
    for (const x of world) if (x.region === region) out.push(`@${x.id}`);
    if (year != null && year < 500 && !out.length) for (const x of world) if (x.region === 'greece-ancient' || x.region === 'near-east-ancient') out.push(`@${x.id}`);
    if (year != null && year >= 500 && year < 1400) for (const x of world) if (x.region === 'medieval-europe' && !REGION_OF_COUNTRY[country]) out.push(`@${x.id}`);
    const y = year ?? 1800;
    const per = new Map();
    const pickFrom = (xs) => {
      for (const x of xs) {
        if (out.length >= n) break;
        const k = per.get(x.w.composer) ?? 0; if (k >= 2) continue;
        const id = useClassical(x.track); if (!id || out.includes(id)) continue;
        per.set(x.w.composer, k + 1); out.push(id);
      }
    };
    const near = (x) => Math.abs(x.year - Math.max(1150, y)) + x.level * 8;
    if (country) pickFrom(classicalTracks.filter((x) => x.country === country).sort((a, b) => near(a) - near(b)).slice(0, 30));
    pickFrom(classicalTracks.slice().sort((a, b) => near(a) - near(b)).slice(0, 80));
    void scot;
    return uniq(out).slice(0, n);
  };
  /** The music a book inspired: the classical work's recording (a clip for questions, the whole track for stories). */
  /** The music a book inspired: with a free recording (clip and whole track), or named only. */
  const adaptationsOf = (w) => w.adaptations.map((a) => {
    const cw = KC.resolveWork({ composer: a.composer, work: a.title, catalog: a.catalog });
    const composer = C.composerById.get(cw?.composer ?? a.composer)?.name ?? null;
    if (!composer) return null;
    const clip = cw ? KC.clipOf(cw) : null, track = cw ? KC.trackOf(cw) : null;
    if (track) useClassical(track);
    return { kind: a.kind, title: cw?.name ?? a.title, composer, year: yearOf(cw?.year), work: cw?.id ?? null, ...(clip && track ? { clip, track } : {}) };
  }).filter(Boolean);

  // ---- writers
  for (const a of D.authors) {
    const facts = {};
    if (a.birthplace) facts['Born in'] = a.birthplace;
    if (a.deathplace) facts['Died in'] = a.deathplace;
    if (a.languages.length) facts['Wrote in'] = a.languages.join(', ');
    if (a.nobel) facts['Nobel Prize'] = a.nobel;
    if (a.penName && a.aka.length) facts['Real name'] = a.aka.find((x) => x.includes(' ')) ?? a.aka[0];
    for (const [k, v] of Object.entries(a.facts)) if (!(k in facts) && Object.keys(facts).length < 7) facts[k] = v;
    add({ id: a.id, name: a.name, cat: 'author', icon: a.gender === 'f' ? '✒️' : '✍️',
      tags: uniq([`level-${a.level}`, a.era, ...a.movements, a.gender === 'f' ? 'woman' : 'man', ...(a.nobel ? ['nobel'] : []), ...(a.penName ? ['pen-name'] : []), ...(a.life.length >= 5 ? ['biography'] : [])]),
      ...(a.birthAt ? { at: a.birthAt } : {}), ...(a.country ? { country: a.country } : {}), ...(a.born ? { date: a.born } : {}), ...(a.died ? { end: a.died } : {}), era: a.era,
      text: cap(a.text || `${a.name}, ${a.nationality} writer.`, 420), ...(a.details ? { details: cap(a.details, 1800) } : {}),
      ...(a.quote ? { quote: a.quote.english ? `${a.quote.english}${a.quote.original && a.quote.original !== a.quote.english ? ` (${a.quote.original})` : ''}` : a.quote.original } : {}),
      ...(Object.keys(facts).length ? { facts } : {}), ...(a.wiki ? { wiki: a.wiki } : {}), ...(a.aka.length ? { aka: a.aka.slice(0, 8) } : {}) });
  }
  // ---- works
  const setWhen = (s) => (s?.from != null ? `${s.approx ? 'around ' : ''}${fmtYear(s.from)}${s.to != null && s.to !== s.from ? `–${fmtYear(s.to)}` : ''}` : '');
  for (const w of D.works) {
    const facts = {};
    if (w.original && fold(w.original) !== fold(w.title)) facts['Original title'] = cap(w.original, 90);
    if (w.language) facts.Language = w.language;
    facts.Kind = GENRE_NAMES[w.genre];
    if (w.setting) facts['Set in'] = cap([w.setting.place, setWhen(w.setting)].filter(Boolean).join(', '), 100);
    if (w.published?.place) facts['First published in'] = w.published.place;
    const chars = D.characters.filter((c) => c.work === w.id).map((c) => c.name);
    if (chars.length) facts.Characters = cap(chars.join(', '), 120);
    const named = adaptationsOf(w);
    const ad = named.filter((x) => x.clip);
    w.music = ad;
    w.musicNamed = named;
    if (named.length) facts['Inspired the music'] = cap(named.map((x) => `${x.composer}: ${x.title}${x.year ? ` (${x.year})` : ''}`).join('; '), 160);
    const line = w.firstLine ?? w.quote;
    const quote = line ? (line.english ? `${line.english}${line.original && line.original !== line.english && line.original.length < 160 ? ` (${line.original})` : ''}` : line.original) : null;
    const details = [w.plot, w.details, w.setting?.text ? `Setting: ${w.setting.text}` : '', w.places.length ? `Places: ${w.places.map((p) => `${p.name} (${p.role})`).join('; ')}.` : ''].filter(Boolean).join(' ');
    add({ id: w.id, name: w.title, cat: 'work', icon: w.genre === 'epic' ? '⚔️' : GENRE_FAMILY_ICON(w.genre),
      ...(w.author ? { by: w.author } : { by: byLine(w) }),
      tags: uniq([`level-${w.level}`, w.era, `genre-${w.genre}`, ...w.movements, ...(w.setting?.at ? ['set'] : []), ...(w.firstLine ? ['first-line'] : []), ...(w.quote ? ['quote'] : []), ...(ad.length ? ['music'] : []),
        ...(w.journey.length >= 3 ? ['journey'] : []), ...(w.author && D.authorById.get(w.author)?.gender === 'f' ? ['by-woman'] : []), ...(w.author ? [] : ['anonymous'])]),
      ...(w.setting?.at ? { at: w.setting.at } : w.published?.at ? { at: w.published.at } : {}),
      ...(w.setting?.country ? { country: w.setting.country } : {}),
      ...(w.year ? { date: w.year } : {}), era: w.era,
      text: cap(w.why || w.plot || `${GENRE_NAMES[w.genre]} by ${byLine(w)}.`, 420), ...(details ? { details: cap(details, 1800) } : {}),
      ...(quote ? { quote: cap(quote, 400) } : {}), ...(ad.length ? { audio: ad[0].clip } : {}),
      facts, ...(w.wiki ? { wiki: w.wiki } : {}), ...(w.original && fold(w.original) !== fold(w.title) ? { aka: [w.original].filter((x) => x.length < 80) } : {}) });
  }
  // ---- characters
  for (const c of D.characters) {
    const w = D.works.find((x) => x.id === c.work);
    const at = c.at ?? w?.setting?.at ?? null;
    add({ id: c.id, name: c.name, cat: 'character', icon: '🎭', ...(c.author ? { by: c.author } : {}),
      tags: uniq([`level-${w?.level ?? 2}`, w?.era, ...(c.role ? [`role-${slug(c.role)}`] : [])].filter(Boolean)),
      ...(at ? { at } : {}), ...(w?.setting?.country ? { country: w.setting.country } : {}), era: w?.era,
      text: cap(c.text || `A character in ${w?.title}.`, 420),
      ...(c.quote ? { quote: c.quote.english ? `${c.quote.english}${c.quote.original && c.quote.original !== c.quote.english ? ` (${c.quote.original})` : ''}` : c.quote.original } : {}),
      facts: { 'Appears in': w?.title ?? '', ...(c.role ? { Role: c.role } : {}) } });
  }
  // ---- literary places, cities, days in fiction
  const kinds = { house: '🏠', museum: '🏛️', library: '📚', theatre: '🎭', cafe: '☕', grave: '🪦', bookshop: '📖', landmark: '📍', school: '🎓', monument: '🗿' };
  for (const c of D.places.cities) {
    if (!c?.id || !okLonLat(c.at)) continue;
    const id = `city-${slug(c.id)}`;
    addPlace({ id, name: plain(c.name), at: round4(c.at), zoom: c.zoom ?? 10, icon: '🏙️' });
    add({ id, name: plain(c.name), cat: 'city', icon: '🏙️', at: round4(c.at), ...(D.iso(c.country) ? { country: D.iso(c.country) } : {}), text: cap(c.text || c.name, 420), ...(c.details ? { details: cap(c.details, 1800) } : {}), wiki: plain(c.name) });
  }
  for (const p of D.places.lit) {
    if (!p?.id || !okLonLat(p.at)) continue;
    const id = `place-${slug(p.id)}`;
    addPlace({ id, name: plain(p.name), at: round4(p.at), zoom: 16, icon: kinds[p.kind] ?? '📍' });
    const ws = (p.works ?? []).map((r) => resolveWork(D, r)).filter(Boolean).map((w) => w.title);
    add({ id, name: plain(p.name), cat: 'place', icon: kinds[p.kind] ?? '📍', at: round4(p.at), ...(D.iso(p.country) ? { country: D.iso(p.country) } : {}),
      ...(p.opened && /^-?\d{1,4}$/.test(String(p.opened)) ? { date: String(p.opened) } : {}), tags: [`kind-${p.kind ?? 'landmark'}`],
      text: cap(p.text || p.name, 420), ...(p.details || ws.length ? { details: cap([p.details, ws.length ? `Books: ${ws.join('; ')}.` : ''].filter(Boolean).join(' '), 1800) } : {}),
      facts: { ...(p.city ? { City: plain(p.city) } : {}), ...((p.writers ?? []).length ? { Writers: cap(p.writers.map(authorName).filter(Boolean).join(', '), 100) } : {}) }, ...(p.wiki ? { wiki: p.wiki } : {}) });
  }
  for (const d of D.places.days) {
    if (!d?.id || !d.date || !okLonLat(d.at)) continue;
    add({ id: `day-${slug(d.id)}`, name: plain(d.title), cat: 'day', icon: '📅', at: round4(d.at), date: String(d.date), ...(d.author ? { by: d.author } : {}),
      text: cap(d.text || d.title, 420), facts: { ...(d.work ? { Book: plain(d.work) } : {}), ...(d.place ? { Place: plain(d.place) } : {}) } });
  }
  // ---- terms, movements, forms
  for (const t of D.learning.terms) {
    if (!t?.id || !t.term) continue;
    const ex = (t.examples ?? []).map((e) => exampleText(D, e)).filter(Boolean).slice(0, 2);
    add({ id: `term-${slug(t.id)}`, name: plain(t.term), cat: 'term', icon: '📖', tags: [`kind-${t.kind ?? 'other'}`, `level-${t.level ?? 1}`],
      text: cap(t.text || t.short, 420), ...(t.details || ex.length ? { details: cap([t.details, t.lang ? `Origin: ${t.lang}.` : '', ex.length ? `Example: ${ex.join(' ')}` : ''].filter(Boolean).join(' '), 1800) } : {}),
      ...(t.aka?.length ? { aka: t.aka.map(plain).slice(0, 6) } : {}), facts: { Meaning: cap(t.short ?? '', 120) } });
  }
  for (const m of D.learning.movements) {
    if (!m?.id || !m.name) continue;
    add({ id: `movement-${slug(m.id)}`, name: plain(m.name), cat: 'movement', icon: '🌊', ...(okLonLat(m.at) ? { at: round4(m.at) } : {}),
      ...(Number.isInteger(m.start) ? { date: String(m.start) } : {}), text: cap(m.text || m.name, 420), ...(m.details ? { details: cap(m.details, 1800) } : {}),
      facts: { ...(m.start ? { From: String(m.start) } : {}), ...(m.end ? { To: String(m.end) } : {}), ...(m.place ? { 'Born in': plain(m.place) } : {}) } });
  }
  for (const f of D.learning.forms) {
    if (!f?.id || !f.name) continue;
    add({ id: `form-${slug(f.id)}`, name: plain(f.name), cat: 'form', icon: '📐', ...(Number.isInteger(f.born) ? { date: String(f.born) } : {}),
      text: cap(f.text || f.name, 420), ...(f.details ? { details: cap(f.details, 1800) } : {}), facts: { ...(f.born != null ? { Born: fmtYear(f.born) } : {}), ...(f.fading ? { Faded: String(f.fading) } : {}) } });
  }
  return { media, items, places, itemIds, musicFor, adaptationsOf, authorName, short, byLine, setWhen, workById: new Map(D.works.map((w) => [w.id, w])), KC, C };
}

export const fmtYear = (y) => (y < 0 ? `${-y} BC` : String(y));
function GENRE_FAMILY_ICON(g) { return /tragedy|comedy|drama|play|noh|kabuki/.test(g) ? '🎭' : /poetry|ode|sonnet|ghazal|haiku|poem/.test(g) ? '🪶' : '📖'; }

/** A work named in the learning files ({author, title}), found among the pack's works. */
export function resolveWork(D, ref) {
  if (!ref) return null;
  if (typeof ref === 'string') return D.works.find((w) => w.id === ref) ?? null;
  if (ref.id) return D.works.find((w) => w.id === ref.id) ?? null;
  const t = fold(ref.title ?? ref.work ?? '');
  if (!t) return null;
  const list = D.works.filter((w) => !ref.author || w.author === ref.author || (ref.author === 'anon' && !w.author));
  return list.find((w) => fold(w.title) === t) ?? list.find((w) => w.original && fold(w.original) === t) ?? list.find((w) => fold(w.title).includes(t) || t.includes(fold(w.title))) ?? null;
}
/** An example's words: “line” (Writer, Work). */
export function exampleText(D, e) {
  if (!e) return null;
  const q = e.quote;
  const line = q ? (q.english ? `“${plain(q.english)}”${q.original && plain(q.original) !== plain(q.english) ? ` (${plain(q.original)})` : ''}` : q.original ? `“${plain(q.original)}”` : '') : '';
  const w = resolveWork(D, e);
  const who = [(e.author && D.authorById.get(e.author)?.name) || plain(e.authorName), w?.title ?? plain(e.title)].filter(Boolean).join(', ');
  const s = [line, who ? `(${who})` : '', e.note ? plain(e.note) : ''].filter(Boolean).join(' ');
  return s || null;
}
