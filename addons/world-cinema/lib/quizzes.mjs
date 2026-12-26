// The pack's quizzes and daily challenges. Guess the film (by its journey, clue by clue on the map; by where it was shot;
// by three clues; by emoji, plot or a line), the map of films (where they are set, where they were really shot, stand-ins,
// the places inside them, the next stop), time (when set, when made, in order), true or invented, people, sources and
// prizes, the classical music in them, world cinema by region, eras, the craft and history of cinema, lesson quizzes and
// exams. After every answer the globe flies to the place it is about.
import { ERAS, eraName, GENRES, genreName, TRUTH, SOURCES, PRIZES } from './data.mjs';
import { fmtYear, km } from './core.mjs';
import { rng, shuffle, distractors, yearOf, plain, cap, fold, uniq, slug } from '../../shared/util.mjs';
import { fits } from '../../classical-music/lib/core.mjs';

const MAX_Q = 600;
export const REGIONS = {
  europe: ['European cinema', '🏰', 'ALB AND AUT BEL BGR BIH BLR CHE CYP CZE DEU DNK ESP EST FIN FRA GBR GRC HRV HUN IRL ISL ITA LTU LUX LVA MDA MKD MLT MNE NLD NOR POL PRT ROU RUS SRB SVK SVN SWE UKR XKX GEO ARM'],
  'north-america': ['American and Canadian cinema', '🗽', 'USA CAN'],
  'latin-america': ['Latin American cinema', '🌵', 'ARG BOL BRA CHL COL CRI CUB DOM ECU GTM HTI JAM MEX NIC PAN PER PRI PRY SLV URY VEN'],
  'east-asia': ['East Asian cinema', '🏯', 'CHN JPN KOR PRK TWN MNG HKG'],
  'south-asia': ['Cinema of India and southern Asia', '🪷', 'IND PAK BGD NPL LKA AFG IDN PHL MYS THA MMR KHM SGP VNM BTN KAZ UZB'],
  'middle-east-africa': ['Cinema of Africa and the Middle East', '🌅', 'IRN IRQ ISR PSE LBN SYR TUR SAU EGY JOR YEM ARE QAT DZA MAR TUN LBY SDN ZAF NGA SEN MLI BFA TCD MRT ETH KEN CMR CIV COD COG AGO LSO ZMB ZWE RWA UGA TZA GHA GIN'],
  oceania: ['Australian and New Zealand cinema', '🦘', 'AUS NZL FJI WSM TON VUT PNG'],
};
export const regionOf = (c) => Object.entries(REGIONS).find(([, v]) => v[2].split(' ').includes(c))?.[0] ?? null;

/** Background playlists: of each era (the music its first audiences knew), of each part of the world, a mix, and a calm one. */
export function playlists(D, K) {
  if (K._pl) return K._pl;
  const era = {};
  for (const e of ERAS) era[e.id] = K.musicFor({ year: Math.min(1925, e.start), country: ['studio', 'postwar'].includes(e.id) ? 'USA' : null, n: 30 });
  era.pioneers = K.musicFor({ year: 1898, country: 'FRA', n: 30 }); era.silent = K.musicFor({ year: 1922, country: 'USA', n: 30 });
  era['new-waves'] = K.musicFor({ year: 1915, country: 'FRA', n: 30 }); era.blockbuster = K.musicFor({ year: 1890, country: 'DEU', n: 30 }); era.global = K.musicFor({ year: 1905, country: 'RUS', n: 30 }); era.digital = K.musicFor({ year: 1910, country: 'GBR', n: 30 });
  const rep = { europe: ['FRA', 1890], 'north-america': ['USA', 1925], 'latin-america': ['ARG', 1910], 'east-asia': ['CHN', 1000], 'south-asia': ['IND', 1500], 'middle-east-africa': ['IRN', 1300], oceania: ['AUS', 1900] };
  const region = Object.fromEntries(Object.entries(rep).map(([id, [c, y]]) => [id, K.musicFor({ year: y, country: c, n: 24 })]));
  region['middle-east-africa'] = uniq([...region['middle-east-africa'], ...K.musicFor({ year: 1900, country: 'NGA', n: 10 })]); region['latin-america'] = uniq([...region['latin-america'], ...K.musicFor({ year: 1900, country: 'BRA', n: 10 }), ...K.musicFor({ year: 1900, country: 'CUB', n: 8 })]);
  const mixed = uniq(ERAS.flatMap((e) => era[e.id].slice(0, 7)));
  return (K._pl = { era, region, mixed, calm: K.musicFor({ year: 1888, country: 'FRA', n: 30 }), epic: K.musicFor({ year: 1876, country: 'DEU', n: 30 }) });
}

const COMMON = new Set('the a an of and in on to for with by at from is it la le les el los der die das il un une de du des man woman boy girl young old king queen doctor captain father mother brother sister sir miss mr mrs professor general colonel major lieutenant sergeant prince princess love life day night city house one two three first last black white red blue good bad great little big mad lost dead new war road story world time years year men women children people friend wife husband son daughter driver soldier teacher lady lord'.split(' '));
/** A text with everything that gives the film away (its title's words, its characters, its actors) as "•••". */
export function mask(text, f) {
  const secret = new Set();
  const take = (s, min) => { for (const w of fold(s).split(' ')) if (w.length >= min && !COMMON.has(w)) secret.add(w); };
  take(f.title, 4); if (f.original) take(f.original, 5);
  for (const c of f.characters) { take(c.name, 3); if (c.actor) take(c.actor, 4); }
  return plain(text).replace(/[\p{L}\p{N}’'-]+/gu, (w) => { const k = fold(w.replace(/[’']s$/, '')); return k.split(' ').some((x) => secret.has(x)) ? '•••' : w; }).replace(/•••(?:[\s-]+•••)+/g, '•••');
}
/** The clues of a film's journey: each real place in the order the story reaches it, with what happens there. */
export function journeyClues(f, n = 6) {
  let ps = f.places;
  if (ps.length > n) ps = Array.from({ length: n }, (_, k) => ps[Math.round((k * (ps.length - 1)) / (n - 1))]);
  return ps.map((p) => {
    const name = mask(p.name, f), role = mask(p.role, f).replace(/\.$/, ''), y = p.date ? fmtYear(yearOf(p.date)) : '';
    const shown = name.includes('•••') ? '' : name;
    return { text: cap([y, [shown, role].filter(Boolean).join(': ')].filter(Boolean).join(', ') || 'The next place', 150), at: p.at, label: cap(p.name, 40) };
  });
}

export function buildQuizzes(D, K, lessons, log) {
  const r = rng(1895);
  const { films, filmById, directors, characters } = D;
  const music = playlists(D, K), label = K.label;
  const quizzes = [];
  const choice = (q, answer, wrong, extra = {}) => { const ws = uniq(wrong.map(String)).filter((x) => fold(x) !== fold(answer)).slice(0, 3); return ws.length >= 2 ? { q, answer, wrong: ws, ...extra } : null; };
  const need = { where: 1, year: 2, order: 4 };
  const push = (quiz, list = []) => {
    const qs = list.filter(Boolean);
    if (quiz.generate) { quiz.generate = quiz.generate.filter((g) => fits(K.items, ERAS, g.from, g.ask, need[g.ask] ?? 4)); if (!quiz.generate.length) delete quiz.generate; }
    if (qs.length + (quiz.generate?.length ? 10 : 0) < 6) { log.push(`quiz ${quiz.id}: too few questions (${qs.length})`); return; }
    const { max = MAX_Q, ...rest } = quiz;
    quizzes.push({ count: 10, volume: 0.25, ...rest, ...(qs.length ? { questions: shuffle(qs, r).slice(0, max) } : {}) });
  };
  const lv = (...n) => films.filter((f) => n.includes(f.level));
  /** Other films a player could mix up with this one: near in time, same genre, same country. */
  const like = (f, pred = () => true) => films.filter((x) => x.id !== f.id && fold(x.title) !== fold(f.title) && pred(x)).map((x) => ({ value: label(x), d: Math.abs(x.year - f.year) / 8 + (x.genre === f.genre ? 0 : 2) + (x.setting?.country && x.setting.country === f.setting?.country ? 0 : 2) + (x.level > f.level ? 2 : 0) }));
  const wrongFilms = (f, pred, n = 3) => distractors(label(f), like(f, pred), n, r, (x) => x.d);
  const wide = (at) => ({ at: [Math.round(at[0] / 40) * 40, 25], zoom: 1.3 });
  const about = (f, n = 240) => cap(`${label(f)}, ${f.by}. ${f.why || f.plot}`, n);

  // ======== Guess the film ========
  const span = (f) => Math.max(...f.places.flatMap((a) => f.places.map((b) => km(a.at, b.at))));
  const journeyQ = (f) => {
    if (f.places.length < 3) return null;
    const near = span(f) < 60;
    return { type: 'clues', q: near ? 'Which film moves through these places?' : f.travels ? 'Which film makes this journey?' : 'Which film goes to these places?', clues: journeyClues(f), answer: label(f), wrong: wrongFilms(f), item: f.id, note: about(f) };
  };
  push({ id: 'guess-journey', group: 'Guess the film', name: 'Guess the film by its journey', icon: '🧭', desc: 'Its places light up one by one, in the order of the story. How many do you need?', music: music.epic }, films.filter((f) => f.level === 1 || (f.travels && f.level === 2)).map(journeyQ));
  push({ id: 'guess-journey-2', group: 'Guess the film', name: 'Guess the film by its journey II', icon: '🧭', desc: 'Less famous films, from all over the world', music: music.epic }, films.filter((f) => f.level === 3 || (!f.travels && f.level === 2)).map(journeyQ));
  const shot = (f) => f.filmed.filter((p) => !p.studio);
  push({ id: 'guess-shoot', group: 'Guess the film', name: 'Guess the film by where it was shot', icon: '🎥', desc: 'The real places the crew went to, one by one', music: music.epic }, films.filter((f) => shot(f).length >= 3 && f.level <= 2).map((f) => ({
    type: 'clues', q: 'Which film was shot in these places?', answer: label(f), wrong: wrongFilms(f), item: f.id, note: cap(f.making || about(f), 260),
    clues: shot(f).slice().reverse().slice(0, 6).map((p) => { const as = p.as ? mask(p.as, f) : ''; const nm = mask(p.place, f); return { text: cap(`${nm.includes('•••') ? 'A real place' : nm}${as && !as.includes('•••') ? `, playing ${as}` : ''}`, 120), at: p.at, label: cap(p.place, 40) }; }) })));
  const clueQ = (f) => (f.clues.length === 3 ? { type: 'clues', q: 'Which film is it?', clues: [...f.clues.map((c) => ({ text: cap(mask(c, f), 140) })), ...(f.at ? [{ text: `${f.setting?.at ? 'Set here' : 'Shot here'}${K.setWhen(f.setting) ? `, ${K.setWhen(f.setting)}` : ''}`, at: f.at, label: cap(f.setting?.place || label(f), 40) }] : []), ...(f.emoji ? [{ text: f.emoji }] : [])], answer: label(f), wrong: wrongFilms(f), item: f.id, note: about(f) } : null);
  push({ id: 'guess-clues', group: 'Guess the film', name: 'Clue by clue', icon: '🔎', desc: 'From the hardest clue to the easiest: name it as early as you can', music: music.mixed }, lv(1).map(clueQ));
  push({ id: 'guess-clues-2', group: 'Guess the film', name: 'Clue by clue II', icon: '🔎', desc: 'For film lovers', music: music.mixed, count: 12 }, lv(2, 3).map(clueQ));
  push({ id: 'guess-emoji', group: 'Guess the film', name: 'Emoji films', icon: '🤔', desc: 'A few emoji: which film?', music: music.mixed }, lv(1, 2).filter((f) => f.emoji).map((f) => choice(`Which film is this? ${f.emoji}`, label(f), wrongFilms(f), { item: f.id, note: about(f) })));
  const plotQ = (f) => { const t = mask(f.plot, f); return f.plot && (t.match(/•••/g) ?? []).length < 8 ? choice(`Which film tells this story? ${cap(t, 330)}`, label(f), wrongFilms(f), { item: f.id, note: about(f) }) : null; };
  push({ id: 'guess-plot', group: 'Guess the film', name: 'Which film tells this story?', icon: '📖', desc: 'The plot, with the names hidden', music: music.calm }, lv(1).map(plotQ));
  push({ id: 'guess-plot-2', group: 'Guess the film', name: 'Which film tells this story? II', icon: '📖', desc: 'Stories from world cinema', music: music.calm, count: 12 }, lv(2, 3).map(plotQ));
  push({ id: 'guess-line', group: 'Guess the film', name: 'Famous lines', icon: '💬', desc: 'One line: which film?', music: music.calm }, films.filter((f) => f.line && !mask(f.line.text, f).includes('•••')).map((f) => choice(`Which film is this line from? “${f.line.text}”${f.line.original && fold(f.line.original) !== fold(f.line.text) ? ` (${f.line.original})` : ''}`, label(f), wrongFilms(f), { item: f.id, note: f.line.speaker ? `Said by ${f.line.speaker}.` : about(f) })));

  // ======== The map of films ========
  const setTap = (f) => (f.setting?.at && f.setting.country ? { type: 'tap', q: `Where is “${f.title}” (${f.year}) set? Tap the place.`, at: f.setting.at, km: 400, item: f.id, view: wide(f.setting.at), note: cap(`${K.setWords(f)}. ${f.setting.text}`, 260) } : null);
  push({ id: 'set-where', group: 'The map of films', name: 'Where is it set?', icon: '🗺️', desc: 'Tap the place where each story happens', music: music.mixed }, lv(1).map(setTap));
  push({ id: 'set-where-2', group: 'The map of films', name: 'Where is it set? II', icon: '🗺️', desc: 'Stories from every corner of the world', music: music.mixed, count: 12 }, lv(2, 3).map(setTap));
  const shotLabel = (f, p) => cap(`${p.place}${p.as ? `, as ${p.as}` : ''} (${f.title})`, 60);
  const shotAfter = (f, p) => ({ at: p.at, zoom: 6, pins: [{ at: p.at, label: shotLabel(f, p), icon: '🎥' }, ...(f.setting?.at && km(f.setting.at, p.at) > 300 ? [{ at: f.setting.at, label: cap(`Set in ${f.setting.place}`, 60), icon: '📖' }] : [])], ...(f.setting?.at && km(f.setting.at, p.at) > 300 ? { route: [f.setting.at, p.at], zoom: 2.5 } : {}) });
  const shotTap = (f) => shot(f).slice(0, 2).map((p) => ({ type: 'tap', q: p.as ? `“${f.title}” (${f.year}) shows ${p.as}. Where was this really filmed? Tap the place.` : `“${f.title}” (${f.year}) was filmed on location. Tap one of the real places: where is ${mask(p.place, f).includes('•••') ? 'it' : p.place}?`, at: p.at, km: 350, item: f.id, view: wide(p.at), after: shotAfter(f, p), note: cap([`${p.place}.`, p.text || f.making].join(' '), 280) }));
  push({ id: 'shot-where', group: 'The map of films', name: 'Where was it filmed?', icon: '🎥', desc: 'The real place behind the story: tap it', music: music.epic }, lv(1).flatMap(shotTap));
  push({ id: 'shot-where-2', group: 'The map of films', name: 'Where was it filmed? II', icon: '🎥', desc: 'For location hunters', music: music.epic, count: 12 }, lv(2, 3).flatMap(shotTap));
  const often = new Map(); for (const f of films) for (const p of f.standin) often.set(p.country, (often.get(p.country) ?? 0) + 1);
  const standCountries = [...often].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([c]) => c);
  push({ id: 'stand-ins', group: 'The map of films', name: 'Stand-ins: one country plays another', icon: '🎭', desc: 'Spain as Russia, Jordan as Mars: where was it really shot?', music: music.epic }, films.flatMap((f) => f.standin.slice(0, 2).map((p) => {
    const mine = new Set(f.filmed.map((x) => x.country));
    return choice(`In “${f.title}” (${f.year}), which country really played ${p.as}?`, D.countries.get(p.country), [D.countries.get(f.setting.country), ...shuffle(standCountries.filter((c) => !mine.has(c) && c !== f.setting.country), r).map((c) => D.countries.get(c))].filter((x) => x), { item: f.id, after: shotAfter(f, p), note: cap(`${p.place}. ${p.text || f.making}`, 280) });
  })));
  const setF = films.filter((f) => f.setting?.at && f.setting.place && f.level <= 2);
  push({ id: 'set-which', group: 'The map of films', name: 'Which film is set there?', icon: '📍', desc: 'A place and a time: name the film', music: music.mixed, count: 12 }, setF.map((f) => { const w = mask(K.setWords(f), f); return w.includes('•••') ? null : choice(`Which film is set in ${w}?`, label(f), wrongFilms(f, (x) => x.setting?.at && (km(x.setting.at, f.setting.at) > 300 || Math.abs((x.setting.from ?? 0) - (f.setting.from ?? 0)) > 40)), { item: f.id, view: { at: f.setting.at, zoom: 5, pins: [{ at: f.setting.at, label: '?', icon: '🎬' }] }, note: about(f) }); }));
  const spots = D.places.spots.map((p) => ({ p, own: p.films?.map((id) => filmById.get(id)).filter(Boolean) ?? [] })).filter((x) => x.own.length);
  push({ id: 'spots', group: 'The map of films', name: 'Famous locations', icon: '🏜️', desc: 'Monument Valley, the Odessa Steps, a Roman fountain: which film used them?', music: music.epic }, spots.flatMap(({ p, own }) => own.slice(0, 2).map((f) => choice(`Which of these films used this place: ${plain(p.name)}?`, label(f), wrongFilms(f, (x) => !own.includes(x) && !(x.filmed ?? []).some((y) => km(y.at, p.at) < 40)), { item: p.item, view: { at: p.at, zoom: 6, pins: [{ at: p.at, label: cap(p.name, 40), icon: '🎥' }] }, note: cap(p.text || p.details, 260) }))));
  push({ id: 'spots-map', group: 'The map of films', name: 'Find the location', icon: '🧭', desc: 'Studios, cinemas, landscapes and famous stairs: tap them on the map', music: music.mixed }, D.places.spots.map((p) => ({ type: 'tap', q: `Where is ${plain(p.name)}? Tap the place.`, at: p.at, km: 350, item: p.item, view: wide(p.at), note: cap(p.text, 260) })));
  push({ id: 'places-in-films', group: 'The map of films', name: 'Places in the films', icon: '📌', desc: 'What happens where: find it on the map', music: music.mixed, count: 12 }, lv(1, 2).flatMap((f) => f.places.filter((p) => p.role).map((p) => ({ type: 'tap', q: cap(`In “${f.title}” (${f.year}): ${p.role.replace(/\.$/, '')}. Tap where it is.`, 300), at: p.at, km: 250, item: f.id, view: { at: [Math.round(p.at[0] / 30) * 30, Math.round(p.at[1] / 30) * 30 || 15], zoom: 2 }, after: { at: p.at, zoom: 8, pins: [{ at: p.at, label: cap(p.name, 40), icon: '📌' }] }, note: `${p.name}.` }))));
  const trips = films.filter((f) => f.places.length >= 4 && span(f) > 150 && f.level <= 2);
  const nextQs = trips.flatMap((f) => {
    const out = [], route = f.places.map((p) => p.at);
    const idx = shuffle(f.places.map((_, k) => k), r).slice(0, 4).sort((a, b) => a - b), names = idx.map((k) => fold(f.places[k].name));
    if (new Set(names).size === 4) out.push({ type: 'order', q: `The journey of “${f.title}” (${f.year}): put these stops in order.`, low: 'First', high: 'Last', things: idx.map((k) => ({ text: cap(f.places[k].name, 60), value: k + 1 })), item: f.id, after: { at: route[0], zoom: 3, route, pins: f.places.slice(0, 8).map((p, k) => ({ at: p.at, label: `${k + 1}. ${cap(p.name, 30)}` })) }, note: cap(f.places.map((p) => p.name).join(' → '), 300) });
    for (let k = 1; k < f.places.length; k++) if (km(route[k - 1], route[k]) > 150) out.push({ type: 'tap', q: `“${f.title}” (${f.year}): after ${f.places[k - 1].name}, where does the story go next?`, at: route[k], km: 300, item: f.id, view: { at: route[k - 1], zoom: 3, pins: [{ at: route[k - 1], label: cap(f.places[k - 1].name, 40), icon: '📍' }] }, after: { at: route[k], zoom: 4, route: route.slice(0, k + 1), pins: [{ at: route[k], label: cap(f.places[k].name, 40), icon: '📍' }] }, note: cap(`${f.places[k].name}: ${f.places[k].role}`, 240) });
    return out;
  });
  push({ id: 'next-stop', group: 'The map of films', name: 'Follow the journey', icon: '🧳', desc: 'Where does the story go next?', music: music.epic, count: 12 }, nextQs);

  // ======== Time ========
  const timed = films.filter((f) => f.setting?.from != null);
  const ord = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return s[(v - 20) % 10] || s[v] || s[0]; };
  const century = (y) => { const c = y < 0 ? Math.ceil(-y / 100) : Math.floor((y - 1) / 100) + 1; return `${c}${ord(c)} century${y < 0 ? ' BC' : ''}`; };
  push({ id: 'set-when', group: 'Time', name: 'When is it set?', icon: '⌛', desc: 'The time inside the story, not the year it was made', music: music.mixed }, timed.filter((f) => f.level <= 2 && Math.abs(f.setting.from - f.year) > 4).map((f) => {
    const y = f.setting.from, base = { item: f.id, note: cap(`${K.setWords(f)}. ${f.setting.text}`, 240) };
    if (y > 1700 && y < 2026 && !f.setting.approx) return { type: 'year', q: `In which year does “${f.title}” (made in ${f.year}) begin, in the story?`, year: y, ...base };
    if (y > 1800 && y < 2026) { const d = Math.floor(y / 10) * 10; return choice(`When does “${f.title}” (made in ${f.year}) take place, in the story?`, `The ${d}s`, shuffle([-60, -40, -20, 20, 40].map((x) => d + x).filter((x) => x < 2030), r).map((x) => `The ${x}s`), base); }
    return choice(`When does “${f.title}” (made in ${f.year}) take place, in the story?`, century(y), shuffle(uniq([-300, -200, -100, 100, 200, 300].map((d) => century(y + d || 1)).filter((x) => x !== century(y))), r), base);
  }));
  push({ id: 'made-when', group: 'Time', name: 'When was it made?', icon: '📅', desc: 'The year each film came out', music: music.mixed }, lv(1).map((f) => ({ type: 'year', q: `When did “${f.title}” (${f.by}) come out?`, year: f.year, item: f.id, note: about(f) })));
  const times = new Map(); for (const f of films) times.set(f.title, (times.get(f.title) ?? 0) + 1);
  const only = (f) => (times.get(f.title) === 1 ? f.title : label(f));   // the year only to tell films of one title apart
  const orders = (pool, val, q, n, gap, show) => { const out = [], seen = new Set(); for (let i = 0; i < n * 2 && out.length < n; i++) { const xs = shuffle(pool, r).filter((f, k, a) => a.findIndex((g) => Math.abs(val(g) - val(f)) < gap) === k).slice(0, 4); if (xs.length < 4) break; const key = xs.map((f) => f.id).sort().join('|'); if (seen.has(key)) continue; seen.add(key); out.push({ type: 'order', q, low: 'Earliest', high: 'Latest', things: xs.map((f) => ({ text: show(f), value: val(f) })), note: cap(xs.slice().sort((a, b) => val(a) - val(b)).map((f, i) => `${i + 1}. ${f.title}: ${f.setting?.place ? `set in ${f.setting.place}` : `made in ${D.cname(f.countries[0])}`}`).join(' · '), 300) }); } return out; };
  push({ id: 'made-order', group: 'Time', name: 'Which came first?', icon: '⏳', desc: 'Four films in the order they were made', music: music.mixed }, orders(lv(1), (f) => f.year, 'Put them in the order they came out, earliest first.', 150, 1, only));
  push({ id: 'set-order', group: 'Time', name: 'History in order', icon: '🏺', desc: 'Four films in the order of the time they are SET in', music: music.epic }, orders(timed.filter((f) => f.level <= 2), (f) => f.setting.from, 'Put them in order of the time they are SET in (the story’s time), earliest first.', 200, 12, only));
  push({ id: 'films-era', group: 'Time', name: 'Films in their age', icon: '🕰️', desc: 'Silent, studio, new wave, digital: which age of cinema?', music: music.mixed, generate: [{ ask: 'era', from: { cat: 'film' }, prompt: 'Which age of cinema is “{name}” from?', count: 7 }, { ask: 'order', from: { cat: 'film', tags: ['level-1'] }, prompt: 'Put them in the order they came out, earliest first.', count: 3 }] });

  // ======== True or invented ========
  const T3 = ['true-story', 'inspired', 'real-setting', 'invented'];
  const truthQ = (f) => (f.truth && f.truth.kind !== 'documentary' ? choice(`“${f.title}” (${f.year}): what is it?`, TRUTH[f.truth.kind][1], T3.filter((k) => k !== f.truth.kind).map((k) => TRUTH[k][1]), { item: f.id, note: cap(f.truth.text, 280) }) : null);
  push({ id: 'true-or-not', group: 'True or invented', name: 'True story or invented?', icon: '⚖️', desc: 'Real events, a real setting, or nothing at all?', music: music.mixed }, [...lv(1, 2).map(truthQ), ...lv(1, 2).filter((f) => ['true-story', 'real-setting', 'invented'].includes(f.truth?.kind)).map((f) => ({ type: 'truefalse', q: `“${f.title}” (${f.year}) tells the story of real people and events.`, answer: f.truth.kind === 'true-story', item: f.id, note: cap(f.truth.text, 280) }))]);
  const real = characters.filter((c) => c.real && c.film.level <= 2), made = characters.filter((c) => !c.real && ['true-story', 'inspired', 'real-setting'].includes(c.film.truth?.kind) && c.film.level <= 2 && c.name.includes(' '));
  push({ id: 'real-people', group: 'True or invented', name: 'Did they really exist?', icon: '👤', desc: 'Real people and invented ones', music: music.mixed }, [...real, ...shuffle(made, r).slice(0, real.length)].map((c) => ({ type: 'truefalse', q: `${c.name} (“${c.film.title}”) was a real person.`, answer: !!c.real, item: c.id, note: cap(c.film.truth?.text || c.role, 260) })));
  const trueF = films.filter((f) => f.truth?.kind === 'true-story');
  push({ id: 'true-stories', group: 'True or invented', name: 'The true story behind it', icon: '📰', desc: 'What really happened: which film tells it?', music: music.calm }, trueF.map((f) => { const t = mask(f.truth.text, f); return choice(`Which film tells this true story? ${cap(t, 280)}`, label(f), wrongFilms(f, (x) => ['true-story', 'inspired'].includes(x.truth?.kind)), { item: f.id, note: about(f) }); }));

  // ======== People ========
  const dirPool = (f, same) => directors.filter((d) => !f.directors.some((n) => fold(n) === fold(d.name)) && (!same || d.level <= 2)).map((d) => { const y = filmById.get(d.films[0]).year; return { value: d.name, d: Math.abs(y - f.year) / 10 + (d.country && f.dirs[0]?.country === d.country ? 0 : 1) + d.level }; });
  const whoDirected = (f) => (f.directors.length === 1 ? choice(`Who directed “${f.title}” (${f.year})?`, f.by, distractors(f.by, dirPool(f, true), 3, r, (x) => x.d), { item: f.id, note: about(f) }) : null);
  push({ id: 'who-directed', group: 'People', name: 'Who directed it?', icon: '🎬', desc: 'The great films and their directors', music: music.mixed }, lv(1).map(whoDirected));
  push({ id: 'who-directed-2', group: 'People', name: 'Who directed it? II', icon: '🎬', desc: 'Films a cinephile knows', music: music.mixed, count: 12 }, lv(2, 3).map(whoDirected));
  const great = directors.filter((d) => d.level === 1 || d.films.length >= 3);
  push({ id: 'director-film', group: 'People', name: 'One of theirs', icon: '🎞️', desc: 'Which of these films did they direct?', music: music.mixed }, great.flatMap((d) => d.films.slice(0, 4).map((id) => filmById.get(id)).map((f) => choice(`Which of these films did ${d.name} direct?`, label(f), wrongFilms(f, (x) => !d.films.includes(x.id)), { item: d.id, note: cap(d.text, 240) }))));
  const bornTap = (d) => (d.birthAt && d.birthplace ? { type: 'tap', q: `Where was the director ${d.name} born? Tap it on the map.`, at: d.birthAt, km: 350, item: d.id, view: wide(d.birthAt), note: cap(`${d.name} was born in ${d.birthplace}${d.born ? ` in ${fmtYear(yearOf(d.born))}` : ''}. ${d.text}`, 260) } : null);
  push({ id: 'directors-born', group: 'People', name: 'Where were they born?', icon: '📍', desc: 'Tap the birthplace of the great directors', music: music.mixed }, great.map(bornTap));
  push({ id: 'directors-country', group: 'People', name: 'Directors and their countries', icon: '🌍', desc: 'Where was each born (today’s borders)?', music: music.mixed, generate: [{ ask: 'country', from: { cat: 'director' }, prompt: 'In which of today’s countries was the director {name} born?' }] });
  const women = directors.filter((d) => d.gender === 'f');
  push({ id: 'women-directors', group: 'People', name: 'Women behind the camera', icon: '🎥', desc: 'Their films and where they come from', music: music.calm }, [...women.flatMap((d) => d.films.map((id) => filmById.get(id)).filter((f) => f.directors.length === 1).map((f) => choice(`Who directed “${f.title}” (${f.year})?`, d.name, distractors(d.name, women.filter((x) => x !== d).map((x) => ({ value: x.name, d: x.level })), 3, r, (x) => x.d), { item: f.id, note: about(f) }))), ...women.map(bornTap)]);
  const cast = characters.filter((c) => c.actor && c.film.level <= 2 && !fold(c.film.title).includes(fold(c.name)));
  push({ id: 'who-played', group: 'People', name: 'Who played them?', icon: '🌟', desc: 'Characters and their actors', music: music.mixed }, characters.filter((c) => c.actor && c.film.level === 1).map((c) => { const same = new Set(c.film.characters.map((x) => fold(x.actor))); return choice(`Who played ${c.name} in “${c.film.title}” (${c.film.year})?`, c.actor, distractors(c.actor, characters.filter((x) => x.actor && !same.has(fold(x.actor))).map((x) => ({ value: x.actor, d: Math.abs(x.film.year - c.film.year) + x.film.level * 3 })), 3, r, (x) => x.d), { item: c.film.id, note: cap(c.role ? `${c.name}: ${c.role}.` : about(c.film), 220) }); }));
  const names = new Map(); for (const c of characters) names.set(fold(c.name), (names.get(fold(c.name)) ?? 0) + 1);
  push({ id: 'character-film', group: 'People', name: 'Which film are they from?', icon: '🎭', desc: 'A character: name the film', music: music.mixed }, cast.filter((c) => names.get(fold(c.name)) === 1).map((c) => { const t = fold(c.film.title).split(' '); return fold(c.name).split(' ').some((w) => w.length > 3 && t.includes(w)) ? null : choice(`Which film is ${c.name} from?`, label(c.film), wrongFilms(c.film), { item: c.id, note: cap(`${c.role ? `${c.role}. ` : ''}${c.actor ? `Played by ${c.actor}.` : ''}`, 220) }); }));

  // ======== Sources and prizes ========
  const booked = films.filter((f) => f.sourceTitle && ['novel', 'short-story', 'play', 'memoir', 'nonfiction', 'comic', 'musical'].includes(f.source));
  push({ id: 'from-page', group: 'Books and prizes', name: 'From page to screen', icon: '📚', desc: 'The books and plays behind the films', music: music.calm }, [
    ...booked.filter((f) => f.sourceAuthor && f.level <= 2).map((f) => choice(`Who wrote the ${{ novel: 'novel', 'short-story': 'story', play: 'play', memoir: 'memoir', nonfiction: 'book', comic: 'comic', musical: 'musical' }[f.source]} behind “${f.title}” (${f.year})?`, f.sourceAuthor, distractors(f.sourceAuthor, booked.filter((x) => x.source === f.source || x.source === 'novel').map((x) => ({ value: x.sourceAuthor, d: Math.abs(x.year - f.year) })).filter((x) => x.value), 3, r, (x) => x.d), { item: f.id, note: cap(`${f.sourceTitle} by ${f.sourceAuthor}. ${f.why}`, 240) })),
    ...booked.filter((f) => fold(f.sourceTitle) !== fold(f.title) && !fold(f.sourceTitle).includes(fold(f.title)) && f.level <= 2).map((f) => choice(`Which film is based on “${f.sourceTitle}”${f.sourceAuthor ? ` by ${f.sourceAuthor}` : ''}?`, label(f), wrongFilms(f, (x) => x.sourceTitle && fold(x.sourceTitle) !== fold(f.sourceTitle)), { item: f.id, note: about(f) })),
    ...lv(1).filter((f) => f.source).map((f) => choice(`What is “${f.title}” (${f.year}) based on?`, SOURCES[f.source], shuffle(Object.entries(SOURCES).filter(([k]) => k !== f.source && !(k === 'nonfiction' && f.source === 'memoir') && !(k === 'memoir' && f.source === 'nonfiction') && !(k === 'true-events' && ['true-story', 'inspired'].includes(f.truth?.kind))).map(([, v]) => v), r), { item: f.id, note: f.sourceTitle ? cap(`${f.sourceTitle}${f.sourceAuthor ? ` by ${f.sourceAuthor}` : ''}.`, 200) : cap(f.truth?.text || f.why, 220) })) ]);
  const won = films.flatMap((f) => uniq(f.awards).map((a) => ({ f, a })));
  push({ id: 'prizes', group: 'Books and prizes', name: 'Oscars, palms, lions and bears', icon: '🏆', desc: 'Which film won it?', music: music.mixed }, won.map(({ f, a }) => choice(`Which of these films won ${PRIZES[a][0]}?`, label(f), wrongFilms(f, (x) => !x.awards.includes(a)), { item: f.id, note: about(f), ...(f.at ? {} : { after: { at: PRIZES[a][2], zoom: 5 } }) })));
  const orig = films.filter((f) => f.original && f.original.length < 70 && !fold(f.title).split(' ').some((w) => w.length > 4 && fold(f.original).includes(w)));
  push({ id: 'original-titles', group: 'Books and prizes', name: 'Original titles', icon: '🔤', desc: '“Les Quatre Cents Coups”, “Ladri di biciclette”…: which film is it?', music: music.mixed }, orig.map((f) => choice(`Which film is “${f.original}”?`, label(f), (films.filter((x) => x !== f && x.original && x.countries[0] === f.countries[0]).length >= 3 ? wrongFilms(f, (x) => x.countries[0] === f.countries[0]) : wrongFilms(f, (x) => regionOf(x.countries[0]) === regionOf(f.countries[0]))), { item: f.id, note: about(f) })));

  // ======== Music in films ========
  const sounded = films.filter((f) => f.sound.length);
  push({ id: 'music-film', group: 'Music in films', name: 'Which film uses this music?', icon: '🎼', desc: 'The classical pieces of the cinema: listen and name the film' }, sounded.flatMap((f) => f.sound.map((m) => { const also = new Set(sounded.filter((x) => x.sound.some((y) => y.clip.src === m.clip.src)).map((x) => x.id)); return choice('Which of these films uses the music you are hearing?', label(f), wrongFilms(f, (x) => !also.has(x.id) && !x.music.some((y) => fold(y.title) === fold(m.title))), { audio: m.clip, item: f.id, note: `${m.composer}: ${m.title}.` }); })));
  push({ id: 'music-compare', group: 'Music in films', name: 'Hear the film', icon: '⚖️', desc: 'Three pieces side by side: which one is in the film?', count: 8 }, sounded.map((f) => { const m = f.sound[0], others = shuffle(sounded.filter((x) => x.id !== f.id && !x.sound.some((y) => f.sound.some((z) => z.clip.src === y.clip.src))), r).filter((x, k, a) => a.findIndex((y) => y.sound[0].clip.src === x.sound[0].clip.src) === k).slice(0, 2); return others.length < 2 ? null : { type: 'listen', q: `Which of these pieces is heard in “${f.title}” (${f.year})?`, answer: { text: cap(`${m.composer}: ${m.title}`, 90), audio: m.clip }, wrong: others.map((x) => ({ text: cap(`${x.sound[0].composer}: ${x.sound[0].title} (${x.title})`, 110), audio: x.sound[0].clip })), item: f.id }; }));
  push({ id: 'music-piece', group: 'Music in films', name: 'Name the piece', icon: '🎻', desc: 'Which classical piece does the film use?', music: music.calm }, films.filter((f) => f.heard.length).map((f) => { const m = f.heard[0], t = `${m.composer}: ${m.title}`; return choice(`Which classical piece is heard in “${f.title}” (${f.year})?`, cap(t, 100), distractors(t, films.filter((x) => x !== f).flatMap((x) => x.heard).filter((y) => !f.heard.some((z) => z.title === y.title)).map((y) => cap(`${y.composer}: ${y.title}`, 100)), 3, r), { item: f.id }); }));

  // ======== World cinema and eras ========
  const mix = (fs) => [...fs.map(whoDirected), ...fs.map(setTap), ...fs.flatMap((f) => shotTap(f).slice(0, 1)), ...fs.map(clueQ), ...fs.map(plotQ), ...fs.filter((f) => f.places.length >= 3).map(journeyQ)];
  for (const [rid, [rname, icon]] of Object.entries(REGIONS)) { const fs = films.filter((f) => regionOf(f.countries[0]) === rid); if (fs.length >= 8) push({ id: `world-${rid}`, group: 'World cinema', name: rname, icon, desc: `${fs.length} films: who, where, when`, music: music.region[rid]?.length ? music.region[rid] : music.mixed, count: 12, max: 320 }, mix(fs)); }
  for (const e of ERAS) { const fs = films.filter((f) => f.era === e.id); if (fs.length >= 6) push({ id: `era-${e.id}`, group: 'Eras', name: eraName(e.id), icon: e.icon, desc: `${fs.length} films`, music: music.era[e.id], count: 12, max: 320 }, mix(fs)); }
  for (const g of Object.keys(GENRES)) { const fs = films.filter((f) => f.genre === g); if (fs.length >= 24) push({ id: `genre-${g}`, group: 'Genres', name: genreName(g), icon: GENRES[g][1], desc: `${fs.length} films`, music: g === 'noir' ? music.era.studio : g === 'war' || g === 'epic' || g === 'science-fiction' ? music.epic : music.mixed, count: 12, max: 240 }, mix(fs)); }
  const movs = new Map(D.learning.movements.filter((m) => m?.id).map((m) => [m.id, plain(m.name)]));
  push({ id: 'movements', group: 'History', name: 'Movements and new waves', icon: '🌊', desc: 'Neorealism, New Wave, Cinema Novo, Dogme…: where does the film belong?', music: music.mixed }, films.filter((f) => movs.has(f.movement)).map((f) => choice(`Which movement or school does “${f.title}” (${f.year}, ${f.by}) belong to?`, movs.get(f.movement), distractors(movs.get(f.movement), [...movs].filter(([id]) => id !== f.movement).map(([, n]) => n), 3, r), { item: f.id, note: about(f) })));

  // ======== Craft and history: the learning files ========
  const terms = D.learning.terms.filter((t) => t?.term && t.short);
  for (const l of [1, 2, 3]) {
    const ts = terms.filter((t) => (t.level ?? 1) === l); if (ts.length < 6) continue;
    const def = (t) => choice(`What is “${plain(t.term)}”, in cinema?`, cap(t.short, 120), distractors(cap(t.short, 120), terms.filter((x) => x.id !== t.id && (x.kind === t.kind || l === 1)).map((x) => cap(x.short, 120)), 3, r), { item: `term-${slug(t.id)}`, note: cap(t.text, 240) });
    const name = (t) => choice(`Which film term is this: ${cap(t.short, 140)}?`, plain(t.term), distractors(plain(t.term), terms.filter((x) => x.id !== t.id && x.kind === t.kind).map((x) => plain(x.term)), 3, r), { item: `term-${slug(t.id)}` });
    push({ id: `terms-${l}`, group: 'Craft', name: ['Film terms I', 'Film terms II', 'Film terms III (master)'][l - 1], icon: '🎞️', desc: `${ts.length} terms: what do they mean?`, music: music.calm }, [...ts.map(def), ...ts.map(name)]);
  }
  const NAMES = { 'craft-1': ['Craft', 'How films are made I'], 'craft-2': ['Craft', 'How films are made II'], 'craft-3': ['Craft', 'How films are made III (master)'], 'history-1': ['History', 'History of cinema I'], 'history-2': ['History', 'History of cinema II'], 'history-3': ['History', 'History of cinema III (master)'], 'true-stories': ['True or invented', 'Facts and films'], records: ['History', 'Firsts and records'] };
  const byQuiz = new Map(); for (const x of D.learning.questions) if (x?.quiz) byQuiz.set(x.quiz, [...(byQuiz.get(x.quiz) ?? []), x]);
  for (const [qid, xs] of byQuiz) { const [group, name] = NAMES[qid] ?? ['History', cap(qid.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()), 50)]; const qs = xs.map((x) => handQ(x, D, K)).filter(Boolean); push({ id: `q-${slug(qid)}`, group, name, icon: group === 'Craft' ? '🎥' : '🏛️', desc: `${qs.length} questions`, music: music.calm }, qs); }
  for (const l of lessons) { const qs = (l.quiz ?? []).map((x) => handQ(x, D, K)).filter(Boolean); if (qs.length >= 5) push({ id: `lq-${l.id}`, group: `Lesson quizzes: ${l.groupName}`, name: l.name, icon: l.icon, desc: 'Test yourself after the lesson', count: Math.min(10, qs.length), music: l.musicList }, qs); }

  // ======== Exams ========
  const all = quizzes.flatMap((z) => (z.questions ?? []).map((x) => ({ x, z })));
  const lvlOf = ({ z }) => (/III|master/i.test(z.name) ? 3 : /-2$|II\b/.test(`${z.id}|${z.name}`) || /^(movements|music-piece|original-titles|q-records)/.test(z.id) ? 2 : 1);
  for (const [id, name, icon, lvs, n] of [['exam-moviegoer', 'Exam: moviegoer', '🥉', [1], 20], ['exam-cinephile', 'Exam: cinephile', '🥈', [1, 2], 25], ['exam-master', 'Exam: master of cinema', '🥇', [2, 3], 30]]) {
    const per = new Map(), picked = [];
    for (const y of shuffle(all.filter((y) => lvs.includes(lvlOf(y)) && y.x.type !== 'listen' && !y.z.id.startsWith('lq-')), r)) { const k = per.get(y.z.id) ?? 0; if (k >= 14) continue; per.set(y.z.id, k + 1); picked.push(y.x); if (picked.length >= 600) break; }
    push({ id, group: 'Exams', name, icon, desc: `${n} questions from the whole pack`, count: n, music: music.mixed }, picked);
  }

  // ======== After the answer: the map ========
  const spotAt = (id) => { const p = D.places.spots.find((x) => x.item === id); return p ? { at: p.at, label: plain(p.name), icon: '🎥' } : null; };
  const tag = (f, place) => { const p = (place ?? '').split(/,| and /)[0]; return p && f.title.length + p.length < 44 ? `${f.title}: ${p}` : f.title; };
  const placeAfter = (id) => {
    const f = filmById.get(id) ?? characters.find((c) => c.id === id)?.film;
    if (f) return f.setting?.at ? { at: f.setting.at, label: tag(f, f.setting.place), icon: '🎬' } : f.at ? { at: f.at, label: tag(f, 'shot here'), icon: '🎥' } : null;
    const d = directors.find((x) => x.id === id); if (d) return d.birthAt ? { at: d.birthAt, label: `${d.name}: born in ${d.birthplace}`, icon: '🎬' } : null;
    return spotAt(id);
  };
  // A term leads to a film that shows it; a hand-written question to the film or director it names, or else to the page of
  // its lesson that tells the answer; films put in order to all their places, joined in the right order.
  const termPlace = new Map(D.learning.terms.filter((t) => t?.id).map((t) => [`term-${slug(t.id)}`, (t.examples ?? []).map((e) => e?.film).concat(t.film ?? []).filter((id) => filmById.get(id)?.at).map(placeAfter).find(Boolean) ?? null]));
  const said = [...films.filter((f) => f.at && (f.title.length >= 8 || / /.test(f.title))).map((f) => [f.title, f.id]), ...directors.filter((d) => d.birthAt && / /.test(d.name)).map((d) => [d.name, d.id])].sort((a, b) => b[0].length - a[0].length);
  const named = (x) => { const t = [x.q, x.answer, x.note].filter((v) => typeof v === 'string').join(' · '); const hit = said.find(([n]) => { const i = t.indexOf(n); return i >= 0 && !/[\p{L}\d]/u.test(t[i - 1] ?? ' ') && !/[\p{L}\d]/u.test(t[i + n.length] ?? ' '); }); return hit ? placeAfter(hit[1]) : null; };
  const long = (t) => new Set(fold(t).split(' ').filter((w) => w.length > 4));
  const lessonStops = new Map(lessons.map((l) => [`lq-${l.id}`, l.stops.map((st) => ({ st, words: long(`${st.title} ${st.text}`) }))]));
  const page = (z, x) => { const stops = lessonStops.get(z.id); if (!stops) return null; const ws = [...long([x.q, x.answer, x.note].join(' '))]; const best = stops.map((o) => [ws.filter((w) => o.words.has(w)).length, o.st]).sort((a, b) => b[0] - a[0])[0]; return best?.[0] ? { at: best[1].at, label: best[1].pins?.[0]?.label ?? best[1].title, icon: best[1].icon } : null; };
  const byLabel = new Map(films.map((f) => [only(f), f]));
  const several = (x) => {
    const fs = [...x.things].sort((a, b) => a.value - b.value).map((t) => byLabel.get(t.text)).filter((f) => f?.at); if (fs.length < 3) return null;
    const v = fs.reduce((o, f) => { const [a, b] = f.at.map((d) => (d * Math.PI) / 180); return [o[0] + Math.cos(b) * Math.cos(a), o[1] + Math.cos(b) * Math.sin(a), o[2] + Math.sin(b)]; }, [0, 0, 0]), flat = Math.hypot(v[0], v[1]);
    const at = [Math.atan2(v[1], v[0]), Math.atan2(v[2], flat)].map((d) => Math.round((d * 1800) / Math.PI) / 10), far = Math.max(...fs.map((f) => km(at, f.at)));
    return { at, zoom: Math.max(2.2, Math.min(6, 1 + Math.log2(5000 / far))), pins: fs.map((f, i) => ({ at: f.at, label: cap(`${i + 1}. ${f.title}`, 48) })), route: fs.map((f) => f.at) };
  };
  let placed = 0, total = 0;
  for (const z of quizzes) for (const x of z.questions ?? []) {
    total++; if (x.after) { placed++; continue; }
    const journey = x.type === 'clues' && x.clues.filter((c) => c.at).length >= 2; if (journey) { placed++; continue; }   // the app shows its whole route
    if (x.type === 'order') { const a = several(x); if (a) { x.after = a; placed++; continue; } }
    const p = (x.item ? placeAfter(x.item) ?? termPlace.get(x.item) : null) ?? named(x) ?? page(z, x); if (!p) continue;
    x.after = { at: p.at, zoom: x.type === 'tap' ? 6 : 5, pins: [{ at: p.at, label: cap(p.label, 60), icon: p.icon }] }; placed++;
  }

  // ======== Dailies ========
  const ids = new Set(quizzes.map((z) => z.id)), has = (xs) => xs.filter((x) => ids.has(x));
  const dailies = [
    { id: 'daily', name: 'Cinema daily', icon: '🗓️', desc: 'Five questions a day from the whole pack', count: 5, music: music.mixed, quizzes: has(['guess-journey', 'shot-where', 'guess-emoji', 'true-or-not', 'who-directed', 'set-where', 'guess-line', 'made-order', 'guess-clues', 'stand-ins']) },
    { id: 'daily-journey', name: 'Journey of the day', icon: '🧭', desc: 'Three films to guess by their places', count: 3, music: music.epic, quizzes: has(['guess-journey', 'guess-journey-2', 'guess-shoot']) },
    { id: 'daily-map', name: 'Film locations daily', icon: '🎥', desc: 'Five places a day: sets, stand-ins, journeys', count: 5, music: music.epic, quizzes: has(['shot-where', 'shot-where-2', 'stand-ins', 'spots', 'spots-map', 'places-in-films', 'set-where-2', 'next-stop']) },
    { id: 'daily-master', name: 'Master’s daily', icon: '👑', desc: 'The hard side: craft, history, original titles, world cinema', count: 5, music: music.calm, quizzes: has(['q-craft-3', 'q-history-3', 'terms-3', 'original-titles', 'who-directed-2', 'guess-clues-2', 'movements', 'music-piece']) },
  ].filter((d) => d.quizzes.length);
  log.push(`quizzes: ${quizzes.length}, questions: ${total}, with a place after the answer: ${placed}`);
  return { quizzes, dailies };
}

/** A hand-written question from the learning files, in the format's shape. */
export function handQ(x, D, K) {
  if (!x?.q) return null;
  const item = x.film && D.filmById.has(x.film) ? x.film : x.term && K.itemIds.has(`term-${slug(x.term)}`) ? `term-${slug(x.term)}` : null;
  const base = { q: cap(x.q, 400), ...(x.note ? { note: cap(x.note, 300) } : {}), ...(item ? { item } : {}) };
  if (x.type === 'truefalse') return typeof x.answer === 'boolean' ? { type: 'truefalse', ...base, answer: x.answer } : null;
  if (x.type === 'order') { const ts = (x.things ?? []).filter((t) => t?.text && Number.isFinite(t.value)); return ts.length < 3 || new Set(ts.map((t) => t.value)).size !== ts.length ? null : { type: 'order', ...base, things: ts.slice(0, 6).map((t) => ({ text: cap(t.text, 80), value: t.value })) }; }
  if (x.type === 'year') return Number.isInteger(x.year) ? { type: 'year', ...base, year: x.year } : null;
  if (x.answer == null || !Array.isArray(x.wrong)) return null;
  const answer = cap(String(x.answer), 140), wrong = uniq(x.wrong.map((y) => cap(String(y), 140))).filter((y) => y && fold(y) !== fold(answer)).slice(0, 5);
  return wrong.length ? { ...base, answer, wrong } : null;
}
