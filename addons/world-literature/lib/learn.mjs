// Guided tours (the lessons, literary cities, writers' houses and libraries, the settings of each era's books, every
// journey a book makes) and Time-travel stories: every writer's life (with the books they wrote where they wrote them),
// "the world of" the writers Mundora already tells the life of (their books' settings in story time), each book that
// travels (the characters' journey, step by step on the map, its trail kept), the journeys and histories written for
// the pack (history through novels, wars, cities that books built), and how each form was born and changed. Music of the
// time and place plays under every tour and story.
import { ERAS, eraName, eraShort, GENRE_NAMES } from './data.mjs';
import { fmtYear, exampleText, resolveWork } from './core.mjs';
import { playlists } from './quizzes.mjs';
import { yearOf, plain, cap, slug, fold, uniq, okLonLat, round4, cleanDate, dateKey } from '../../shared/util.mjs';

const km = (a, b) => { const R = 6371, t = Math.PI / 180; const dLat = (b[1] - a[1]) * t, dLon = (b[0] - a[0]) * t; const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const yd = (y) => (y == null ? null : y < 0 ? `-${String(-y).padStart(4, '0')}` : String(y).padStart(4, '0'));
const GROUP_NAMES = { craft: 'The craft of literature', eras: 'The eras', traditions: 'Traditions of the world', forms: 'Forms and genres' };

export function buildLessons(D, K, log) {
  const music = playlists(D, K);
  const lessons = [], seen = new Set();
  for (const l of D.learning.lessons) {
    if (!l?.id || !Array.isArray(l.pages) || !l.pages.length || seen.has(l.id)) continue;
    seen.add(l.id);
    const groupName = GROUP_NAMES[l.group] ?? (l.group ? String(l.group) : 'Lessons');
    const eraId = ERAS.find((e) => l.id.includes(e.id) || fold(l.name).includes(fold(eraShort(e.id))))?.id;
    const stops = [];
    for (const pg of l.pages) {
      if (!pg?.title || !pg.text) continue;
      const at = okLonLat(pg.at) ? round4(pg.at) : stops.length ? stops[stops.length - 1].at : [10, 40];
      const ex = pg.example ? exampleText(D, pg.example) : null;
      const stop = { title: cap(pg.title, 80), text: cap(ex ? `${pg.text} ${ex}` : pg.text, 900), at, zoom: Math.min(16, Math.max(2, pg.zoom ?? 5)), icon: l.icon ?? '🎓' };
      const w = pg.example ? resolveWork(D, pg.example) : null;
      if (pg.term && K.itemIds.has(`term-${slug(pg.term)}`)) stop.item = `term-${slug(pg.term)}`;
      else if (w) stop.item = w.id;
      if (w?.music?.length) stop.sound = w.music[0].clip;
      stops.push(stop);
    }
    if (!stops.length) continue;
    // Music of the lesson's time and place: its era's, or its first page's region.
    const y0 = eraId ? null : null;
    void y0;
    const musicList = eraId ? music.era[eraId] : music.mixed;
    lessons.push({ id: l.id.startsWith('lesson') ? slug(l.id) : `lesson-${slug(l.id)}`, name: cap(l.name, 60), icon: l.icon ?? '🎓', groupName, level: l.level ?? 1, desc: cap(l.desc ?? '', 140), stops, musicList, quiz: l.quiz ?? [] });
  }
  const order = Object.values(GROUP_NAMES);
  lessons.sort((a, b) => ((order.indexOf(a.groupName) + 99) % 99) - ((order.indexOf(b.groupName) + 99) % 99) || a.level - b.level);
  log.push(`lessons: ${lessons.length}`);
  return lessons;
}

export function buildTours(D, K, lessons, log) {
  const music = playlists(D, K);
  const tours = lessons.map((l) => ({ id: l.id, group: `Lessons: ${l.groupName}`, name: l.name, icon: l.icon, desc: l.desc || `A lesson in ${l.stops.length} stops`, music: l.musicList, volume: 0.3, stops: l.stops }));
  const wy = (w) => yearOf(w.year);
  const label = (w) => `${w.title}${w.author ? ` (${K.short(w.author)}${wy(w) != null ? `, ${fmtYear(wy(w))}` : ''})` : wy(w) != null ? ` (${fmtYear(wy(w))})` : ''}`;
  const workStop = (w, icon = '📖') => ({ title: cap(label(w), 80), text: cap([w.setting?.text || w.plot, w.why].filter(Boolean).join(' '), 650), at: w.setting.at, zoom: 7, icon, item: w.id, ...(w.music?.length ? { sound: w.music[0].clip } : {}) });

  // ---- Literary cities: the city's story, then its places and the books set there, in time order
  for (const c of D.places.cities) {
    if (!c?.id || !okLonLat(c.at)) continue;
    const near = (p) => p && km(p, c.at) < 30;
    const ps = D.places.lit.filter((p) => okLonLat(p.at) && near(p.at));
    const ws = D.works.filter((w) => w.setting?.at && near(w.setting.at)).sort((a, b) => (a.setting.from ?? wy(a) ?? 0) - (b.setting.from ?? wy(b) ?? 0));
    const births = D.authors.filter((a) => near(a.birthAt));
    if (ps.length + ws.length + births.length < 4) continue;
    const stops = [{ title: plain(c.name), text: cap(c.details || c.text, 700), at: round4(c.at), zoom: 11, icon: '🏙️', item: `city-${slug(c.id)}` }];
    for (const p of ps.slice(0, 10)) stops.push({ title: plain(p.name), text: cap(p.details || p.text, 600), at: round4(p.at), zoom: 16, icon: '📍', item: `place-${slug(p.id)}` });
    for (const w of ws.slice(0, 12)) stops.push({ ...workStop(w), zoom: 12, title: cap(`Set here: ${label(w)}`, 80) });
    for (const a of births.slice(0, 8)) stops.push({ title: cap(`Born here: ${a.name}`, 80), text: cap(a.text, 500), at: a.birthAt, zoom: 12, icon: '✍️', item: a.id });
    const country = D.iso(c.country);
    tours.push({ id: `city-${slug(c.id)}`, group: 'Literary cities', name: plain(c.name), icon: '🏙️', desc: `${ws.length} books set here, ${births.length} writers born here`, music: K.musicFor({ year: 1850, country, n: 16 }), volume: 0.3, stops });
  }
  // ---- Houses, libraries, theatres, cafés: one tour per kind, west to east
  const KIND_NAMES = { house: ['Writers’ houses', '🏠'], museum: ['Literary museums', '🏛️'], library: ['Great libraries', '📚'], theatre: ['Theatres', '🎭'], cafe: ['Literary cafés', '☕'], grave: ['Where writers rest', '🪦'], bookshop: ['Bookshops', '📖'], landmark: ['Landmarks of books', '📍'] };
  for (const [kind, [name, icon]] of Object.entries(KIND_NAMES)) {
    const ps = D.places.lit.filter((p) => p.kind === kind && okLonLat(p.at)).sort((a, b) => a.at[0] - b.at[0]);
    if (ps.length < 4) continue;
    tours.push({ id: `places-${kind}`, group: 'Literary places', name, icon, desc: `${ps.length} places around the world`, music: music.calm, volume: 0.3,
      stops: ps.map((p) => ({ title: plain(p.name), text: cap(p.details || p.text, 650), at: round4(p.at), zoom: 15, icon, item: `place-${slug(p.id)}` })) });
  }
  // ---- Where the books of each era are set, in the order of their story time
  for (const e of ERAS) {
    const ws = D.works.filter((w) => w.era === e.id && w.setting?.at && w.level <= 2).sort((a, b) => (a.setting.from ?? wy(a) ?? 0) - (b.setting.from ?? wy(b) ?? 0));
    if (ws.length < 5) continue;
    tours.push({ id: `settings-${e.id}`, group: 'Books on the map', name: `Where ${eraShort(e.id)} books are set`, icon: e.icon, desc: `${ws.length} books, in the order of their story time`, music: music.era[e.id], volume: 0.3,
      stops: ws.slice(0, 60).map((w) => ({ ...workStop(w), title: cap(`${label(w)}${w.setting.from != null ? `: ${K.setWhen(w.setting)}` : ''}`, 80) })) });
  }
  // ---- A journey per book (the book's own stops), and the places of each great book
  for (const w of D.works.filter((x) => x.journey.length >= 4)) {
    const country = w.setting?.country ?? D.authorById.get(w.author)?.country;
    const stops = w.journey.map((p, k) => ({ title: cap(`${k + 1}. ${p.place}`, 80), text: cap(p.text || `${w.title}: ${p.place}.`, 650), at: p.at, zoom: 6, icon: '🧭', item: w.id, ...(k > 0 ? { route: [w.journey[k - 1].at, p.at] } : {}) }));
    stops.unshift({ title: cap(label(w), 80), text: cap(`${w.plot} ${w.why}`, 700), at: w.journey[0].at, zoom: 4, icon: '📖', item: w.id, ...(w.music?.length ? { sound: w.music[0].clip } : {}) });
    tours.push({ id: `journey-${slug(w.id)}`, group: 'Journeys in books', name: cap(w.title, 60), icon: '🧳', desc: `${w.journey.length} stops${w.author ? `, by ${K.authorName(w.author)}` : ''}`, music: w.music?.length ? uniq([...w.music.map((m) => m.track), ...K.musicFor({ year: wy(w) ?? 1800, country, n: 10 })]) : K.musicFor({ year: wy(w) ?? 1800, country, n: 12 }), volume: 0.3, stops });
  }
  // ---- Writers' birthplaces per era
  for (const e of ERAS) {
    const as = D.authors.filter((a) => a.era === e.id && a.birthAt).sort((a, b) => (yearOf(a.born) ?? 0) - (yearOf(b.born) ?? 0));
    if (as.length < 5) continue;
    tours.push({ id: `birthplaces-${e.id}`, group: 'Birthplaces', name: `Where ${eraShort(e.id)} writers were born`, icon: e.icon, desc: `${as.length} writers`, music: music.era[e.id], volume: 0.3,
      stops: as.slice(0, 60).map((a) => ({ title: `${a.name}${a.born ? ` (${fmtYear(yearOf(a.born))}${a.died ? `–${fmtYear(yearOf(a.died))}` : ''})` : ''}`, text: cap(`Born in ${a.birthplace}. ${a.text}`, 600), at: a.birthAt, zoom: 7, icon: '✍️', item: a.id })) });
  }
  // ---- Books in music: from the book's place to the music it became
  const inspired = D.works.filter((w) => w.music?.length && (w.setting?.at || w.published?.at)).sort((a, b) => (wy(a) ?? 0) - (wy(b) ?? 0));
  if (inspired.length >= 4) tours.push({ id: 'books-in-music', group: 'Books in music', name: 'Books that became music', icon: '🎼', desc: `${inspired.length} books and the operas, symphonic poems and songs they inspired`, volume: 0.25,
    stops: inspired.map((w) => ({ title: cap(label(w), 80), text: cap(`${w.music.map((m) => `${m.composer}: ${m.title}${m.year ? ` (${m.year})` : ''}`).join('; ')}. ${w.plot}`, 650), at: w.setting?.at ?? w.published.at, zoom: 6, icon: '🎼', item: w.id, sound: { ...w.music[0].clip }, seconds: 35 })) });
  log.push(`tours: ${tours.length}`);
  return tours;
}

/**
 * The dates of a journey's stops: the book's own where it gives them, those between two of them spread evenly (by day
 * when both are full dates), and the rest over the story's span.
 */
function journeyDates(stops, y0, span) {
  const n = stops.length;
  const out = stops.map((p) => p.date ?? null);
  const full = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? '');
  const known = out.map((d, k) => (d ? k : -1)).filter((k) => k >= 0);
  for (let k = 0; k < n; k++) {
    if (out[k]) continue;
    const a = known.filter((i) => i < k).pop(), b = known.find((i) => i > k);
    if (a != null && b != null && full(out[a]) && full(out[b])) {
      const t0 = Date.parse(out[a]), t1 = Date.parse(out[b]);
      out[k] = new Date(t0 + ((t1 - t0) * (k - a)) / (b - a)).toISOString().slice(0, 10);
    } else if (a != null && b != null) out[k] = yd(Math.round(yearOf(out[a]) + ((yearOf(out[b]) - yearOf(out[a])) * (k - a)) / (b - a)));
    else if (a != null) out[k] = out[a];
    else out[k] = yd(Math.round(y0 + (span * k) / Math.max(1, n - 1)));
  }
  return out;
}

/** A recording every few steps (the story's own sounds first), so a story is never silent for long. */
function fillMusic(steps, list) {
  let since = 3, k = 0;
  for (const st of steps) { if (st.audio) { since = 0; continue; } if (++since < 4 || !list.length) continue; st.audio = list[k++ % list.length]; since = 0; }
}

export function buildStories(D, K, log) {
  const music = playlists(D, K);
  const stories = [];
  const eraColor = (id) => ERAS.find((e) => e.id === id)?.color ?? '#c2255c';
  const wy = (w) => yearOf(w.year);
  const showable = (id) => { const it = K.items.find((x) => x.id === id); return !!it?.at; };
  const itemSet = new Set(K.items.filter((x) => x.at).map((x) => x.id));

  // ---- writers' lives, their books where they were written and where they are set
  for (const a of D.authors) {
    const life = a.life.map((e, i) => ({ e, i })).sort((x, y) => dateKey(x.e.date) - dateKey(y.e.date) || x.i - y.i).map((x) => x.e);
    if (life.length < 5) continue;
    const own = D.works.filter((w) => w.author === a.id);
    const list = K.musicFor({ year: yearOf(a.born) != null ? yearOf(a.born) + 30 : 1800, country: a.country, n: 14 });
    const steps = [];
    let prev = null;
    for (const [k, e] of life.entries()) {
      const at = e.at ?? prev ?? a.birthAt;
      const st = { date: e.date, title: cap(e.title, 80), text: cap(e.text, 650) };
      if (at) { st.at = at; st.zoom = k === 0 ? 5 : 6; st.areas = { life: { circle: { at, km: 60 } } }; }
      if (prev && at && km(prev, at) > 25) st.moves = [{ side: 'life', path: [prev, at], by: km(prev, at) > 1500 ? ((yearOf(e.date) ?? 0) > 1930 ? 'air' : 'sea') : 'land', label: cap(`To ${e.place || 'a new place'}`, 50) }];
      const ws = e.works.map((id) => K.workById.get(id)).filter(Boolean);
      const show = [...(k === 0 && a.birthAt ? [a.id] : []), ...ws.filter((w) => itemSet.has(w.id)).map((w) => w.id)];
      if (show.length) st.show = uniq(show).slice(0, 4);
      if (ws.length) st.details = cap(ws.map((w) => `${w.title}${wy(w) != null ? ` (${fmtYear(wy(w))})` : ''}: ${w.plot || w.why}`).join(' '), 1600);
      const m = ws.find((w) => w.music?.length);
      if (m) st.audio = m.music[0].track;
      steps.push(st);
      if (at) prev = at;
    }
    // The books set far from the writer's life: an extra step for each great one, at its date.
    for (const w of own.filter((x) => x.level === 1 && x.setting?.at && wy(x) != null && !life.some((e) => e.works.includes(x.id)))) {
      steps.push({ date: yd(wy(w)), title: cap(`${w.title}`, 80), text: cap(`${w.plot} ${w.setting.text ? `It is set in ${w.setting.place}: ${w.setting.text}` : ''}`, 650), at: w.setting.at, zoom: 5, show: [w.id], ...(w.music?.length ? { audio: w.music[0].track } : {}) });
    }
    steps.sort((x, y) => dateKey(x.date) - dateKey(y.date));
    fillMusic(steps, list);
    if (!steps[0].audio && list.length) steps[0].audio = list[0];
    stories.push({ id: `life-${a.id}`, group: `Lives: ${eraShort(a.era)}`, name: a.name, icon: '✍️', summary: cap(a.text, 300), start: steps[0].date, end: steps[steps.length - 1].date,
      sides: [{ id: 'life', name: a.name, color: eraColor(a.era) }], steps, _y: yearOf(a.born) ?? 0, _e: ERAS.findIndex((x) => x.id === a.era) });
  }
  // ---- the world of the writers Mundora already tells the life of: their books' settings, in story time
  for (const a of D.authors.filter((x) => x.appLife || x.life.length < 5)) {
    const ws = D.works.filter((w) => w.author === a.id && w.setting?.at).sort((x, y) => (x.setting.from ?? wy(x) ?? 0) - (y.setting.from ?? wy(y) ?? 0));
    if (ws.length < 3) continue;
    const list = K.musicFor({ year: yearOf(a.born) != null ? yearOf(a.born) + 30 : 1800, country: a.country, n: 12 });
    const steps = [];
    if (a.birthAt && a.born) steps.push({ date: a.born, title: cap(`${a.name} is born in ${a.birthplace}`, 80), text: cap(a.text, 650), at: a.birthAt, zoom: 5, show: [a.id], areas: { books: { circle: { at: a.birthAt, km: 60 } } } });
    for (const w of ws) {
      const d = w.setting.from != null ? yd(w.setting.from) : yd(wy(w));
      if (!d) continue;
      steps.push({ date: d, title: cap(`${w.title}${w.setting.from != null ? `: ${K.setWhen(w.setting)}` : ''}`, 80), text: cap(`${w.setting.text || w.setting.place}. ${w.plot}`, 650), at: w.setting.at, zoom: 6, show: [w.id],
        areas: { books: { circle: { at: w.setting.at, km: 80 } } }, ...(w.places.length ? { events: w.places.slice(0, 6).map((p) => ({ at: p.at, title: cap(p.name, 80), text: cap(p.role, 300), icon: '📍' })) } : {}), ...(w.music?.length ? { audio: w.music[0].track } : {}) });
    }
    steps.sort((x, y) => dateKey(x.date) - dateKey(y.date));
    if (steps.length < 5) continue;   // a birth and at least four books: a story worth travelling
    fillMusic(steps, list);
    if (!steps[0].audio && list.length) steps[0].audio = list[0];
    stories.push({ id: `world-of-${a.id}`, group: 'The world of their books', name: `The world of ${a.name}`, icon: '🌍', summary: cap(`The times and places where ${a.name}'s books happen, in the order of their story time.${a.appLife ? ` (${a.name}'s own life is in Mundora's Lives on the map.)` : ''}`, 300),
      start: steps[0].date, end: steps[steps.length - 1].date, sides: [{ id: 'books', name: `${K.short(a.id)}'s books`, color: eraColor(a.era) }], steps, trail: false, _y: 9999, _e: 99 });
  }
  // ---- each book that travels: its characters' journey, with its trail
  // A book with a journey story written for the pack keeps that one only.
  const authored = new Set(D.journeys.map((j) => resolveWork(D, { author: j.author, title: j.work ?? j.name })?.id).filter(Boolean));
  for (const w of D.works.filter((x) => x.journey.length >= 4 && !authored.has(x.id))) {
    const y0 = w.setting?.from ?? wy(w) ?? 1800;
    const span = w.setting?.to != null && w.setting.to > y0 ? w.setting.to - y0 : 0;
    const dates = journeyDates(w.journey, y0, span);
    const steps = w.journey.map((p, k) => {
      const date = dates[k];
      const st = { date, title: cap(p.place, 80), text: cap(p.text || `${w.title}: ${p.place}.`, 650), at: p.at, zoom: 5, areas: { trip: { circle: { at: p.at, km: 50 } } } };
      if (k > 0) st.moves = [{ side: 'trip', path: [w.journey[k - 1].at, p.at], by: km(w.journey[k - 1].at, p.at) > 600 && !/road|walk|ride|land/i.test(p.text) ? 'sea' : 'land' }];
      if (k === 0) st.show = [w.id];
      return st;
    });
    // Dates must not go back: a step with its own date earlier than the step before takes that one's.
    for (let k = 1; k < steps.length; k++) if (dateKey(steps[k].date) < dateKey(steps[k - 1].date)) steps[k].date = steps[k - 1].date;
    const list = w.music?.length ? uniq([...w.music.map((m) => m.track), ...K.musicFor({ year: wy(w) ?? 1800, country: w.setting?.country, n: 8 })]) : K.musicFor({ year: wy(w) ?? 1800, country: w.setting?.country, n: 10 });
    steps[0].audio = list[0];
    fillMusic(steps, list);
    stories.push({ id: `journey-${slug(w.id)}`, group: 'Journeys', name: cap(w.title, 60), icon: '🧳', summary: cap(`${w.author ? `${K.authorName(w.author)}. ` : ''}${w.plot}`, 300), start: steps[0].date, end: steps[steps.length - 1].date,
      sides: [{ id: 'trip', name: cap(w.title, 40), color: eraColor(w.era) }], steps, trail: true, _y: y0, _e: 50 });
  }
  // ---- the journeys and histories written for the pack
  for (const s of D.journeys) {
    if (!s?.id || !Array.isArray(s.steps) || !s.steps.length) continue;
    const sides = (s.sides ?? []).filter((x) => x?.id && /^#[0-9a-f]{6}$/i.test(x.color ?? '')).map((x) => ({ id: slug(x.id), name: plain(x.name), color: x.color }));
    if (!sides.length) sides.push({ id: 'story', name: plain(s.name), color: '#c2255c' });
    const sideIds = new Set(sides.map((x) => x.id));
    const work = s.work ? resolveWork(D, { author: s.author, title: s.work }) : null;
    const steps = s.steps.map((st) => {
      const date = cleanDate(st.date);
      if (!date || !st.title) return null;
      const out = { date, title: cap(st.title, 80), text: cap(st.text ?? '', 650) };
      const q = st.quote && (st.quote.english || st.quote.original) ? `“${plain(st.quote.english || st.quote.original)}”${st.quote.speaker ? ` (${plain(st.quote.speaker)})` : ''}` : '';
      if (st.details || q) out.details = cap([q, st.details].filter(Boolean).join(' '), 1600);
      if (okLonLat(st.at)) { out.at = round4(st.at); out.zoom = Math.min(200, Math.max(1, st.zoom ?? 16)); }   // the map's own scale; closer than 200 its coasts are too coarse
      if (st.areas && typeof st.areas === 'object') {
        const a = {};
        for (const [sid, v] of Object.entries(st.areas)) {
          const id = slug(sid); if (!sideIds.has(id)) continue;
          if (v === null) { a[id] = null; continue; }
          const lst = (Array.isArray(v) ? v : [v]).map((x) => (typeof x === 'string' ? D.iso(x) : x?.circle && okLonLat(x.circle.at) ? { circle: { at: round4(x.circle.at), km: Math.min(2000, Math.max(1, x.circle.km ?? 100)) } } : x?.countries ? { countries: x.countries.map((y) => D.iso(y)).filter(Boolean) } : null)).filter((x) => x && (typeof x === 'string' || x.circle || x.countries?.length));
          if (lst.length) a[id] = lst;
        }
        if (Object.keys(a).length) out.areas = a;
      }
      const moves = (st.moves ?? []).map((m) => ({ ...(m.side && sideIds.has(slug(m.side)) ? { side: slug(m.side) } : {}), path: (m.path ?? []).filter(okLonLat).map(round4), by: ['land', 'sea', 'air'].includes(m.by) ? m.by : 'land', ...(m.label ? { label: cap(m.label, 50) } : {}) })).filter((m) => m.path.length >= 2);
      if (moves.length) out.moves = moves;
      const events = (st.events ?? []).filter((e) => e?.title && okLonLat(e.at)).map((e) => ({ at: round4(e.at), title: cap(e.title, 80), ...(e.text ? { text: cap(e.text, 400) } : {}), ...(e.icon ? { icon: e.icon } : {}) }));
      if (events.length) out.events = events.slice(0, 8);
      const pins = [...(st.writers ?? []).filter((id) => itemSet.has(id)), ...((st.works ?? []).map((x) => resolveWork(D, x)?.id).filter((id) => id && itemSet.has(id)))];
      if (pins.length) out.show = uniq(pins).slice(0, 6);
      return out;
    }).filter(Boolean);
    for (let k = 1; k < steps.length; k++) if (dateKey(steps[k].date) < dateKey(steps[k - 1].date)) { log.push(`story ${s.id}: step ${k} earlier than the one before (kept in the order written)`); steps[k].date = steps[k - 1].date; }
    if (!steps.length) continue;
    if (work && itemSet.has(work.id)) steps[0].show = uniq([...(steps[0].show ?? []), work.id]);
    const y = yearOf(steps[0].date) ?? 1800;
    const country = work?.setting?.country ?? null;
    const list = work?.music?.length ? uniq([...work.music.map((m) => m.track), ...K.musicFor({ year: wy(work) ?? y, country, n: 10 })]) : s.kind === 'history' ? music.mixed : K.musicFor({ year: work ? wy(work) ?? y : y, country, n: 12 });
    if (list.length) steps[0].audio = list[0];
    fillMusic(steps, list);
    const kind = s.kind === 'history' ? 'Histories in books' : s.kind === 'setting' ? 'Books in their time' : 'Journeys';
    stories.push({ id: `story-${slug(s.id)}`, group: kind, name: cap(s.name, 60), icon: s.icon ?? '📖', summary: cap(s.summary ?? '', 300), start: steps[0].date, end: steps[steps.length - 1].date, sides, steps, trail: s.kind !== 'history', _realZoom: true, _y: kind === 'Journeys' ? y : -9999, _e: kind === 'Journeys' ? 50 : -1 });
  }
  // ---- how each form was born and changed
  for (const f of D.learning.forms) {
    const tl = (f.timeline ?? []).filter((t) => t && Number.isFinite(t.year) && t.title).sort((a, b) => a.year - b.year);
    if (tl.length < 4) continue;
    const steps = tl.map((t) => {
      const st = { date: yd(Math.trunc(t.year)), title: cap(t.title, 80), text: cap(t.text ?? '', 650) };
      if (okLonLat(t.at)) { st.at = round4(t.at); st.zoom = 5; st.areas = { form: { circle: { at: round4(t.at), km: 120 } } }; }
      const pins = [t.author, resolveWork(D, t.work ? { author: t.author, title: t.work } : null)?.id].filter((id) => id && itemSet.has(id));
      if (pins.length) st.show = pins;
      return st;
    });
    fillMusic(steps, music.era[ERAS.find((e) => tl[0].year >= e.start && tl[0].year < e.end)?.id] ?? music.mixed);
    if (!steps[0].audio) steps[0].audio = music.mixed[0];
    stories.push({ id: `form-${slug(f.id)}`, group: 'How forms were born and changed', name: cap(`The life of ${/^the /i.test(f.name) ? plain(f.name).replace(/^The /, 'the ') : plain(f.name)}`, 60), icon: '📐',
      summary: cap(f.text ?? '', 260), start: steps[0].date, end: steps[steps.length - 1].date, sides: [{ id: 'form', name: plain(f.name), color: '#7048e8' }], steps, _y: tl[0].year, _e: 200 });
  }
  const gorder = (g) => (g.startsWith('Lives: ') ? 0 : g === 'The world of their books' ? 1 : g === 'Journeys' ? 2 : g === 'Books in their time' ? 3 : g === 'Histories in books' ? 4 : 5);
  stories.sort((a, b) => gorder(a.group) - gorder(b.group) || a._e - b._e || a._y - b._y);
  for (const s of stories) { delete s._y; delete s._e; if (s.trail === false) delete s.trail; }
  for (const s of stories) for (const st of s.steps) if (st.show) { st.show = st.show.filter(showable); if (!st.show.length) delete st.show; }
  log.push(`stories: ${stories.length}`);
  return stories;
}
