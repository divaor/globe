// The pack's quizzes and daily challenges. Writers (who wrote it, where they were born, pen names, the Nobel), books
// (when, what kind, which language, original titles, movements), the map (where and when a book is set, the places in
// it, the journeys), characters (whose story, who says it), lines (first lines and famous quotes), the music books
// inspired (listen and name the book), the craft and history of literature (hand-written questions), each lesson's quiz,
// literatures of each part of the world, and the master exams. After every answer the globe flies to the place it is
// about: where the book is set, where the writer was born.
import { ERAS, eraName, eraShort, GENRE_NAMES, GENRE_FAMILY } from './data.mjs';
import { fmtYear } from './core.mjs';
import { rng, shuffle, distractors, yearOf, plain, cap, fold, uniq, slug } from '../../shared/util.mjs';
import { fits } from '../../classical-music/lib/core.mjs';

// A round asks 10–12; a quiz keeps enough for many rounds without making the pack slow to load on a phone.
const MAX_Q = 1000;
const km = (a, b) => { const R = 6371, t = Math.PI / 180; const dLat = (b[1] - a[1]) * t, dLon = (b[0] - a[0]) * t; const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
export const REGIONS = {
  europe: ['Europe', '🏰', 'ALB AND AUT BEL BGR BIH BLR CHE CYP CZE DEU DNK ESP EST FIN FRA GBR GRC HRV HUN IRL ISL ITA LIE LTU LUX LVA MDA MKD MLT MNE NLD NOR POL PRT ROU RUS SRB SVK SVN SWE UKR VAT'],
  americas: ['The Americas', '🌎', 'ARG BOL BRA CAN CHL COL CRI CUB DOM ECU GTM HND HTI JAM MEX NIC PAN PER PRI PRY SLV TTO URY USA VEN LCA MTQ GLP BRB'],
  'east-asia': ['East Asia', '🏯', 'CHN JPN KOR PRK TWN MNG HKG VNM'],
  'south-asia': ['South and Southeast Asia', '🪷', 'IND PAK BGD NPL LKA AFG IDN PHL MYS THA MMR KHM SGP'],
  'middle-east': ['The Middle East and North Africa', '🕌', 'IRN IRQ SYR LBN ISR PSE JOR SAU YEM OMN ARE QAT KWT TUR EGY LBY TUN DZA MAR SDN AZE ARM GEO UZB TJK TKM KAZ KGZ'],
  africa: ['Africa', '🌍', 'NGA SEN MLI GIN GHA KEN ZAF BWA CMR CIV TZA UGA ETH ZWE ZMB COD COG AGO MOZ SOM RWA BEN TGO BFA NER TCD MDG MUS'],
  oceania: ['Oceania', '🏝️', 'AUS NZL PNG FJI WSM TON'],
};
export const regionOf = (iso) => Object.entries(REGIONS).find(([, v]) => v[2].split(' ').includes(iso))?.[0] ?? null;

/** Background playlists: the music of each era (and of each part of the world), from the time and place. */
export function playlists(D, K) {
  if (K._pl) return K._pl;
  const era = {};
  for (const e of ERAS) {
    const mid = e.id === 'antiquity' ? -400 : e.id === 'contemporary' ? 1930 : e.id === 'postwar' ? 1920 : Math.round((e.start + e.end) / 2);
    era[e.id] = K.musicFor({ year: mid, country: null, n: 30 });
  }
  const region = {};
  const rep = { europe: ['FRA', 1800], americas: ['ARG', 1900], 'east-asia': ['CHN', 1000], 'south-asia': ['IND', 1500], 'middle-east': ['IRN', 1300], africa: ['NGA', 1950], oceania: ['AUS', 1900] };
  for (const [id, [c, y]] of Object.entries(rep)) region[id] = K.musicFor({ year: y, country: c, n: 24 });
  const mixed = uniq(ERAS.flatMap((e) => era[e.id].slice(0, 8)));
  const calm = K.musicFor({ year: 1830, country: 'POL', n: 30 });
  return (K._pl = { era, region, mixed, calm });
}

export function buildQuizzes(D, K, lessons, log) {
  const r = rng(1605);
  const { authors, authorById, works, characters } = D;
  const music = playlists(D, K);
  const quizzes = [];
  const ay = (a) => yearOf(a?.born) ?? (a ? (works.find((w) => w.author === a.id) ? yearOf(works.find((w) => w.author === a.id).year) - 35 : 1800) : 1800);
  const wy = (w) => yearOf(w.year);
  const wlabel = (w) => (w.author ? `${K.short(w.author)}: ${w.title}` : w.title);
  const aname = (id) => authorById.get(id)?.name ?? null;
  const nearYear = (y) => (x) => Math.abs((x.y ?? 0) - y);
  const choice = (text, answer, wrong, extra = {}) => {
    const ws = uniq(wrong.map(String)).filter((x) => fold(x) !== fold(answer)).slice(0, 3);
    return ws.length >= 2 ? { q: text, answer, wrong: ws, ...extra } : null;
  };
  const need = { where: 1, year: 2, order: 4 };
  const push = (quiz, list = []) => {
    const qs = list.filter(Boolean);
    if (quiz.generate) { quiz.generate = quiz.generate.filter((g) => fits(K.items, ERAS, g.from, g.ask, need[g.ask] ?? 4)); if (!quiz.generate.length) delete quiz.generate; }
    if (qs.length + (quiz.generate?.length ? 10 : 0) < 6) { log.push(`quiz ${quiz.id}: too few questions (${qs.length})`); return; }
    const { max = MAX_Q, ...rest } = quiz;
    quizzes.push({ count: 10, volume: 0.25, ...rest, ...(qs.length ? { questions: shuffle(qs, r).slice(0, max) } : {}) });
  };
  const lineText = (l) => (l.english ? `“${l.english}”${l.original && fold(l.original) !== fold(l.english) && l.original.length < 200 ? ` (${l.original})` : ''}` : `“${l.original}”`);
  const famWorks = (lvl) => works.filter((w) => (Array.isArray(lvl) ? lvl.includes(w.level) : w.level === lvl));
  const sameEraWorks = (w, pred = () => true) => works.filter((x) => x.id !== w.id && x.author !== w.author && pred(x)).map((x) => ({ value: wlabel(x), y: wy(x) ?? 1800 }));
  const eraMusic = (e) => music.era[e] ?? music.mixed;

  // ======== Writers ========
  const whoWrote = (w, sameEra) => {
    const a = authorById.get(w.author); if (!a) return null;
    // sameEra: true (writers of the same era), 'region' (of the same part of the world), false (any).
    const pool = authors.filter((x) => x.id !== a.id && (sameEra === 'region' ? regionOf(x.country) === regionOf(a.country) : !sameEra || x.era === a.era)).map((x) => ({ value: x.name, y: ay(x) }));
    return choice(`Who wrote “${w.title}”${w.original && fold(w.original) !== fold(w.title) && w.original.length < 60 ? ` (${w.original})` : ''}?`,
      a.name, distractors(a.name, pool, 3, r, sameEra ? nearYear(ay(a)) : null), { item: w.id, note: cap(`${w.title}${wy(w) != null ? ` (${fmtYear(wy(w))})` : ''}. ${w.why || w.plot}`, 240) });
  };
  push({ id: 'who-wrote', group: 'Writers', name: 'Who wrote it?', icon: '✍️', desc: 'The great books and their writers', music: music.mixed }, famWorks(1).map((w) => whoWrote(w, false)));
  push({ id: 'who-wrote-2', group: 'Writers', name: 'Who wrote it? II', icon: '✍️', desc: 'Books a reader knows; the wrong answers lived at the same time', music: music.mixed, count: 12 }, famWorks([2, 3]).map((w) => whoWrote(w, true)));
  const bornTap = (a) => a.birthAt ? { type: 'tap', q: `Where was ${a.name} born? Tap it on the map.`, at: a.birthAt, km: 350, item: a.id, view: { at: [Math.round(a.birthAt[0] / 40) * 40, 25], zoom: 1.3 },
    note: cap(`${a.name} was born in ${a.birthplace}${a.born ? ` in ${fmtYear(yearOf(a.born))}` : ''}. ${a.text}`, 260) } : null;
  push({ id: 'writers-born', group: 'Writers', name: 'Where were they born?', icon: '📍', desc: 'Tap the birthplace of the great writers', music: music.mixed }, authors.filter((a) => a.level === 1).map(bornTap));
  push({ id: 'writers-born-2', group: 'Writers', name: 'Where were they born? II', icon: '📍', desc: 'Every writer of the pack', music: music.mixed, count: 12 }, authors.filter((a) => a.level >= 2).map(bornTap));
  push({ id: 'writers-country', group: 'Writers', name: 'Writers and their countries', icon: '🌍', desc: 'Which country was each born in (today’s borders)', music: music.mixed,
    generate: [{ ask: 'country', from: { cat: 'author' }, prompt: 'In which of today’s countries was {name} born?' }] });
  push({ id: 'writers-era', group: 'Writers', name: 'Writers in time', icon: '🕰️', desc: 'Which era, who came first', music: music.mixed,
    generate: [{ ask: 'era', from: { cat: 'author' }, count: 6 }, { ask: 'order', from: { cat: 'author', tags: ['level-1'] }, count: 2 }, { ask: 'year', from: { cat: 'author', tags: ['level-1'] }, prompt: 'When was {name} born?', count: 2 }] });
  const died = authors.filter((a) => a.deathAt && a.birthAt && km(a.deathAt, a.birthAt) > 400);
  push({ id: 'writers-died', group: 'Writers', name: 'Exile and travel: where they died', icon: '🕯️', desc: 'Writers who died far from where they were born', music: music.calm },
    died.map((a) => ({ type: 'tap', q: `${a.name} was born in ${a.birthplace}. Where did ${a.gender === 'f' ? 'she' : 'he'} die?`, at: a.deathAt, km: 400, item: a.id, view: { at: [Math.round(a.deathAt[0] / 40) * 40, 25], zoom: 1.3 }, after: { at: a.deathAt, zoom: 5, pins: [{ at: a.deathAt, label: `${a.name} died in ${a.deathplace}${a.died ? `, ${fmtYear(yearOf(a.died))}` : ''}`, icon: '🕯️' }] }, note: `${a.name} died in ${a.deathplace}${a.died ? ` in ${fmtYear(yearOf(a.died))}` : ''}.` })));
  const pens = authors.filter((a) => a.penName && a.aka.length);
  const realName = (a) => a.aka.find((x) => x.split(' ').length >= 2 && fold(x) !== fold(a.name)) ?? null;
  push({ id: 'pen-names', group: 'Writers', name: 'Pen names', icon: '🎭', desc: 'Mark Twain, George Eliot, Stendhal…: who were they really?', music: music.mixed }, [
    ...pens.map((a) => { const rn = realName(a); return rn ? choice(`What was the real name of ${a.name}?`, rn, distractors(rn, pens.filter((x) => x.id !== a.id).map((x) => realName(x)).filter(Boolean), 3, r), { item: a.id, note: cap(a.text, 200) }) : null; }),
    ...pens.map((a) => { const rn = realName(a); return rn ? choice(`Under which name did ${rn} write?`, a.name, distractors(a.name, pens.filter((x) => x.id !== a.id).map((x) => x.name), 3, r), { item: a.id }) : null; }),
  ]);
  const nob = authors.filter((a) => a.nobel);
  push({ id: 'nobel', group: 'Writers', name: 'The Nobel Prize in Literature', icon: '🏅', desc: 'Laureates and their years', music: music.mixed }, [
    ...nob.map((a) => choice(`Who won the Nobel Prize in Literature in ${a.nobel}?`, a.name, distractors(a.name, nob.filter((x) => x.id !== a.id).map((x) => ({ value: x.name, y: x.nobel })), 3, r, nearYear(a.nobel)), { item: a.id, note: cap(a.text, 200) })),
    ...nob.map((a) => ({ type: 'year', q: `When did ${a.name} win the Nobel Prize in Literature?`, year: a.nobel, item: a.id })),
    ...authors.filter((a) => a.level === 1 && !a.nobel && yearOf(a.died) > 1910 && yearOf(a.born) > 1840).map((a) => ({ type: 'truefalse', q: `${a.name} won the Nobel Prize in Literature.`, answer: false, item: a.id, note: `${a.name} never won it.` })),
    ...nob.map((a) => ({ type: 'truefalse', q: `${a.name} won the Nobel Prize in Literature.`, answer: true, item: a.id, note: `In ${a.nobel}.` })),
  ]);
  const langs = uniq(authors.flatMap((a) => a.languages)).filter(Boolean);
  push({ id: 'writers-language', group: 'Writers', name: 'In which language?', icon: '🗣️', desc: 'The languages the writers wrote in', music: music.mixed },
    authors.filter((a) => a.languages.length === 1).map((a) => choice(`In which language did ${a.name} write?`, a.languages[0], distractors(a.languages[0], langs.filter((l) => !a.languages.includes(l)), 3, r), { item: a.id })));
  const women = authors.filter((a) => a.gender === 'f');
  push({ id: 'women-writers', group: 'Writers', name: 'Women writers', icon: '✒️', desc: 'From Enheduanna and Sappho to Toni Morrison', music: music.calm }, [
    ...works.filter((w) => authorById.get(w.author)?.gender === 'f' && w.level <= 2).map((w) => { const a = authorById.get(w.author); return choice(`Who wrote “${w.title}”?`, a.name, distractors(a.name, women.filter((x) => x.id !== a.id).map((x) => ({ value: x.name, y: ay(x) })), 3, r, nearYear(ay(a))), { item: w.id }); }),
    ...women.map(bornTap),
  ]);

  // ======== Books ========
  const dated = works.filter((w) => wy(w) != null && !w.yearApprox && wy(w) >= 1000);
  push({ id: 'books-year', group: 'Books', name: 'When was it published?', icon: '📅', desc: 'Dates of the great books', music: music.mixed },
    dated.filter((w) => w.level <= 2).map((w) => ({ type: 'year', q: `When was “${w.title}” first ${GENRE_FAMILY(w.genre) === 'Play' ? 'performed or published' : 'published'}?`, year: wy(w), item: w.id, note: `${wlabel(w)}, ${wy(w)}.` })));
  const orderQ = (pool, n) => {
    const out = [], seen = new Set();
    for (let i = 0; i < Math.min(n, pool.length * 2); i++) {
      const xs = shuffle(pool, r).filter((w, k, arr) => arr.findIndex((y) => wy(y) === wy(w)) === k).slice(0, 4);
      if (xs.length < 4) break;
      const key = xs.map((w) => w.id).sort().join('|'); if (seen.has(key)) continue; seen.add(key);
      out.push({ type: 'order', q: 'Put them in order of publication, earliest first.', low: 'Earliest', high: 'Latest', things: xs.map((w) => ({ text: wlabel(w), value: wy(w) })), note: xs.slice().sort((a, b) => wy(a) - wy(b)).map((w) => `${w.title} ${fmtYear(wy(w))}`).join(' · ') });
    }
    return out;
  };
  push({ id: 'books-order', group: 'Books', name: 'Which came first?', icon: '⏳', desc: 'Put four books in order', music: music.mixed }, orderQ(works.filter((w) => wy(w) != null && w.level === 1), 120));
  const fam = (w) => GENRE_FAMILY(w.genre);
  const fams = uniq(works.map(fam).filter(Boolean));
  push({ id: 'books-kind', group: 'Books', name: 'Novel, play or poem?', icon: '📚', desc: 'What kind of work is it?', music: music.mixed },
    works.filter((w) => fam(w) && w.level <= 2).map((w) => choice(`What kind of work is “${w.title}” (${w.author ? aname(w.author) : 'anonymous'})?`, fam(w), shuffle(fams.filter((f) => f !== fam(w)), r), { item: w.id, note: `${GENRE_NAMES[w.genre]}. ${cap(w.plot, 160)}` })));
  const wlangs = uniq(works.map((w) => w.language).filter(Boolean));
  push({ id: 'books-language', group: 'Books', name: 'Written in which language?', icon: '🗣️', desc: 'The original language of each book', music: music.mixed },
    works.filter((w) => w.language && w.level <= 2).map((w) => choice(`In which language was “${w.title}” written?`, w.language, distractors(w.language, wlangs.filter((l) => fold(l) !== fold(w.language) && !fold(l).includes(fold(w.language)) && !fold(w.language).includes(fold(l))), 3, r), { item: w.id, ...(w.original && fold(w.original) !== fold(w.title) ? { note: `Original title: ${w.original}` } : {}) })));
  const orig = works.filter((w) => w.original && fold(w.original) !== fold(w.title) && w.original.length < 90 && !fold(w.title).includes(fold(w.original)) && fold(w.original).split(' ').length < 14);
  push({ id: 'books-original', group: 'Books', name: 'Original titles', icon: '🔤', desc: '“Le Rouge et le Noir”, “Cien años de soledad”…: which book is it?', music: music.mixed },
    orig.map((w) => choice(`Which book is “${w.original}” (${w.language ?? 'original title'})?`, wlabel(w), distractors(wlabel(w), sameEraWorks(w, (x) => x.language === w.language || x.era === w.era), 3, r, nearYear(wy(w) ?? 1800)), { item: w.id })));
  push({ id: 'books-era', group: 'Books', name: 'Books in time', icon: '🕰️', desc: 'Which era is each book from?', music: music.mixed,
    generate: [{ ask: 'era', from: { cat: 'work' }, count: 6 }, { ask: 'order', from: { cat: 'work', tags: ['level-1'] }, count: 2 }] });
  const movName = new Map(D.learning.movements.filter((m) => m?.id).map((m) => [m.id, plain(m.name)]));
  const movWorks = works.filter((w) => w.movements.some((m) => movName.has(m)) && w.level <= 2);
  push({ id: 'books-movement', group: 'Books', name: 'Movements', icon: '🌊', desc: 'Romanticism, realism, modernism, magical realism…', music: music.mixed },
    movWorks.map((w) => { const m = w.movements.find((x) => movName.has(x)); const pool = [...movName.entries()].filter(([id]) => !w.movements.includes(id)).map(([, n]) => n); return choice(`Which movement does “${w.title}” (${w.author ? aname(w.author) : 'anonymous'}) belong to?`, movName.get(m), distractors(movName.get(m), pool, 3, r), { item: w.id }); }));

  // ======== The map: settings, places, journeys ========
  const setWords = (w) => [w.setting?.place, K.setWhen(w.setting)].filter(Boolean).join(', ');
  // Only settings in a country: imaginary lands placed at sea (Lilliput) are not asked on the map.
  const setTap = (w) => (w.setting?.at && w.setting.country ? { type: 'tap', q: `Where is “${w.title}” set? Tap the place.`, at: w.setting.at, km: 400, item: w.id, view: { at: [Math.round(w.setting.at[0] / 40) * 40, 25], zoom: 1.3 }, note: cap(`${setWords(w)}. ${w.setting.text}`, 260) } : null);
  push({ id: 'set-where', group: 'The map of books', name: 'Where is it set?', icon: '🗺️', desc: 'Tap the place where each great book happens', music: music.mixed }, works.filter((w) => w.level === 1).map(setTap));
  push({ id: 'set-where-2', group: 'The map of books', name: 'Where is it set? II', icon: '🗺️', desc: 'Less famous books, all over the world', music: music.mixed, count: 12 }, works.filter((w) => w.level >= 2).map(setTap));
  const setW = works.filter((w) => w.setting?.at && w.setting.place);
  push({ id: 'set-which', group: 'The map of books', name: 'Which book is set there?', icon: '📍', desc: 'A place and a time: name the book', music: music.mixed, count: 12 },
    setW.map((w) => choice(`Which book is set in ${setWords(w)}?`, wlabel(w), distractors(wlabel(w), setW.filter((x) => x.id !== w.id && km(x.setting.at, w.setting.at) > 400).map((x) => ({ value: wlabel(x), y: wy(x) ?? 1800 })), 3, r, nearYear(wy(w) ?? 1800)), { item: w.id, view: { at: w.setting.at, zoom: 5, pins: [{ at: w.setting.at, label: w.setting.place, icon: '📖' }] }, note: cap(w.setting.text || w.plot, 240) })));
  const timed = works.filter((w) => w.setting?.from != null && Number.isFinite(w.setting.from));
  const centuryOf = (y) => (y < 0 ? `${Math.ceil(-y / 100)}${ord(Math.ceil(-y / 100))} century BC` : `${Math.floor((y - 1) / 100) + 1}${ord(Math.floor((y - 1) / 100) + 1)} century`);
  push({ id: 'set-when', group: 'The map of books', name: 'When does it happen?', icon: '⌛', desc: 'The time inside the story, not the publication', music: music.mixed }, timed.map((w) => {
    const y = w.setting.from;
    if (!w.setting.approx && y > 1000) return { type: 'year', q: `In which year does “${w.title}” begin (in the story)?`, year: y, item: w.id, note: cap(`${setWords(w)}. ${w.setting.text}`, 240) };
    const c = centuryOf(y);
    const wrong = [-300, -200, -100, 100, 200, 300].map((d) => centuryOf(y + d)).filter((x) => x !== c);
    return choice(`When does “${w.title}” take place (in the story)?`, c, shuffle(uniq(wrong), r), { item: w.id, note: cap(`${setWords(w)}. ${w.setting.text}`, 240) });
  }));
  const gap = timed.filter((w) => wy(w) != null && yearOf(authorById.get(w.author)?.born) != null && wy(w) - w.setting.from >= 25);
  push({ id: 'set-past', group: 'The map of books', name: 'Looking back: books set in the past', icon: '🏺', desc: 'Historical novels and epics: how far back do they look?', music: music.mixed }, [
    ...gap.map((w) => { const b = yearOf(authorById.get(w.author).born); return { type: 'truefalse', q: `“${w.title}” (${fmtYear(wy(w))}) is set before its author was born.`, answer: w.setting.from < b, item: w.id, note: `It is set in ${K.setWhen(w.setting)}; ${aname(w.author)} was born in ${fmtYear(b)}.` }; }),
    ...orderSet(timed, r, wlabel),
  ]);
  const placeQs = works.flatMap((w) => w.places.filter((p) => p.role).map((p) => ({ type: 'tap', q: `In “${w.title}”: ${p.role.replace(/\.$/, '')}. Tap where it is.`, at: p.at, km: 250, item: w.id, view: { at: [Math.round(p.at[0] / 30) * 30, Math.round(p.at[1] / 30) * 30 || 15], zoom: 2 }, after: { at: p.at, zoom: 9, pins: [{ at: p.at, label: p.name, icon: '📖' }] }, note: `${p.name}.` })));
  push({ id: 'places-in-books', group: 'The map of books', name: 'Places in the books', icon: '🧭', desc: 'Inns, castles, islands, cities: find them on the map', music: music.mixed, count: 12 }, placeQs);
  const jw = works.filter((w) => w.journey.length >= 4);
  const journeyQs = [];
  for (const w of jw) {
    for (let i = 0; i < 3; i++) {
      const idx = shuffle(w.journey.map((_, k) => k), r).slice(0, 4).sort((a, b) => a - b);
      if (idx.length < 4) break;
      journeyQs.push({ type: 'order', q: `The journey of “${w.title}”: put these stops in order.`, low: 'First', high: 'Last', things: idx.map((k) => ({ text: w.journey[k].place, value: k + 1 })), item: w.id, note: w.journey.map((p) => p.place).join(' → ') });
    }
    for (let k = 1; k < w.journey.length; k++) journeyQs.push({ type: 'tap', q: `“${w.title}”: after ${w.journey[k - 1].place}, where does the journey go next?`, at: w.journey[k].at, km: 300, item: w.id, view: { at: w.journey[k - 1].at, zoom: 3, pins: [{ at: w.journey[k - 1].at, label: w.journey[k - 1].place, icon: '📍' }] }, after: { at: w.journey[k].at, zoom: 5, pins: [{ at: w.journey[k].at, label: w.journey[k].place, icon: '🧭' }] }, note: cap(`${w.journey[k].place}. ${w.journey[k].text}`, 220) });
  }
  push({ id: 'journeys', group: 'The map of books', name: 'Follow the journey', icon: '🧳', desc: 'Odysseus, Don Quixote, Phileas Fogg, Huck Finn…: where next?', music: music.mixed, count: 12 }, journeyQs);

  // ======== Characters ========
  const charCount = new Map();
  for (const c of characters) charCount.set(fold(c.name), (charCount.get(fold(c.name)) ?? 0) + 1);
  const wOf = (c) => K.workById.get(c.work);
  const uniqueChars = characters.filter((c) => charCount.get(fold(c.name)) === 1 && wOf(c));
  push({ id: 'characters-book', group: 'Characters', name: 'Which book are they from?', icon: '🎭', desc: 'Name the book of each famous character', music: music.mixed },
    uniqueChars.filter((c) => (wOf(c).level ?? 2) <= 2).map((c) => { const w = wOf(c); const taken = new Set(characters.filter((x) => fold(x.name) === fold(c.name)).map((x) => x.work)); return choice(`Which book is ${c.name} from?`, wlabel(w), distractors(wlabel(w), sameEraWorks(w, (x) => !taken.has(x.id)), 3, r, nearYear(wy(w) ?? 1800)), { item: c.id, note: cap(c.text, 220) }); }));
  push({ id: 'characters-author', group: 'Characters', name: 'Who created them?', icon: '🖋️', desc: 'Characters and their writers', music: music.mixed },
    characters.filter((c) => c.author && (wOf(c)?.level ?? 3) <= 2).map((c) => { const a = authorById.get(c.author); const taken = new Set(characters.filter((x) => fold(x.name) === fold(c.name)).map((x) => x.author)); return choice(`Which writer created ${c.name}?`, a.name, distractors(a.name, authors.filter((x) => !taken.has(x.id)).map((x) => ({ value: x.name, y: ay(x) })), 3, r, nearYear(ay(a))), { item: c.id, note: `${c.name}: ${cap(c.text, 180)} (${wOf(c)?.title})` }); }));
  const prot = characters.filter((c) => /protagonist|hero|heroine|narrator|title/i.test(c.role) && wOf(c));
  const protByWork = new Map(); for (const c of prot) if (!protByWork.has(c.work)) protByWork.set(c.work, c);
  push({ id: 'characters-hero', group: 'Characters', name: 'Whose story is it?', icon: '🦸', desc: 'The heroes and heroines of the great books', music: music.mixed },
    [...protByWork.values()].filter((c) => !fold(wOf(c).title).includes(fold(c.name)) && !fold(c.name).split(' ').some((p) => p.length > 3 && fold(wOf(c).title).includes(p))).map((c) => {
      const w = wOf(c); const same = new Set(characters.filter((x) => x.work === w.id).map((x) => fold(x.name)));
      return choice(`Who is the main character of “${w.title}” (${w.author ? aname(w.author) : 'anonymous'})?`, c.name, distractors(c.name, [...protByWork.values()].filter((x) => x.work !== w.id && !same.has(fold(x.name))).map((x) => ({ value: x.name, y: wy(wOf(x)) ?? 1800 })), 3, r, nearYear(wy(w) ?? 1800)), { item: c.id, note: cap(c.text, 200) });
    }));
  const said = characters.filter((c) => c.quote && wOf(c));
  push({ id: 'who-says', group: 'Characters', name: 'Who says it?', icon: '💬', desc: 'Famous lines and the characters who say them', music: music.calm },
    said.map((c) => { const others = characters.filter((x) => x.work === c.work && x.id !== c.id).map((x) => x.name); const pool = others.length >= 3 ? others : [...others, ...characters.filter((x) => x.work !== c.work && wOf(x)?.era === wOf(c).era).map((x) => x.name)]; return choice(`Who says: ${lineText(c.quote)}?`, c.name, distractors(c.name, pool, 3, r), { item: c.id, note: `${c.name}, in “${wOf(c).title}”.` }); }));
  const placed = characters.filter((c) => c.at && wOf(c) && (wOf(c).level ?? 3) <= 2);
  push({ id: 'characters-where', group: 'Characters', name: 'Where do they live?', icon: '🏠', desc: 'Tap the place of each character', music: music.mixed },
    placed.map((c) => ({ type: 'tap', q: `Where is ${c.name} (“${wOf(c).title}”)? Tap the place.`, at: c.at, km: 350, item: c.id, view: { at: [Math.round(c.at[0] / 40) * 40, 25], zoom: 1.3 }, note: cap(c.text, 200) })));

  // ======== Lines ========
  const firstLineQ = (w) => w.firstLine ? choice(`Which book opens with these words? ${lineText(w.firstLine)}`, wlabel(w), distractors(wlabel(w), sameEraWorks(w, (x) => fam(x) === fam(w)), 3, r, nearYear(wy(w) ?? 1800)), { item: w.id, note: cap(`${wlabel(w)}${w.firstLine.translator && w.firstLine.translator !== 'pack' ? ` (translated by ${w.firstLine.translator})` : ''}.`, 200) }) : null;
  push({ id: 'first-lines', group: 'Lines', name: 'First lines', icon: '📜', desc: '“Call me Ishmael.” Which book opens like this?', music: music.calm }, works.filter((w) => w.level === 1).map(firstLineQ));
  push({ id: 'first-lines-2', group: 'Lines', name: 'First lines II', icon: '📜', desc: 'Openings for the well-read', music: music.calm, count: 12 }, works.filter((w) => w.level >= 2).map(firstLineQ));
  const quoted = [...works.filter((w) => w.quote && w.author).map((w) => ({ q: w.quote, a: w.author, w })), ...authors.filter((a) => a.quote).map((a) => ({ q: a.quote, a: a.id, w: null }))];
  push({ id: 'quotes-who', group: 'Lines', name: 'Who wrote these words?', icon: '🖋️', desc: 'Famous lines and their writers', music: music.calm },
    quoted.map(({ q, a, w }) => { const x = authorById.get(a); return choice(`Who wrote: ${lineText(q)}?`, x.name, distractors(x.name, authors.filter((y) => y.id !== a).map((y) => ({ value: y.name, y: ay(y) })), 3, r, nearYear(ay(x))), { item: w?.id ?? a, ...(w ? { note: `From “${w.title}”.` } : {}) }); }));
  push({ id: 'quotes-book', group: 'Lines', name: 'Which book says it?', icon: '📖', desc: 'Famous lines and their books', music: music.calm },
    works.filter((w) => w.quote).map((w) => choice(`Which book is this line from? ${lineText(w.quote)}`, wlabel(w), distractors(wlabel(w), sameEraWorks(w), 3, r, nearYear(wy(w) ?? 1800)), { item: w.id })));

  // ======== Books in music ========
  const inspired = works.filter((w) => w.music?.length);
  const musicQs = inspired.flatMap((w) => w.music.map((m) => choice('Which book inspired the music you are hearing?', wlabel(w), distractors(wlabel(w), sameEraWorks(w, (x) => x.music?.length || x.level === 1), 3, r, nearYear(wy(w) ?? 1800)), { audio: m.clip, item: w.id, note: `${m.composer}: ${m.title}${m.year ? ` (${m.year})` : ''}, after ${wlabel(w)}.` })));
  push({ id: 'music-books', group: 'Books in music', name: 'Which book is this music?', icon: '🎼', desc: 'Operas, symphonic poems and songs made from books: listen and name the book', count: 10 }, musicQs);
  const listenQs = [];
  for (const w of inspired) {
    const m = w.music[0];
    const others = shuffle(inspired.filter((x) => x.id !== w.id && x.music[0] && x.music[0].clip.src !== m.clip.src), r).slice(0, 3);
    if (others.length < 2) continue;
    listenQs.push({ type: 'listen', q: `Which of these is music made from “${w.title}”?`, answer: { text: `${m.composer}: ${m.title}`, audio: m.clip }, wrong: others.map((x) => ({ text: `${x.music[0].composer}: ${x.music[0].title} (after ${x.title})`, audio: x.music[0].clip })), item: w.id });
  }
  push({ id: 'music-compare', group: 'Books in music', name: 'Hear the book', icon: '⚖️', desc: 'Two to four pieces side by side: which one tells this story?', count: 8 }, listenQs);

  // ======== Around the world ========
  for (const [rid, [rname, icon]] of Object.entries(REGIONS)) {
    const ws = works.filter((w) => regionOf(w.author ? authorById.get(w.author)?.country : w.setting?.country) === rid);
    if (ws.length < 8) continue;
    const as = authors.filter((a) => regionOf(a.country) === rid);
    push({ id: `world-${rid}`, group: 'Literatures of the world', name: rname, icon, desc: `${ws.length} works and ${as.length} writers: who, where, when`, music: music.region[rid]?.length ? music.region[rid] : music.mixed, count: 12, max: 300 },
      [...ws.filter((w) => w.author).map((w) => whoWrote(w, 'region')), ...ws.map(setTap), ...as.map(bornTap), ...ws.map(firstLineQ)]);
  }

  // ======== Eras ========
  for (const e of ERAS) {
    const ws = works.filter((w) => w.era === e.id), as = authors.filter((a) => a.era === e.id);
    if (ws.length < 8) continue;
    push({ id: `era-${e.id}`, group: 'Eras', name: eraName(e.id), icon: e.icon, desc: `${as.length} writers, ${ws.length} works`, music: eraMusic(e.id), count: 12, max: 300 },
      [...ws.filter((w) => w.author).map((w) => whoWrote(w, true)), ...ws.map(setTap), ...ws.map(firstLineQ), ...uniqueChars.filter((c) => wOf(c).era === e.id).map((c) => { const w = wOf(c); return choice(`Which book is ${c.name} from?`, wlabel(w), distractors(wlabel(w), sameEraWorks(w), 3, r, nearYear(wy(w) ?? 1800)), { item: c.id }); })]);
  }

  // ======== Terms, craft, history: from the learning files ========
  const terms = D.learning.terms.filter((t) => t?.term && t.short);
  for (const lv of [1, 2, 3]) {
    const ts = terms.filter((t) => (t.level ?? 1) === lv);
    if (ts.length < 6) continue;
    const def = (t) => choice(`What does “${plain(t.term)}” mean?`, cap(t.short, 120), distractors(cap(t.short, 120), terms.filter((x) => x.id !== t.id && (x.kind === t.kind || lv === 1)).map((x) => cap(x.short, 120)), 3, r), { item: `term-${slug(t.id)}`, note: cap(t.text, 220) });
    const name = (t) => choice(`Which term means: ${cap(t.short, 140)}?`, plain(t.term), distractors(plain(t.term), terms.filter((x) => x.id !== t.id && x.kind === t.kind).map((x) => plain(x.term)), 3, r), { item: `term-${slug(t.id)}` });
    push({ id: `terms-${lv}`, group: 'Craft', name: ['Literary terms I', 'Literary terms II', 'Literary terms III (master)'][lv - 1], icon: '📖', desc: `${ts.length} terms: what do they mean?`, music: music.calm }, [...ts.map(def), ...ts.map(name)]);
  }
  const GROUP_OF = { devices: 'Craft', meter: 'Craft', forms: 'Craft', narration: 'Craft', drama: 'Craft', genres: 'Craft', 'which-device': 'Craft', 'poetics-of-the-world': 'Craft',
    eras: 'History', movements: 'History', 'history-of-forms': 'History', traditions: 'History', 'firsts-and-records': 'History', 'women-writers': 'History', nobel: 'History', 'pen-names': 'History' };
  const NAMES = { 'devices-1': 'Figures and sounds', 'devices-2': 'Devices II', 'devices-3': 'Devices III (master)', meter: 'Meter and scansion (master)', forms: 'Verse forms', narration: 'How stories are told', drama: 'The theatre', genres: 'Genres', 'which-device': 'Which device is this?',
    'poetics-of-the-world': 'Poetics of the world (master)', 'eras-1': 'The eras I', 'eras-2': 'The eras II', 'eras-3': 'Movements and periods (master)', movements: 'Movements', 'history-of-forms': 'How forms were born', traditions: 'Traditions of the world', 'firsts-and-records': 'Firsts and records', 'women-writers': 'Women in literature', nobel: 'Nobel facts', 'pen-names': 'Real names' };
  const byQuiz = new Map();
  for (const x of D.learning.questions) { if (!x?.quiz) continue; if (!byQuiz.has(x.quiz)) byQuiz.set(x.quiz, []); byQuiz.get(x.quiz).push(x); }
  for (const [qid, xs] of byQuiz) {
    const base = qid.replace(/-\d$/, '');
    const qs = xs.map((x) => handQ(x, D, K)).filter(Boolean);
    const id = `q-${slug(qid)}`;
    const grp = GROUP_OF[qid] ?? GROUP_OF[base] ?? 'History';
    push({ id, group: grp, name: NAMES[qid] ?? cap(qid.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()), 50), icon: grp === 'Craft' ? '🪶' : '🏛️', desc: `${qs.length} questions`, music: music.calm }, qs);
  }

  // ======== Lesson quizzes ========
  for (const l of lessons) {
    const qs = (l.quiz ?? []).map((x) => handQ(x, D, K)).filter(Boolean);
    if (qs.length < 5) continue;
    push({ id: `lq-${l.id}`, group: `Lesson quizzes: ${l.groupName}`, name: l.name, icon: l.icon, desc: 'Test yourself after the lesson', count: Math.min(10, qs.length), music: l.musicList }, qs);
  }

  // ======== Exams ========
  const all = quizzes.flatMap((z) => (z.questions ?? []).map((x) => ({ x, z })));
  const lvlOf = ({ z }) => (/-2$|II\b|expert|same era/i.test(z.id + z.name) ? 2 : /master|III/i.test(z.name) || z.id.startsWith('q-meter') ? 3 : 1);
  for (const [id, name, icon, lv, n] of [['exam-reader', 'Exam: reader', '🥉', [1], 20], ['exam-scholar', 'Exam: scholar', '🥈', [1, 2], 25], ['exam-master', 'Exam: master of world literature', '🥇', [2, 3], 30]]) {
    const pool = shuffle(all.filter((y) => lv.includes(lvlOf(y)) && y.x.type !== 'listen'), r);
    const perQuiz = new Map(), picked = [];
    for (const y of pool) { const k = perQuiz.get(y.z.id) ?? 0; if (k >= 12) continue; perQuiz.set(y.z.id, k + 1); picked.push(y.x); if (picked.length >= 600) break; }
    push({ id, group: 'Exams', name, icon, desc: `${n} questions from the whole pack`, count: n, music: music.mixed }, picked);
  }

  // ======== After the answer: the map ========
  const placeAfter = (id) => {
    const w = K.workById.get(id);
    if (w) {
      if (w.setting?.at) return { at: w.setting.at, label: `${w.title}: ${setWords(w) || 'set here'}`, icon: '📖' };
      if (w.published?.at) return { at: w.published.at, label: `${w.title}: written in ${w.published.place}`, icon: '🖋️' };
      const a = authorById.get(w.author);
      return a?.birthAt ? { at: a.birthAt, label: `${a.name} was born in ${a.birthplace}`, icon: '✍️' } : null;
    }
    const c = characters.find((x) => x.id === id);
    if (c) { const cw = wOf(c); const at = c.at ?? cw?.setting?.at; return at ? { at, label: `${c.name}: ${cw?.title}${cw?.setting?.place ? `, ${cw.setting.place}` : ''}`, icon: '🎭' } : null; }
    const a = authorById.get(id);
    return a?.birthAt ? { at: a.birthAt, label: `${a.name} was born in ${a.birthplace}${a.born ? `, ${fmtYear(yearOf(a.born))}` : ''}`, icon: '✍️' } : null;
  };
  for (const z of quizzes) for (const x of z.questions ?? []) {
    if (x.after || !x.item) continue;
    const p = placeAfter(x.item);
    if (p) x.after = { at: p.at, zoom: x.type === 'tap' ? 6 : 5, pins: [{ at: p.at, label: cap(p.label, 90), icon: p.icon }] };
  }

  // ======== Dailies ========
  const ids = new Set(quizzes.map((z) => z.id));
  const has = (xs) => xs.filter((x) => ids.has(x));
  const dailies = [
    { id: 'daily', name: 'Literature daily', icon: '🗓️', desc: 'Five questions a day from the whole pack', count: 5, music: music.mixed,
      quizzes: has(['who-wrote', 'set-where', 'first-lines', 'characters-book', 'books-order', 'quotes-who', 'terms-1', 'writers-born', 'music-books', 'journeys']) },
    { id: 'daily-map', name: 'Books on the map', icon: '🗺️', desc: 'Five places a day: settings, journeys, birthplaces', count: 5, music: music.mixed,
      quizzes: has(['set-where', 'set-where-2', 'places-in-books', 'journeys', 'writers-born', 'writers-born-2', 'characters-where', 'set-which']) },
    { id: 'daily-master', name: 'Master’s daily', icon: '👑', desc: 'The hard side: meter, devices, original titles, first lines', count: 5, music: music.calm,
      quizzes: has(['q-meter', 'q-devices-3', 'q-poetics-of-the-world', 'terms-3', 'books-original', 'first-lines-2', 'who-wrote-2', 'q-eras-3', 'who-says']) },
  ].filter((d) => d.quizzes.length);
  log.push(`quizzes: ${quizzes.length}, questions: ${quizzes.reduce((n, z) => n + (z.questions?.length ?? 0), 0)}`);
  return { quizzes, dailies };
}

function ord(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return s[(v - 20) % 10] || s[v] || s[0]; }
function orderSet(timed, r, wlabel) {
  const pool = timed.filter((w) => Number.isFinite(w.setting.from));
  const out = [], seen = new Set();
  for (let i = 0; i < Math.min(60, pool.length * 2); i++) {
    const xs = shuffle(pool, r).filter((w, k, arr) => arr.findIndex((y) => Math.abs(y.setting.from - w.setting.from) < 15) === k).slice(0, 4);
    if (xs.length < 4) break;
    const key = xs.map((w) => w.id).sort().join('|'); if (seen.has(key)) continue; seen.add(key);
    out.push({ type: 'order', q: 'Put them in order of the time they are SET in (the story’s time), earliest first.', low: 'Earliest', high: 'Latest', things: xs.map((w) => ({ text: wlabel(w), value: w.setting.from })), note: xs.slice().sort((a, b) => a.setting.from - b.setting.from).map((w) => `${w.title}: ${fmtYear(w.setting.from)}`).join(' · ') });
  }
  return out;
}

/** A hand-written question from the learning files, in the format's shape. */
export function handQ(x, D, K) {
  if (!x?.q) return null;
  const base = { q: cap(x.q, 400), ...(x.note ? { note: cap(x.note, 300) } : {}), ...(x.term && K.itemIds.has(`term-${slug(x.term)}`) ? { item: `term-${slug(x.term)}` } : {}) };
  if (x.type === 'truefalse') return typeof x.answer === 'boolean' ? { type: 'truefalse', ...base, answer: x.answer } : null;
  if (x.type === 'order') {
    const things = (x.things ?? []).filter((t) => t?.text && Number.isFinite(t.value));
    if (things.length < 3 || new Set(things.map((t) => t.value)).size !== things.length) return null;
    return { type: 'order', ...base, things: things.slice(0, 6).map((t) => ({ text: cap(t.text, 80), value: t.value })) };
  }
  if (x.type === 'year') return Number.isInteger(x.year) ? { type: 'year', ...base, year: x.year } : null;
  if (x.answer == null || !Array.isArray(x.wrong)) return null;
  const answer = cap(String(x.answer), 140);
  const wrong = uniq(x.wrong.map((y) => cap(String(y), 140))).filter((y) => y && fold(y) !== fold(answer)).slice(0, 5);
  return wrong.length ? { ...base, answer, wrong } : null;
}
