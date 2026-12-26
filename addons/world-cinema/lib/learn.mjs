// Guided tours (the lessons, film cities, places to visit by kind, on location country by country, where the films of each
// age are set, films' journeys, true stories, classical music in films) and Time-travel stories: directors' lives, films
// whose story travels (the route kept on the map), the shoots and histories written for the pack, history as the films
// tell it (in story time), and how each genre was born and changed. Music of the time and place plays under all of them.
import { ERAS, GENRES, eraShort } from './data.mjs';
import { fmtYear, km, KINDS } from './core.mjs';
import { playlists } from './quizzes.mjs';
import { yearOf, plain, cap, slug, fold, uniq, okLonLat, round4, cleanDate, dateKey } from '../../shared/util.mjs';

/** Whole sentences up to about `n` characters (at least the first). */
const sentences = (t, n) => { let out = ''; for (const x of plain(t).split(/(?<=[.!?…])\s+(?=[\p{Lu}“‘'])/u)) { if (out && out.length + x.length > n) break; out += (out ? ' ' : '') + x; } return out; };
const yd = (y) => (y == null ? null : y < 0 ? `-${String(-y).padStart(4, '0')}` : String(y).padStart(4, '0'));
const GROUPS = { craft: 'The craft of film', history: 'History of cinema', world: 'Cinemas of the world', places: 'Films and places' };

export function buildLessons(D, K, log) {
  const music = playlists(D, K), out = [], seen = new Set();
  for (const l of D.learning.lessons) {
    if (!l?.id || !l.pages?.length || seen.has(l.id)) continue; seen.add(l.id);
    const era = ERAS.find((e) => l.id.includes(e.id) || fold(l.name).includes(fold(e.short)))?.id, stops = [];
    for (const pg of l.pages) {
      if (!pg?.title || !pg.text) continue;
      const f = D.filmById.get(pg.film), at = okLonLat(pg.at) ? round4(pg.at) : f?.at ?? stops[stops.length - 1]?.at ?? [10, 40];
      stops.push({ title: cap(pg.title, 80), text: cap(pg.text, 900), at, zoom: Math.min(16, Math.max(2, pg.zoom ?? 6)), icon: l.icon ?? '🎓', pins: [{ at, label: cap(pg.place ?? pg.title, 48), icon: l.icon ?? '🎓' }], ...(f ? { item: f.id } : pg.term && K.itemIds.has(`term-${slug(pg.term)}`) ? { item: `term-${slug(pg.term)}` } : {}), ...(f?.sound.length ? { sound: f.sound[0].clip } : {}) });
    }
    if (stops.length) out.push({ id: l.id.startsWith('lesson') ? slug(l.id) : `lesson-${slug(l.id)}`, name: cap(l.name, 60), icon: l.icon ?? '🎓', groupName: GROUPS[l.group] ?? 'More lessons', level: l.level ?? 1, desc: cap(l.desc ?? '', 140), stops, musicList: era ? music.era[era] : music.mixed, quiz: l.quiz ?? [] });
  }
  const order = Object.values(GROUPS); out.sort((a, b) => ((order.indexOf(a.groupName) + 99) % 99) - ((order.indexOf(b.groupName) + 99) % 99) || a.level - b.level);
  log.push(`lessons: ${out.length}`);
  return out;
}

// The middle of two places, and the zoom (the builders' scale) that shows both on a phone, not closer than a city.
const half = (a, b) => { let d = b[0] - a[0]; if (d > 180) d -= 360; else if (d < -180) d += 360; let x = a[0] + d / 2; if (x > 180) x -= 360; else if (x < -180) x += 360; return [x, (a[1] + b[1]) / 2]; };
const both = (a, b) => Math.round(Math.max(1.3, Math.min(8, 1 + Math.log2(9000 / Math.max(1, km(a, b))))) * 10) / 10;

export function buildTours(D, K, lessons, log) {
  const music = playlists(D, K), { films, filmById } = D, label = K.label;
  const tours = lessons.map((l) => ({ id: l.id, group: `Lessons: ${l.groupName}`, name: l.name, icon: l.icon, desc: l.desc || `A lesson in ${l.stops.length} stops`, music: l.musicList, volume: 0.3, stops: l.stops }));
  const sound = (f) => (f.sound.length ? { sound: f.sound[0].clip } : {});
  const setStop = (f, zoom = 7) => ({ title: cap(`${label(f)}${K.setWhen(f.setting) ? `: ${K.setWhen(f.setting)}` : ''}`, 80), text: cap([f.setting?.text, f.plot, f.truth?.text].filter(Boolean).join(' '), 700), at: f.setting.at, zoom, icon: GENRES[f.genre][1], item: f.id, pins: [{ at: f.setting.at, label: cap(f.title, 48), icon: GENRES[f.genre][1] }], ...sound(f) });
  const shotStop = (f, p, zoom = 11) => ({ title: cap(`${p.place}: ${label(f)}`, 80), text: cap([p.as ? `It plays ${p.as}.` : '', p.text, f.making || f.plot].filter(Boolean).join(' '), 700), at: p.at, zoom, icon: p.studio ? '🏭' : '🎥', item: f.id, pins: [{ at: p.at, label: cap(p.place, 48), icon: p.studio ? '🏭' : '🎥' }], ...sound(f) });

  // ---- Film cities: the city's story, its places, then the films set or shot there, in story time
  for (const c of D.places.cities) {
    const near = (p) => p && km(p, c.at) < 35, ps = D.places.spots.filter((p) => near(p.at));
    const fs = uniq([...(c.films ?? []).map((id) => filmById.get(id)).filter(Boolean), ...films.filter((f) => near(f.setting?.at) || f.filmed.some((p) => !p.studio && near(p.at)))]).sort((a, b) => a.level - b.level).slice(0, 14).sort((a, b) => a.year - b.year);
    if (ps.length + fs.length < 4) continue;
    const at = round4(c.at), stops = [{ title: plain(c.name), text: cap(c.details || c.text, 800), at, zoom: 11, icon: '🏙️', item: c.item }, ...ps.slice(0, 10).map((p) => ({ title: cap(p.name, 80), text: cap(p.details || p.text, 600), at: round4(p.at), zoom: 14, icon: KINDS[p.kind][1], item: p.item }))];
    for (const f of fs) { const p = f.filmed.find((x) => !x.studio && near(x.at)); stops.push(p ? { ...shotStop(f, p, 13) } : near(f.setting?.at) ? setStop(f, 12) : { title: label(f), text: cap([f.plot, f.why].join(' '), 600), at, zoom: 11, icon: GENRES[f.genre][1], item: f.id, ...sound(f) }); }
    tours.push({ id: c.item, group: 'Film cities', name: plain(c.name), icon: '🏙️', desc: `${fs.length} films and ${ps.length} places`, music: K.musicFor({ year: 1915, country: D.iso(c.country), n: 16 }), volume: 0.3, stops });
  }
  // ---- Places to visit, by kind, west to east
  for (const [kind, [name, icon]] of Object.entries(KINDS)) {
    const ps = D.places.spots.filter((p) => p.kind === kind).sort((a, b) => a.at[0] - b.at[0]); if (ps.length < 4) continue;
    tours.push({ id: `places-${kind}`, group: 'Places to visit', name, icon, desc: `${ps.length} places around the world`, music: kind === 'landscape' || kind === 'location' ? music.epic : music.mixed, volume: 0.3, stops: ps.map((p) => ({ title: cap(p.name, 80), text: cap(p.details || p.text, 650), at: round4(p.at), zoom: kind === 'landscape' ? 8 : 13, icon, item: p.item })) });
  }
  // ---- On location, country by country: the real places where films were shot there
  const byCountry = new Map();
  for (const f of films) for (const p of f.filmed) if (!p.studio && p.country) byCountry.set(p.country, [...(byCountry.get(p.country) ?? []), { f, p }]);
  for (const [c, xs] of [...byCountry].sort((a, b) => b[1].length - a[1].length)) {
    const best = [], seen = new Set();
    for (const x of xs.slice().sort((a, b) => a.f.level - b.f.level || (b.p.text ? 1 : 0) - (a.p.text ? 1 : 0))) { const k = x.f.id; if (seen.has(k)) continue; seen.add(k); best.push(x); if (best.length >= 40) break; }
    if (best.length < 6) continue;
    best.sort((a, b) => a.p.at[0] - b.p.at[0]);
    const played = uniq(best.filter((x) => x.f.setting?.country && x.f.setting.country !== c && x.p.as).map((x) => D.countries.get(x.f.setting.country)));
    tours.push({ id: `location-${c.toLowerCase()}`, group: 'On location', name: cap(`On location in ${D.cname(c)}`, 60), icon: '🎥', desc: cap(`${best.length} films shot there${played.length ? `; it also played ${played.slice(0, 4).join(', ')}` : ''}`, 140), music: K.musicFor({ year: 1910, country: c, n: 16 }), volume: 0.3, stops: best.map((x) => shotStop(x.f, x.p, 6.5)) });
  }
  // ---- Stand-ins: places that played another country, from the story's place to the real one
  const stand = films.filter((f) => f.standin.length && f.level <= 2 && f.setting.at).sort((a, b) => a.year - b.year);
  if (stand.length >= 6) tours.push({ id: 'stand-ins', group: 'Films and places', name: 'One country plays another', icon: '🎭', desc: `${Math.min(60, stand.length)} films shot far from their story`, music: music.epic, volume: 0.3, stops: stand.slice(0, 60).map((f) => { const p = f.standin[0]; return { title: cap(`${label(f)}: ${p.place}`, 80), text: cap(`Set in ${f.setting.place}, filmed in ${D.cname(p.country)}: here it plays ${p.as}. ${p.text || f.making}`, 650), at: p.at, zoom: 4, icon: '🎭', item: f.id, route: [f.setting.at, p.at], pins: [{ at: p.at, label: cap(p.place, 50), icon: '🎥' }, { at: f.setting.at, label: cap(`${f.setting.place} (the story)`, 50), icon: '📖' }], ...sound(f) }; }) });
  // ---- Where the films of each age are set, in the order of their story time
  for (const e of ERAS) { const fs = films.filter((f) => f.era === e.id && f.setting?.at && f.level <= 2).sort((a, b) => (a.setting.from ?? a.year) - (b.setting.from ?? b.year)); if (fs.length >= 5) tours.push({ id: `settings-${e.id}`, group: 'Films and places', name: `Where films are set: ${e.short}`, icon: e.icon, desc: `${Math.min(60, fs.length)} films, in the order of their story time`, music: music.era[e.id], volume: 0.3, stops: fs.sort((a, b) => a.level - b.level).slice(0, 60).sort((a, b) => (a.setting.from ?? a.year) - (b.setting.from ?? b.year)).map((f) => setStop(f)) }); }
  // ---- True stories, in the order they happened
  const tru = films.filter((f) => ['true-story', 'documentary'].includes(f.truth?.kind) && f.setting?.at && f.setting.from != null).sort((a, b) => a.setting.from - b.setting.from);
  const cut = 60, parts = Math.ceil(tru.length / cut);
  for (let k = 0; k < parts; k++) { const xs = tru.slice(Math.floor((k * tru.length) / parts), Math.floor(((k + 1) * tru.length) / parts)); if (xs.length >= 5) tours.push({ id: `true-stories${k ? `-${k + 1}` : ''}`, group: 'Films and places', name: `True stories, ${fmtYear(xs[0].setting.from)}–${fmtYear(xs[xs.length - 1].setting.from)}`, icon: '📰', desc: `${xs.length} films about what really happened, in the order it happened`, music: music.calm, volume: 0.3, stops: xs.map((f) => ({ ...setStop(f), text: cap(`${f.truth.text} ${f.plot}`, 700) })) }); }
  // ---- Films whose story travels, stop by stop
  for (const f of films.filter((x) => x.travels && x.places.length >= 4)) {
    const stops = [{ title: label(f), text: cap(`${f.plot} ${f.why}`, 700), at: f.places[0].at, zoom: 4, icon: GENRES[f.genre][1], item: f.id, ...sound(f) }, ...f.places.map((p, k) => ({ title: cap(`${k + 1}. ${p.name}`, 80), text: cap(`${p.role.replace(/\.$/, '')}.`, 500), at: k ? round4(half(f.places[k - 1].at, p.at)) : p.at, zoom: k ? both(f.places[k - 1].at, p.at) : 6, icon: '🧭', item: f.id, pins: f.places.slice(0, k + 1).map((x, i) => ({ at: x.at, label: cap(i < k - 1 ? String(i + 1) : `${i + 1}. ${x.name}`, 40) })), ...(k > 0 ? { route: f.places.slice(0, k + 1).map((x) => x.at) } : {}) }))];
    const shot = f.filmed.filter((p) => !p.studio); if (shot.length) stops.push({ title: cap(`Where it was really shot: ${shot[0].place}`, 80), text: cap([f.making, ...shot.map((p) => `${p.place}${p.as ? `, as ${p.as}` : ''}.`)].join(' '), 700), at: shot[0].at, zoom: 5, icon: '🎥', item: f.id, pins: shot.map((p) => ({ at: p.at, label: cap(p.place, 40), icon: '🎥' })) });
    tours.push({ id: `trip-${slug(f.id)}`, group: 'Journeys in films', name: cap(label(f), 60), icon: '🧳', desc: `${f.places.length} stops, by ${cap(f.by, 60)}`, music: uniq([...f.sound.map((m) => m.track), ...K.musicFor({ year: f.setting?.from ?? f.year, country: f.setting?.country, genre: f.genre, n: 10 })]), volume: 0.3, stops });
  }
  // ---- Books of the world-literature pack that became films, in the order they were written
  const bk = films.filter((f) => f.book).sort((a, b) => a.book.year - b.book.year || a.year - b.year);
  if (bk.length >= 5) tours.push({ id: 'books-on-screen', group: 'Films and places', name: 'Great books on screen', icon: '📚', desc: `${bk.length} films of books told in the World literature pack, from the page to the shoot`, music: music.calm, volume: 0.3, stops: bk.map((f) => { const p = f.filmed.find((x) => !x.studio); return { title: cap(`${f.book.title} → ${f.title === f.book.title ? `the film (${f.year})` : label(f)}`, 80), text: cap(`${f.book.writer}, ${fmtYear(f.book.year)}. ${sentences(f.book.plot, 230)} On screen by ${f.by}: ${sentences(f.why, 230)}${p ? ` Shot at ${p.place}.` : ''}`, 650), at: f.book.at, zoom: 5, icon: '📚', item: f.id, pins: [{ at: f.book.at, label: cap(f.book.place, 48), icon: '📖' }, ...(p && km(p.at, f.book.at) > 60 ? [{ at: p.at, label: cap(p.place, 48), icon: '🎥' }] : [])], ...sound(f) }; }) });
  // ---- Classical music in films
  const snd = films.filter((f) => f.sound.length && f.at).sort((a, b) => a.year - b.year);
  if (snd.length >= 5) tours.push({ id: 'classical-in-films', group: 'Films and places', name: 'Classical music in films', icon: '🎼', desc: `${Math.min(80, snd.length)} films and the pieces they made famous again`, volume: 0.25, stops: snd.slice(0, 80).map((f) => ({ title: label(f), text: cap(`You hear ${f.sound.map((m) => `${m.composer}: ${m.title}`).join('; ')}. ${f.plot}`, 650), at: f.at, zoom: 6, icon: '🎼', item: f.id, sound: f.sound[0].clip, seconds: 30 })) });
  // ---- Directors' birthplaces
  for (const e of ERAS) { const ds = D.directors.filter((d) => d.birthAt && d.birthplace && filmById.get(d.films[0]).era === e.id && d.level <= 2).sort((a, b) => dateKey(a.born) - dateKey(b.born)); if (ds.length >= 6) tours.push({ id: `birthplaces-${e.id}`, group: 'Directors’ birthplaces', name: `Where they were born: ${e.short}`, icon: e.icon, desc: `${Math.min(60, ds.length)} directors whose first film here is of that age`, music: music.era[e.id], volume: 0.3, stops: ds.slice(0, 60).map((d) => ({ title: cap(`${d.name}${d.born ? ` (${yearOf(d.born)}${d.died ? `–${yearOf(d.died)}` : ''})` : ''}`, 80), text: cap(`Born in ${d.birthplace}. ${d.text || `Films: ${d.films.map((id) => label(filmById.get(id))).join(', ')}.`}`, 600), at: d.birthAt, zoom: 7, icon: '🎬', item: d.id })) }); }
  log.push(`tours: ${tours.length}`);
  return tours;
}

/** Dates for a journey's stops: the film's own where given, those between spread evenly, the rest over the story's span. */
function journeyDates(ps, y0, span) {
  const n = ps.length, out = ps.map((p) => p.date ?? null), known = out.map((d, k) => (d ? k : -1)).filter((k) => k >= 0);
  for (let k = 0; k < n; k++) {
    if (out[k]) continue;
    const a = known.filter((i) => i < k).pop(), b = known.find((i) => i > k), full = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? '');
    if (a != null && b != null && full(out[a]) && full(out[b])) { const t0 = Date.parse(out[a]), t1 = Date.parse(out[b]); out[k] = new Date(t0 + ((t1 - t0) * (k - a)) / (b - a)).toISOString().slice(0, 10); }
    else if (a != null && b != null) out[k] = yd(Math.round(yearOf(out[a]) + ((yearOf(out[b]) - yearOf(out[a])) * (k - a)) / (b - a)));
    else if (a != null) out[k] = out[a]; else out[k] = yd(Math.round(y0 + (span * k) / Math.max(1, n - 1)));
  }
  for (let k = 1; k < n; k++) if (dateKey(out[k]) < dateKey(out[k - 1])) out[k] = out[k - 1];
  return out;
}
/** A recording every few steps, so a story is never silent for long. */
function fillMusic(steps, list) { let since = 3, k = 0; for (const st of steps) { if (st.audio) { since = 0; continue; } if (++since < 4 || !list.length) continue; st.audio = list[k++ % list.length]; since = 0; } if (steps.length && !steps[0].audio && list.length) steps[0].audio = list[0]; }

export function buildStories(D, K, log) {
  const music = playlists(D, K), { films, filmById } = D, label = K.label, stories = [];
  const pinned = new Set(K.items.filter((x) => x.at).map((x) => x.id)), show = (ids, n = 4) => { const xs = uniq(ids).filter((id) => pinned.has(id)).slice(0, n); return xs.length ? { show: xs } : {}; };
  const colour = (id) => ERAS.find((e) => e.id === id)?.color ?? '#e8590c';
  const end = (s) => ({ ...s, start: s.steps[0].date, end: s.steps[s.steps.length - 1].date });

  // ---- directors' lives
  for (const d of D.directors.filter((x) => x.life.length >= 5)) {
    const life = d.life.map((e, i) => ({ e, i })).sort((x, y) => dateKey(x.e.date) - dateKey(y.e.date) || x.i - y.i).map((x) => x.e), era = filmById.get(d.films[0]).era, steps = [];
    let prev = null;
    for (const [k, e] of life.entries()) {
      const at = e.at ?? prev ?? d.birthAt, st = { date: e.date, title: cap(e.title, 80), text: cap(e.text, 650) }, fs = e.films.map((id) => filmById.get(id));
      if (at) { st.at = at; st.zoom = k === 0 ? 5 : 6; st.areas = { life: { circle: { at, km: 60 } } }; }
      if (prev && at && km(prev, at) > 25) st.moves = [{ side: 'life', path: [prev, at], by: km(prev, at) > 1500 ? ((yearOf(e.date) ?? 0) > 1950 ? 'air' : 'sea') : 'land', label: cap(`To ${e.place || 'a new place'}`, 50) }];
      Object.assign(st, show([...(k === 0 ? [d.id] : []), ...e.films]));
      if (fs.length) st.details = cap(fs.map((f) => `${label(f)}: ${f.plot} ${f.making}`).join(' '), 1600);
      const m = fs.find((f) => f.sound.length); if (m) st.audio = m.sound[0].track;
      steps.push(st); if (at) prev = at;
    }
    fillMusic(steps, K.musicFor({ year: Math.min(1925, (yearOf(d.born) ?? 1900) + 20), country: d.country, n: 14 }));
    stories.push(end({ id: `life-${d.id.slice(2)}`, group: 'Lives of directors', name: d.name, icon: '🎬', summary: cap(d.text, 300), sides: [{ id: 'life', name: d.name, color: colour(era) }], steps, _g: 0, _y: yearOf(d.born) ?? 0 }));
  }
  // ---- the stories written for the pack: histories, shoots, journeys
  const told = new Set(), GROUP = { Histories: ['Cinema and history', 3], Shoots: ['How it was shot', 2], Journeys: ['Journeys in films', 1] };
  for (const s of D.stories) {
    if (!s?.id || !s.steps?.length) continue;
    const sides = (s.sides ?? []).filter((x) => x?.id && /^#[0-9a-f]{6}$/i.test(x.color ?? '')).map((x) => ({ id: slug(x.id), name: plain(x.name), color: x.color })); if (!sides.length) sides.push({ id: 'story', name: plain(s.name), color: '#e8590c' });
    const ids = new Set(sides.map((x) => x.id)), [group, g] = GROUP[s.group] ?? GROUP.Histories, steps = [];
    for (const st of s.steps) {
      const date = cleanDate(st.date); if (!date || !st.title) continue;
      const out = { date, title: cap(st.title, 80), text: cap(st.text ?? '', 650) }; if (st.details) out.details = cap(st.details, 1600);
      if (okLonLat(st.at)) { out.at = round4(st.at); const was = [...steps].reverse().find((x) => x.at); out.zoom = Math.min(was && km(was.at, out.at) < 60 ? 120 : 24, Math.max(1, st.zoom ?? 16)); }   // close only from one place to the next in a city; else its coasts and borders in sight
      const areas = {}; for (const [sid, v] of Object.entries(st.areas ?? {})) { const id = slug(sid); if (!ids.has(id)) continue; const xs = (Array.isArray(v) ? v : [v]).map((x) => (typeof x === 'string' ? D.iso(x) : x?.circle && okLonLat(x.circle.at) ? { circle: { at: round4(x.circle.at), km: Math.min(2000, Math.max(1, x.circle.km ?? 100)) } } : null)).filter(Boolean); if (xs.length) areas[id] = xs; }
      if (Object.keys(areas).length) out.areas = areas; else if (out.at) out.areas = { [sides[0].id]: { circle: { at: out.at, km: 50 } } };
      const moves = (st.moves ?? []).map((m) => ({ ...(ids.has(slug(m.side ?? '')) ? { side: slug(m.side) } : { side: sides[0].id }), path: (m.path ?? []).filter(okLonLat).map(round4), by: ['land', 'sea', 'air'].includes(m.by) ? m.by : 'land', ...(m.label ? { label: cap(m.label, 50) } : {}) })).filter((m) => m.path.length >= 2); if (moves.length) out.moves = moves;
      Object.assign(out, show(st.films ?? [], 6));
      const m = (st.films ?? []).map((id) => filmById.get(id)).find((f) => f?.sound.length); if (m && !steps.some((x) => x.audio === m.sound[0].track)) out.audio = m.sound[0].track;
      steps.push(out);
    }
    for (let k = 1; k < steps.length; k++) if (dateKey(steps[k].date) < dateKey(steps[k - 1].date)) { log.push(`story ${s.id}: step ${k + 1} earlier than the one before (kept in the order written)`); steps[k].date = steps[k - 1].date; }
    if (steps.length < 3) continue;
    const main = uniq(s.steps.flatMap((x) => x.films ?? [])).map((id) => filmById.get(id)).filter(Boolean); if (s.group === 'Journeys' && main.length) told.add(main[0].id);
    const y = yearOf(steps[0].date) ?? 1900, first = main[0];
    fillMusic(steps, s.group === 'Histories' ? music.mixed : K.musicFor({ year: y, country: first?.setting?.country ?? null, genre: first?.genre, n: 12 }));
    stories.push(end({ id: s.id.startsWith('story-') ? slug(s.id) : `story-${slug(s.id)}`, group, name: cap(s.name, 60), icon: s.icon ?? '🎬', summary: cap(s.summary ?? '', 300), sides, steps, trail: s.trail === true || s.group === 'Journeys' || undefined, _realZoom: true, _g: g, _y: y }));
  }
  // ---- films whose story travels, with their route (those not written by hand above)
  for (const f of films.filter((x) => x.travels && x.places.length >= 4 && !told.has(x.id))) {
    const y0 = f.setting?.from ?? f.year, dates = journeyDates(f.places, y0, f.setting?.to != null && f.setting.to > y0 ? f.setting.to - y0 : 0);
    const steps = f.places.map((p, k) => ({ date: dates[k], title: cap(p.name, 80), text: cap(k === 0 ? `${p.role.replace(/\.$/, '')}. ${f.plot}` : `${p.role.replace(/\.$/, '')}.`, 650), at: p.at, zoom: 5, areas: { trip: { circle: { at: p.at, km: 50 } } }, ...(k > 0 ? { moves: [{ side: 'trip', path: [f.places[k - 1].at, p.at], by: km(f.places[k - 1].at, p.at) > 1200 ? (y0 > 1950 ? 'air' : 'sea') : 'land' }] } : show([f.id])) }));
    const list = uniq([...f.sound.map((m) => m.track), ...K.musicFor({ year: y0, country: f.setting?.country, genre: f.genre, n: 10 })]); steps[0].audio = list[0]; fillMusic(steps, list);
    stories.push(end({ id: `trip-${slug(f.id)}`, group: 'Journeys in films', name: cap(label(f), 60), icon: '🧳', summary: cap(`${f.by}. ${f.plot}`, 300), sides: [{ id: 'trip', name: cap(f.title, 40), color: colour(f.era) }], steps, trail: true, _g: 1, _y: y0 }));
  }
  // ---- history as the films tell it: every film in the year its story happens
  const AGES = [['ancient', 'The ancient world', '🏛️', -5000, 500], ['middle-ages', 'The Middle Ages', '🏰', 500, 1450], ['discovery', 'Discoveries and kings', '⛵', 1450, 1700], ['revolutions', 'The age of revolutions', '🎩', 1700, 1815], ['nineteenth', 'The nineteenth century', '🚂', 1815, 1870], ['belle-epoque', 'Frontiers and empires', '🤠', 1870, 1914], ['great-war', 'War and revolution', '🪖', 1914, 1929], ['thirties', 'The thirties', '📻', 1929, 1939], ['ww2', 'The Second World War', '✈️', 1939, 1946],
    ['fifties', 'After the war', '🕊️', 1946, 1960], ['sixties', 'The sixties', '☮️', 1960, 1970], ['seventies', 'The seventies', '🕺', 1970, 1980], ['eighties', 'The eighties', '📼', 1980, 1990], ['nineties', 'The nineties', '📟', 1990, 2000], ['two-thousands', 'The new century', '🌐', 2000, 2030], ['future', 'The future', '🚀', 2030, 9999]];
  for (const [id, name, icon, a, b] of AGES) {
    // In story time; a film's own present counts from 1946 only when its place and year matter to it (a true story or a period).
    const fs = films.filter((f) => f.setting?.at && f.setting.from != null && f.setting.from >= a && f.setting.from < b).filter((f) => a < 1960 || ['true-story', 'inspired', 'documentary'].includes(f.truth?.kind) || Math.abs(f.setting.from - f.year) > 4 || f.level === 1).sort((x, y) => x.level - y.level || y.year - x.year).slice(0, 60).sort((x, y) => x.setting.from - y.setting.from);
    if (fs.length < 6) continue;
    const steps = fs.map((f) => ({ date: yd(f.setting.from), title: cap(`${f.title}: ${f.setting.place}`, 80), text: cap(`${f.setting.text || f.plot} ${f.truth?.text ?? ''}`, 650), details: cap(`${label(f)}, by ${f.by}. ${f.plot} ${f.why}`, 1200), at: f.setting.at, zoom: 5, areas: { films: { circle: { at: f.setting.at, km: 80 } } }, ...show([f.id]), ...(f.sound.length ? { audio: f.sound[0].track } : {}) }));
    fillMusic(steps, K.musicFor({ year: Math.max(-400, Math.min(1925, Math.round((Math.max(a, -400) + Math.min(b, 1925)) / 2))), country: null, n: 20 }));
    stories.push(end({ id: `screen-${id}`, group: 'History on screen', name: `${name} on screen`, icon, summary: cap(`${fs.length} films in the order of the years their stories happen, ${fmtYear(fs[0].setting.from)} to ${fmtYear(fs[fs.length - 1].setting.from)}: what each one tells, and how much of it is true.`, 300), sides: [{ id: 'films', name: 'Where the films happen', color: '#e8590c' }], steps, _g: 4, _y: a }));
  }
  // ---- how each genre was born and changed
  for (const g of D.learning.genres) {
    const tl = (g?.timeline ?? []).filter((t) => Number.isFinite(t?.year) && t.title).sort((a, b) => a.year - b.year); if (tl.length < 4) continue;
    const steps = tl.map((t) => ({ date: yd(Math.trunc(t.year)), title: cap(t.title, 80), text: cap(t.text ?? '', 650), ...(okLonLat(t.at) ? { at: round4(t.at), zoom: 5, areas: { genre: { circle: { at: round4(t.at), km: 120 } } } } : {}), ...show([t.film]) }));
    fillMusic(steps, g.id === 'noir' ? music.era.studio : music.mixed);
    stories.push(end({ id: `genre-${slug(g.id)}`, group: 'How genres were born and changed', name: cap(`The life of the ${plain(g.name).replace(/^The /i, '').toLowerCase()}`, 60), icon: GENRES[g.id]?.[1] ?? '🎬', summary: cap(g.text ?? '', 280), sides: [{ id: 'genre', name: plain(g.name), color: '#7048e8' }], steps, _g: 5, _y: tl[0].year }));
  }
  stories.sort((a, b) => a._g - b._g || a._y - b._y);
  for (const s of stories) { delete s._g; delete s._y; if (!s.trail) delete s.trail; }
  log.push(`stories: ${stories.length}`); void eraShort;
  return stories;
}
