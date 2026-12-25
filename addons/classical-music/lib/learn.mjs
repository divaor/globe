// Guided tours (the lessons, city walks, opera houses, premieres) and Time-travel stories (every composer's life with
// their music, the thematic histories, and how each form was born and changed). Every tour has music, and every story
// plays recordings as it goes (a clip goes on over the next steps until a step brings a new one).
import { ERAS, eraName, eraShort } from './data.mjs';
import { rng, shuffle, yearOf, plain, cap, slug, fold, uniq, okLonLat, round4, cleanDate, dateKey } from './util.mjs';
import { playlists } from './quizzes.mjs';

const km = (a, b) => { const R = 6371, t = Math.PI / 180; const dLat = (b[1] - a[1]) * t, dLon = (b[0] - a[0]) * t; const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const words = (s) => String(s ?? '').split(/\s+/).filter(Boolean).length;

const GROUP_NAMES = { elements: 'Elements of music', theory: 'Theory (challenging)', eras: 'The eras', forms: 'Forms', traditions: 'Traditions' };

export function buildLessons(D, K, log) {
  const music = playlists(D, K);
  const all = [...D.learning.lessonsTheory, ...D.learning.lessonsHistory];
  const lessons = [];
  const seen = new Set();
  for (const l of all) {
    if (!l?.id || !Array.isArray(l.pages) || !l.pages.length || seen.has(l.id)) continue;
    seen.add(l.id);
    const groupName = GROUP_NAMES[l.group] ?? (l.group ? String(l.group) : 'Lessons');
    let musicList = (l.music ?? []).map((m) => (typeof m === 'string' ? K.exampleSound({ synth: m }, true) : K.exampleSound(m, true))).filter(Boolean);
    if (musicList.length < 12) {
      const eraId = ERAS.find((e) => fold(l.name).includes(fold(eraShort(e.id))) || l.id.includes(e.id))?.id;
      const extra = l.group === 'eras' && eraId ? music.era[eraId] : l.group === 'theory' || l.group === 'elements' ? music.keyboard : l.group === 'forms' ? music.classical : music.mixed;
      musicList = uniq([...musicList, ...(extra ?? [])]).slice(0, 30);
    }
    const stops = [];
    for (const [k, pg] of l.pages.entries()) {
      if (!pg?.title || !pg.text) continue;
      const at = okLonLat(pg.at) ? round4(pg.at) : null;
      const stop = { title: cap(pg.title, 80), text: cap(pg.text, 700) };
      if (at) { stop.at = at; stop.zoom = Math.min(16, Math.max(2, pg.zoom ?? 5)); if (pg.place) stop._place = pg.place; } else if (stops.length) { Object.assign(stop, { at: stops[stops.length - 1].at, zoom: stops[stops.length - 1].zoom }); } else { stop.at = [10, 48]; stop.zoom = 3; }
      const snd = pg.example ? K.exampleSound(pg.example) : null;
      if (snd) {
        stop.sound = snd;
        const len = typeof snd === 'string' ? (D.synthDur[snd.replace(/^@s-/, '')] ?? 20) : Math.max(5, (snd.end || 30) - (snd.start || 0));
        stop.seconds = Math.min(120, Math.max(9, Math.round(len + 3), Math.round(words(stop.text) / 2.6) + 3));
        if (pg.example.listen) stop.text = cap(`${stop.text} Listen: ${plain(pg.example.listen)}`, 900);
      }
      if (pg.term && K.itemIds.has(`term-${slug(pg.term)}`)) stop.item = `term-${slug(pg.term)}`;
      stop.icon = l.icon ?? '🎓';
      stops.push(stop);
    }
    if (!stops.length) continue;
    lessons.push({ id: l.id.startsWith('lesson') ? l.id : `lesson-${slug(l.id)}`, name: cap(l.name, 60), icon: l.icon ?? '🎓', groupName, level: l.level ?? 1, desc: cap(l.desc ?? '', 140), stops, musicList, quiz: l.quiz ?? [] });
  }
  const order = ['Elements of music', 'The eras', 'Forms', 'Traditions', 'Theory (challenging)'];
  lessons.sort((a, b) => (order.indexOf(a.groupName) + 99) % 99 - (order.indexOf(b.groupName) + 99) % 99 || a.level - b.level);
  log.push(`lessons: ${lessons.length}`);
  return lessons;
}

export function buildTours(D, K, lessons, log) {
  const music = playlists(D, K);
  const tours = lessons.map((l) => ({ id: l.id, group: `Lessons: ${l.groupName}`, name: l.name, icon: l.icon, desc: l.desc || `A lesson in ${l.stops.length} stops, with music`, music: l.musicList, volume: 0.35, stops: l.stops }));
  const workTrack = (w) => K.trackOf(w);
  const composerTracks = (ids, n = 10) => uniq(ids.flatMap((id) => D.works.filter((w) => w.composer === id && w.recs.length).sort((a, b) => a.level - b.level).slice(0, 2).map(workTrack))).filter(Boolean).slice(0, n);
  const venueItems = D.places.venues.filter((v) => v?.id && okLonLat(v.at));

  // City tours
  const cityTours = [];
  for (const c of D.places.cities) {
    if (!c?.id || !okLonLat(c.at)) continue;
    const near = (p) => p && km(p, c.at) < 25;
    const vs = venueItems.filter((v) => near(v.at)).sort((a, b) => (yearOf(a.opened) ?? 9999) - (yearOf(b.opened) ?? 9999));
    const evs = [];
    for (const comp of D.composers) for (const e of comp.life) if (near(e.at)) evs.push({ comp, e });
    evs.sort((a, b) => (yearOf(a.e.date) ?? 0) - (yearOf(b.e.date) ?? 0));
    if (vs.length + evs.length < 5) continue;
    const stops = [{ title: plain(c.name), text: cap(c.details || c.text, 650), at: round4(c.at), zoom: 11, icon: '🏙️', item: `city-${slug(c.id)}` }];
    const picked = [...vs.slice(0, 7).map((v) => ({ y: yearOf(v.opened) ?? 0, v })), ...evs.slice(0, 12).map((x) => ({ y: yearOf(x.e.date) ?? 0, x }))].sort((a, b) => a.y - b.y).slice(0, 16);
    for (const p of picked) {
      if (p.v) stops.push({ title: plain(p.v.name), text: cap(p.v.details || p.v.text, 600), at: round4(p.v.at), zoom: 15, icon: '🏛️', item: `venue-${slug(p.v.id)}` });
      else {
        const w = p.x.e.works.map((id) => K.workById.get(id)).find((x) => x?.recs?.length);
        stops.push({ title: `${yearOf(p.x.e.date)}: ${cap(p.x.e.title, 60)}`, text: cap(`${p.x.comp.name}. ${p.x.e.text}`, 600), at: round4(p.x.e.at), zoom: 13, icon: '🎼', item: p.x.comp.id, ...(w ? { sound: K.clipOf(w), seconds: 30 } : {}) });
      }
    }
    const comps = uniq([...(c.composers ?? []), ...evs.map((x) => x.comp.id)]).filter((id) => D.composerById.has(id));
    const mus = composerTracks(comps, 12);
    cityTours.push({ id: `city-${slug(c.id)}`, group: 'Musical cities', name: `Musical ${plain(c.name)}`, icon: '🏙️', desc: cap(c.text, 120), music: mus.length >= 2 ? mus : music.mixed, volume: 0.35, stops, _n: stops.length });
  }
  cityTours.sort((a, b) => b._n - a._n);
  for (const t of cityTours.slice(0, 24)) { delete t._n; tours.push(t); }

  // Venues of the world, by kind
  const kindTour = (kind, id, name, icon, mus, desc) => {
    const vs = venueItems.filter((v) => v.kind === kind).sort((a, b) => (yearOf(a.opened) ?? 9999) - (yearOf(b.opened) ?? 9999));
    if (vs.length < 4) return;
    tours.push({ id, group: 'Around the world', name, icon, desc, music: mus, volume: 0.35,
      stops: vs.slice(0, 40).map((v) => ({ title: `${plain(v.name)}${v.opened ? ` (${v.opened})` : ''}`, text: cap(v.details || v.text, 600), at: round4(v.at), zoom: 15, icon, item: `venue-${slug(v.id)}` })) });
  };
  const byGenres = (gs, n = 14) => K.worksWithSound.filter((w) => gs.includes(w.genre) || gs.some((g) => w.tags.includes(g))).sort((a, b) => a.level - b.level).slice(0, n).map(workTrack).filter(Boolean);
  kindTour('opera-house', 'opera-houses', 'Opera houses of the world', '🎭', byGenres(['opera', 'opera-seria', 'opera-buffa', 'singspiel', 'grand-opera', 'music-drama', 'verismo-opera', 'operetta']), 'From Venice 1637 to Sydney');
  kindTour('concert-hall', 'concert-halls', 'Concert halls of the world', '🏛️', byGenres(['symphony', 'piano-concerto', 'violin-concerto', 'symphonic-poem', 'overture']), 'Where the symphony lives');
  kindTour('church', 'churches', 'Churches and cathedrals of music', '⛪', byGenres(['mass', 'motet', 'requiem', 'cantata', 'chorale-prelude', 'magnificat', 'oratorio', 'chant']), 'Where sacred music was made');
  kindTour('palace', 'courts', 'Courts and palaces', '👑', byGenres(['suite', 'concerto-grosso', 'divertimento', 'serenade', 'tragedie-lyrique', 'trio-sonata']), 'Patrons, princes and their musicians');

  // Premieres that changed music
  const prem = D.works.filter((w) => w.level === 1 && !w.parent && w.premiere?.at && w.premiere.date).sort((a, b) => (yearOf(a.premiere.date) ?? 0) - (yearOf(b.premiere.date) ?? 0));
  if (prem.length >= 6) {
    const chunks = [prem.filter((w) => yearOf(w.premiere.date) < 1800), prem.filter((w) => yearOf(w.premiere.date) >= 1800 && yearOf(w.premiere.date) < 1880), prem.filter((w) => yearOf(w.premiere.date) >= 1880)];
    const names = ['Premieres that changed music: to 1800', 'Premieres that changed music: 1800–1880', 'Premieres that changed music: since 1880'];
    chunks.forEach((ws, i) => {
      if (ws.length < 4) return;
      const stops = ws.slice(0, 40).map((w) => ({ title: `${yearOf(w.premiere.date)}: ${cap(w.name, 60)}`, text: cap(`${K.cname(w.composer)}. ${w.text}${w.premiere.place ? ` First heard at ${w.premiere.place}.` : ''}`, 650),
        at: w.premiere.at, zoom: 12, icon: '🎟️', item: w.id, ...(w.recs.length ? { sound: K.clipOf(w), seconds: 32 } : {}) }));
      tours.push({ id: `premieres-${i + 1}`, group: 'Around the world', name: names[i], icon: '🎟️', desc: 'The first nights of masterpieces, where they happened', music: i === 0 ? music.era.baroque.concat(music.era.classical) : i === 1 ? music.era.romantic : music.era.romantic.concat(music.era.modern ?? []), volume: 0.25, stops });
    });
  }
  // Instruments through time
  const inst = D.places.instruments.filter((i) => okLonLat(i.at)).sort((a, b) => (yearOf(a.invented) ?? 0) - (yearOf(b.invented) ?? 0));
  if (inst.length >= 5) tours.push({ id: 'instruments-journey', group: 'Around the world', name: 'Instruments through time', icon: '🎺', desc: 'Where the instruments of classical music were born', music: music.mixed, volume: 0.3,
    stops: inst.slice(0, 50).map((i) => ({ title: `${plain(i.name)}${i.invented ? ` (${i.invented})` : ''}`, text: cap(i.details || i.text, 600), at: round4(i.at), zoom: 7, icon: '🎺', item: `instrument-${slug(i.id)}`, ...(i.synth && K.synth(i.synth) ? { sound: `@s-${i.synth}`, seconds: 14 } : {}) })) });
  // Every composer's birthplace by era (a grand tour per era)
  for (const e of ERAS) {
    const cs = D.composers.filter((c) => c.era === e.id && c.birthAt && c.level <= 2).sort((a, b) => (yearOf(a.born) ?? 0) - (yearOf(b.born) ?? 0));
    if (cs.length < 4) continue;
    const mus = music.era[e.id]?.length ? music.era[e.id] : music.mixed;
    tours.push({ id: `birthplaces-${e.id}`, group: 'Birthplaces', name: `Where ${eraShort(e.id)} composers were born`, icon: e.icon, desc: `${cs.length} composers, from ${plain(cs[0].birthplace)} on`, music: mus, volume: 0.3,
      stops: cs.slice(0, 60).map((c) => {
        const w = K.best.get(c.id);
        return { title: `${c.name}${c.born ? ` (${yearOf(c.born)}${c.died ? `–${yearOf(c.died)}` : ''})` : ''}`, text: cap(`Born in ${c.birthplace}. ${c.text}`, 600), at: c.birthAt, zoom: 7, icon: c.gender === 'f' ? '👩‍🎤' : '🎼', item: c.id, ...(w ? { sound: K.clipOf(w), seconds: 26 } : {}) };
      }) });
  }
  log.push(`tours: ${tours.length}`);
  return tours;
}

/**
 * Keeps a story's music going: a step that comes four steps after the last one with music gets a recording from its
 * era (the player names it), and so does the first step.
 */
function fillMusic(steps, music) {
  let since = 3, rot = 0;
  for (const st of steps) {
    if (st.audio) { since = 0; continue; }
    if (++since < 4) continue;
    const y = yearOf(st.date) ?? 0;
    const i = Math.max(0, ERAS.findIndex((x) => y >= x.start && y < x.end));
    // The era of the step, else the nearest era with recordings.
    const order = ERAS.map((e, k) => ({ e, d: Math.abs(k - i) })).sort((a, b) => a.d - b.d);
    const pl = order.map((x) => music.era[x.e.id] ?? []).find((l) => l.length) ?? music.mixed;
    if (pl.length) { st.audio = pl[rot++ % pl.length]; since = 0; }
  }
}

export function buildStories(D, K, log) {
  const music = playlists(D, K);
  const stories = [];
  const eraColor = (id) => ERAS.find((e) => e.id === id)?.color ?? '#c2255c';
  // ---- biographies
  for (const c of D.composers) {
    const life = c.life.filter((e) => e.date).map((e, i) => ({ e, i })).sort((a, b) => dateKey(a.e.date) - dateKey(b.e.date) || a.i - b.i).map((x) => x.e);
    if (life.length < 5) continue;
    // The composer's recordings, best first, to play through the life.
    const ws = D.works.filter((w) => w.composer === c.id && w.recs.length).sort((a, b) => a.level - b.level || (yearOf(a.year) ?? 0) - (yearOf(b.year) ?? 0));
    let tracks = ws.map((w) => ({ w, src: K.trackOf(w) })).filter((x) => x.src);
    // No free recording of their own yet: music by their contemporaries (the player names each piece), and the story says so.
    const borrowed = !tracks.length;
    if (borrowed) {
      const by = yearOf(c.born) ?? 1700;
      tracks = K.worksWithSound.filter((w) => w.era === c.era && w.level <= 2 && !w.parent)
        .map((w) => ({ w, d: Math.abs((yearOf(D.composerById.get(w.composer)?.born) ?? by) - by) })).sort((a, b) => a.d - b.d).slice(0, 8)
        .map((x) => ({ w: x.w, src: K.trackOf(x.w) })).filter((x) => x.src);
    }
    let ti = 0, lastAudio = -99;
    let prevAt = null;
    const steps = [];
    for (const [k, e] of life.entries()) {
      const at = e.at ?? prevAt ?? c.birthAt;
      const st = { date: e.date, title: cap(e.title, 80), text: cap(e.text, 600) };
      if (at) { st.at = at; st.zoom = k === 0 ? 5 : 6; }
      if (at) st.areas = { life: { circle: { at, km: 60 } } };
      if (prevAt && at && km(prevAt, at) > 25) {
        const far = km(prevAt, at) > 1500 || Math.abs(prevAt[0] - at[0]) > 25;
        st.moves = [{ side: 'life', path: [prevAt, at], by: far ? ((yearOf(e.date) ?? 0) > 1930 ? 'air' : 'sea') : 'land', label: `To ${cap(e.place || 'a new place', 40)}` }];
      }
      const shown = e.works.filter((id) => K.workById.get(id)?.premiere?.at);
      if (k === 0 && c.birthAt) st.show = [c.id];
      if (shown.length) st.show = uniq([...(st.show ?? []), ...shown]).slice(0, 4);
      // Music: the step's own works first, else the next recording every few steps.
      const own = e.works.map((id) => K.workById.get(id)).find((w) => w?.recs?.length);
      if (own) { st.audio = K.trackOf(own); lastAudio = k; }
      else if (tracks.length && k - lastAudio >= 4) { st.audio = tracks[ti % tracks.length].src; ti++; lastAudio = k; }
      steps.push(st);
      if (at) prevAt = at;
    }
    if (!steps.some((s) => s.audio) && tracks.length) steps[0].audio = tracks[0].src;
    fillMusic(steps, music);
    stories.push({ id: `life-${c.id}`, group: `Biographies: ${eraShort(c.era)}`, name: c.name, icon: c.gender === 'f' ? '👩‍🎤' : '🎼',
      summary: cap(borrowed && tracks.length ? `${c.text} (No free recording of ${c.name}'s music yet: the story plays music by contemporaries.)` : c.text, 300), start: steps[0].date, end: steps[steps.length - 1].date,
      sides: [{ id: 'life', name: c.name, color: eraColor(c.era) }], steps, _lvl: c.level, _y: yearOf(c.born) ?? 0 });
  }
  stories.sort((a, b) => ERAS.findIndex((e) => a.group.endsWith(eraShort(e.id))) - ERAS.findIndex((e) => b.group.endsWith(eraShort(e.id))) || a._y - b._y);
  for (const s of stories) { delete s._lvl; delete s._y; }

  // ---- thematic stories (from the stories file)
  for (const s of D.stories) {
    if (!s?.id || !Array.isArray(s.steps) || !s.steps.length) continue;
    const sides = (s.sides ?? []).filter((x) => x?.id && x.color && /^#[0-9a-f]{6}$/i.test(x.color)).map((x) => ({ id: slug(x.id), name: plain(x.name), color: x.color }));
    const sideIds = new Set(sides.map((x) => x.id));
    const steps = s.steps.map((st, k) => {
      const date = cleanDate(st.date);
      if (!date || !st.title) return null;
      const out = { date, title: cap(st.title, 80), text: cap(st.text ?? '', 650) };
      if (st.details) out.details = cap(st.details, 1600);
      if (okLonLat(st.at)) { out.at = round4(st.at); out.zoom = Math.min(16, Math.max(1.5, st.zoom ?? 5)); }
      if (st.areas && typeof st.areas === 'object') {
        const a = {};
        for (const [sid, v] of Object.entries(st.areas)) {
          const id = slug(sid); if (!sideIds.has(id)) continue;
          if (v === null) { a[id] = null; continue; }
          const list = (Array.isArray(v) ? v : [v]).map((x) => (typeof x === 'string' ? D.iso(x) : x && x.circle && okLonLat(x.circle.at) ? { circle: { at: round4(x.circle.at), km: Math.min(2000, Math.max(5, x.circle.km ?? 100)) } } : x?.countries ? { countries: x.countries.map((y) => D.iso(y)).filter(Boolean) } : null)).filter((x) => x && (typeof x === 'string' || x.circle || x.countries?.length));
          if (list.length) a[id] = list;
        }
        if (Object.keys(a).length) out.areas = a;
      }
      const moves = (st.moves ?? []).map((m) => ({ ...(m.side && sideIds.has(slug(m.side)) ? { side: slug(m.side) } : {}), path: (m.path ?? []).filter(okLonLat).map(round4), by: ['land', 'sea', 'air', 'space'].includes(m.by) ? m.by : 'land', ...(m.label ? { label: cap(m.label, 50) } : {}) })).filter((m) => m.path.length >= 2);
      if (moves.length) out.moves = moves;
      const events = (st.events ?? []).filter((e) => e?.title && okLonLat(e.at)).map((e) => ({ at: round4(e.at), title: cap(e.title, 80), ...(e.text ? { text: cap(e.text, 400) } : {}), ...(cleanDate(e.date) ? { date: cleanDate(e.date) } : {}), ...(e.icon ? { icon: e.icon } : {}) }));
      if (events.length) out.events = events.slice(0, 8);
      const pins = (st.composers ?? []).filter((id) => D.composerById.get(id)?.birthAt);
      if (pins.length) out.show = pins.slice(0, 6);
      const w = st.music ? K.resolveWork(st.music) : null;
      if (w?.recs?.length) out.audio = K.trackOf(w);
      return out;
    }).filter(Boolean).sort((a, b) => dateKey(a.date) - dateKey(b.date));
    if (!steps.length) continue;
    fillMusic(steps, music);
    stories.push({ id: `story-${slug(s.id)}`, group: 'Histories', name: cap(s.name, 60), icon: s.icon ?? '🎼', summary: cap(s.summary ?? '', 260), start: steps[0].date, end: steps[steps.length - 1].date, ...(sides.length ? { sides } : {}), steps });
  }

  // ---- how each form evolved
  for (const f of D.learning.forms) {
    const tl = (f.timeline ?? []).filter((t) => t && Number.isFinite(t.year) && t.title).sort((a, b) => a.year - b.year);
    if (tl.length < 4) continue;
    const steps = tl.map((t) => {
      const date = String(Math.trunc(t.year)).padStart(4, '0');
      const st = { date: t.year < 0 ? `-${String(-Math.trunc(t.year)).padStart(4, '0')}` : date, title: cap(t.title, 80), text: cap(t.text ?? '', 600) };
      if (okLonLat(t.at)) { st.at = round4(t.at); st.zoom = 5; st.areas = { form: { circle: { at: round4(t.at), km: 120 } } }; }
      if (t.composer && D.composerById.get(t.composer)?.birthAt) st.show = [t.composer];
      const snd = t.example ? K.exampleSound(t.example, true) : null;
      if (snd) st.audio = snd;
      return st;
    });
    if (!steps.some((s) => s.audio)) { const ex = (f.examples ?? []).map((e) => K.exampleSound(e, true)).find(Boolean); if (ex) steps[0].audio = ex; }
    fillMusic(steps, music);
    stories.push({ id: `form-${slug(f.id)}`, group: 'How forms evolved', name: `The life of the ${plain(f.name).toLowerCase()}`.replace(/^The life of the the /, 'The life of the '), icon: '📐',
      summary: cap(f.text ?? '', 240), start: steps[0].date, end: steps[steps.length - 1].date, sides: [{ id: 'form', name: plain(f.name), color: '#7048e8' }], steps });
  }
  log.push(`stories: ${stories.length}`);
  return stories;
}
