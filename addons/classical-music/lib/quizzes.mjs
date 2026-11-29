// The pack's quizzes and daily challenges: listening (guess the piece, the composer, the era, the genre, major or
// minor, side-by-side comparisons), composers, works, eras, forms, keys and modes, theory and history, each lesson's
// quiz, and the master exams. Hand-made questions come from the data (with plausible wrong answers: the same era, the
// same kind), from the learning files, and from generators the app runs anew each round.
import { GENRE_NAMES, GENRE_FAMILY, FORM_NAMES, ERAS, eraName, eraShort, STYLE_NAMES } from './data.mjs';
import { rng, shuffle, sample, distractors, yearOf, plain, cap, fold, uniq, slug } from './util.mjs';
import { fits } from './core.mjs';

const MAX_Q = 2900;
/** A key in a title ("in B-flat major", "E minor"): removed when the key is what is asked. */
export const KEY_IN = /\b[A-G](-flat|-sharp|♭|♯)? (major|minor)\b/i;
export const keyless = (s) => s.replace(/,? (in|en) [A-G](-flat|-sharp|♭|♯)? (major|minor)\b/gi, '').replace(/\s{2,}/g, ' ').trim();

export function buildQuizzes(D, K, lessons, log) {
  const r = rng(1756);
  const { composers, composerById, works } = D;
  const { clipOf, cname, exampleSound, resolveWork } = K;
  const wy = (w) => yearOf(w.year);
  const cy = (c) => yearOf(c.born);
  const wlabel = (w) => `${K.surname(w.composer)}: ${w.name}`;
  const named = (w) => `${w.name}${w.nickname && !w.name.includes(w.nickname) ? ` (“${w.nickname}”)` : ''}`;
  const audioWorks = K.worksWithSound;
  const whole = (w) => !w.parent;
  const quizzes = [];
  const music = playlists(D, K);

  const q = (o) => o;   // a question object as the format has it
  const choice = (text, answer, wrong, extra = {}) => {
    const ws = uniq(wrong.map(String)).filter((x) => fold(x) !== fold(answer)).slice(0, 3);
    return ws.length ? q({ q: text, answer, wrong: ws, ...extra }) : null;
  };
  const need = { where: 1, year: 2, order: 4 };
  const push = (quiz, list = []) => {
    const qs = list.filter(Boolean);
    if (quiz.generate) { quiz.generate = quiz.generate.filter((g) => fits(K.items, ERAS, g.from, g.ask, need[g.ask] ?? 4)); if (!quiz.generate.length) delete quiz.generate; }
    if (!qs.length && !quiz.generate?.length) { log.push(`quiz ${quiz.id}: no questions`); return; }
    quizzes.push({ ...quiz, ...(qs.length ? { questions: shuffle(qs, r).slice(0, MAX_Q) } : {}) });
  };
  const nearYear = (y) => (x) => Math.abs((x.y ?? 0) - y);

  // ---------------- Listening ----------------
  const pieceQ = (w) => {
    const pool = audioWorks.filter((x) => x.id !== w.id && x.composer !== w.composer && Math.abs(x.level - w.level) <= 1).map((x) => ({ value: wlabel(x), y: wy(x) ?? 1800 }));
    return choice('What are you hearing?', wlabel(w), distractors(wlabel(w), pool, 3, r, nearYear(wy(w) ?? 1800)),
      { audio: clipOf(w), item: w.id, note: cap(w.listen || w.text, 220) });
  };
  push({ id: 'listen-piece', group: 'Listening', name: 'Guess the piece', icon: '🎧', desc: 'Famous openings: name what you hear', count: 10, music: music.calm, volume: 0.2 },
    audioWorks.filter((w) => w.level === 1).map(pieceQ));
  push({ id: 'listen-piece-expert', group: 'Listening', name: 'Guess the piece: expert', icon: '🎧', desc: 'Less famous works, wrong answers from the same years', count: 12, music: music.calm, volume: 0.2 },
    audioWorks.filter((w) => w.level >= 2).map(pieceQ));
  const composerQ = (w, sameEra) => {
    const c = composerById.get(w.composer);
    const pool = composers.filter((x) => x.id !== c.id && (sameEra ? x.era === c.era : true) && K.best.has(x.id)).map((x) => ({ value: x.name, y: cy(x) ?? 1700 }));
    return choice('Who composed what you are hearing?', c.name, distractors(c.name, pool, 3, r, sameEra ? nearYear(cy(c) ?? 1700) : null),
      { audio: clipOf(w), item: w.id, note: `${named(w)}${w.year ? ` (${yearOf(w.year)})` : ''}. ${cap(w.text, 160)}` });
  };
  push({ id: 'listen-composer', group: 'Listening', name: 'Who composed it?', icon: '🎼', desc: 'Listen and name the composer', count: 10, music: music.calm, volume: 0.2 },
    audioWorks.filter((w) => w.level <= 2).map((w) => composerQ(w, false)));
  push({ id: 'listen-composer-expert', group: 'Listening', name: 'Who composed it? (same era)', icon: '🎼', desc: 'The wrong answers lived at the same time', count: 12, music: music.calm, volume: 0.2 },
    audioWorks.map((w) => composerQ(w, true)));
  const eraIdx = (id) => ERAS.findIndex((e) => e.id === id);
  push({ id: 'listen-era', group: 'Listening', name: 'Which era is this music from?', icon: '🕰️', desc: 'Medieval, Renaissance, Baroque, Classical, Romantic or later?', count: 10, music: music.calm, volume: 0.2 },
    audioWorks.map((w) => {
      const i = eraIdx(w.era);
      const near = ERAS.filter((e, k) => k !== i).sort((a, b) => Math.abs(eraIdx(a.id) - i) - Math.abs(eraIdx(b.id) - i)).slice(0, 4).map((e) => eraShort(e.id));
      return choice('Which era is the music you hear from?', eraShort(w.era), shuffle(near, r).slice(0, 3), { audio: clipOf(w), item: w.id, note: `${wlabel(w)}${w.year ? `, ${yearOf(w.year)}` : ''}.` });
    }));
  const fam = (w) => GENRE_FAMILY[w.genre] ?? null;
  const fams = uniq(audioWorks.map(fam).filter(Boolean));
  push({ id: 'listen-genre', group: 'Listening', name: 'Which genre is it?', icon: '🎭', desc: 'Symphony, concerto, opera, quartet, mass… by ear', count: 10, music: music.calm, volume: 0.2 },
    audioWorks.filter((w) => fam(w)).map((w) => choice('What kind of piece are you hearing?', fam(w), shuffle(fams.filter((f) => f !== fam(w)), r).slice(0, 3),
      { audio: clipOf(w), item: w.id, note: `${wlabel(w)}: ${GENRE_NAMES[w.genre]}.` })));
  const modeOf = (w) => (/\bminor\b/i.test(w.key ?? '') ? 'Minor' : /\bmajor\b/i.test(w.key ?? '') ? 'Major' : null);
  push({ id: 'listen-major-minor', group: 'Listening', name: 'Major or minor?', icon: '☯️', desc: 'Train your ear on real recordings', count: 10, music: music.calm, volume: 0.2 },
    audioWorks.filter((w) => modeOf(w) && w.recs[0] && (w.recs[0].movement ?? 1) === 1).map((w) => q({ q: 'Is the music you hear in a major or a minor key?', answer: modeOf(w), wrong: [modeOf(w) === 'Major' ? 'Minor' : 'Major'],
      audio: clipOf(w), item: w.id, note: `${wlabel(w)} is in ${w.key}.` })));

  // Side-by-side comparisons (listen questions)
  const sound = (w) => ({ text: `${wlabel(w)}${w.year ? ` (${yearOf(w.year)})` : ''}`, audio: clipOf(w) });
  const cmpEra = [], cmpComposer = [], cmpOld = [], cmpMinor = [], cmpGenre = [];
  // Only dated works: the answer is the era of its date.
  const byEra = new Map(ERAS.map((e) => [e.id, audioWorks.filter((w) => w.era === e.id && wy(w) != null)]));
  for (const e of ERAS) {
    const mine = byEra.get(e.id);
    for (const w of shuffle(mine, r).slice(0, 60)) {
      const others = shuffle(audioWorks.filter((x) => x.era !== e.id && wy(x) != null && Math.abs(eraIdx(x.era) - eraIdx(e.id)) <= 2), r);
      const wrong = []; const eras = new Set();
      for (const x of others) { if (eras.has(x.era)) continue; eras.add(x.era); wrong.push(x); if (wrong.length === 2) break; }
      if (wrong.length === 2) cmpEra.push(q({ type: 'listen', q: `Which of these was written in the ${eraShort(e.id)} era?`, answer: sound(w), wrong: wrong.map(sound), note: cap(w.text, 160), item: w.id }));
    }
  }
  for (const c of composers) {
    const mine = audioWorks.filter((w) => w.composer === c.id);
    for (const w of mine.slice(0, 6)) {
      const others = shuffle(audioWorks.filter((x) => x.composer !== c.id && composerById.get(x.composer)?.era === c.era), r).slice(0, 2);
      if (others.length === 2) cmpComposer.push(q({ type: 'listen', q: `Which one is by ${c.name}?`, answer: sound(w), wrong: others.map(sound), item: w.id }));
    }
  }
  for (let k = 0; k < 400; k++) {
    const three = sample(audioWorks.filter((w) => wy(w) != null), 3, r);
    const ys = three.map(wy);
    if (new Set(ys.map((y) => Math.floor(y / 40))).size < 3) continue;
    const oldest = three.slice().sort((a, b) => wy(a) - wy(b))[0];
    cmpOld.push(q({ type: 'listen', q: 'Which of these is the oldest?', answer: sound(oldest), wrong: three.filter((x) => x !== oldest).map(sound), item: oldest.id }));
  }
  const minorW = audioWorks.filter((w) => modeOf(w) === 'Minor'), majorW = audioWorks.filter((w) => modeOf(w) === 'Major');
  for (const w of shuffle(minorW, r).slice(0, 200)) {
    const two = sample(majorW, 2, r);
    if (two.length === 2) cmpMinor.push(q({ type: 'listen', q: 'Which of these is in a minor key?', answer: sound(w), wrong: two.map(sound), note: `${wlabel(w)}: ${w.key}.`, item: w.id }));
  }
  for (const f of fams) {
    const mine = audioWorks.filter((w) => fam(w) === f);
    for (const w of shuffle(mine, r).slice(0, 25)) {
      const others = []; const seenF = new Set([f]);
      for (const x of shuffle(audioWorks, r)) { const fx = fam(x); if (!fx || seenF.has(fx)) continue; seenF.add(fx); others.push(x); if (others.length === 2) break; }
      if (others.length === 2) cmpGenre.push(q({ type: 'listen', q: `Which of these is a ${f.toLowerCase()}?`, answer: sound(w), wrong: others.map(sound), item: w.id }));
    }
  }
  push({ id: 'compare-era', group: 'Compare by ear', name: 'Compare: which era?', icon: '⚖️', desc: 'Three recordings side by side: find the one from the era asked', count: 8, music: music.calm, volume: 0.25 }, cmpEra);
  push({ id: 'compare-composer', group: 'Compare by ear', name: 'Compare: which composer?', icon: '⚖️', desc: 'Three pieces from the same era: which one is by the composer asked?', count: 8, music: music.calm, volume: 0.25 }, cmpComposer);
  push({ id: 'compare-oldest', group: 'Compare by ear', name: 'Compare: which is oldest?', icon: '⚖️', desc: 'Three pieces from different centuries', count: 8, music: music.calm, volume: 0.25 }, cmpOld);
  push({ id: 'compare-minor', group: 'Compare by ear', name: 'Compare: which is minor?', icon: '⚖️', desc: 'One of three is in a minor key', count: 8, music: music.calm, volume: 0.25 }, cmpMinor);
  push({ id: 'compare-genre', group: 'Compare by ear', name: 'Compare: which genre?', icon: '⚖️', desc: 'Find the symphony, the opera, the mass…', count: 8, music: music.calm, volume: 0.25 }, cmpGenre);

  // Instruments by ear (synth instruments)
  const instQs = [];
  const inst = D.places.instruments.filter((i) => i.synth && K.synth(i.synth));
  for (const i of inst) {
    const fam2 = D.places.instruments.filter((x) => x.id !== i.id && x.synth && K.synth(x.synth));
    const wrong = shuffle(fam2.filter((x) => x.family === i.family), r).concat(shuffle(fam2, r)).map((x) => plain(x.name));
    instQs.push(choice('Which instrument plays this tune?', plain(i.name), uniq(wrong).slice(0, 3), { audio: `@s-${i.synth}`, item: `instrument-${slug(i.id)}`, note: cap(i.text, 180) }));
  }
  push({ id: 'listen-instruments', group: 'Listening', name: 'Name the instrument', icon: '🎺', desc: 'The same tune on the instruments of the orchestra', count: 10, music: music.calm, volume: 0.2 }, instQs);

  // ---------------- Composers ----------------
  const wroteQ = (w) => {
    const c = composerById.get(w.composer);
    const pool = composers.filter((x) => x.id !== c.id && Math.abs(x.level - c.level) <= 1).map((x) => ({ value: x.name, y: cy(x) ?? 1700 }));
    return choice(`Who composed ${named(w)}?`, c.name, distractors(c.name, pool, 3, r, nearYear(cy(c) ?? 1700)), { item: w.id, note: cap(w.text, 200) });
  };
  push({ id: 'composers-who', group: 'Composers', name: 'Who wrote it?', icon: '✍️', desc: 'Masterpieces and their composers', count: 10, music: music.mixed },
    works.filter((w) => w.level === 1).map(wroteQ));
  push({ id: 'composers-who-expert', group: 'Composers', name: 'Who wrote it? (expert)', icon: '✍️', desc: 'Lesser-known works, wrong answers from the same years', count: 12, music: music.mixed },
    works.filter((w) => w.level >= 2).map(wroteQ));
  const whichByQ = (c) => {
    const mine = works.filter((w) => w.composer === c.id && whole(w));
    if (!mine.length) return null;
    const w = mine[Math.floor(r() * Math.min(mine.length, 6))];
    const pool = works.filter((x) => x.composer !== c.id && whole(x) && composerById.get(x.composer)?.era === c.era).map((x) => ({ value: `${x.name} (${K.surname(x.composer)})`.replace(/ \(.*\)$/, ''), y: wy(x) ?? 1700 }));
    return choice(`Which of these did ${c.name} compose?`, w.name, distractors(w.name, pool, 3, r, nearYear(wy(w) ?? 1700)), { item: w.id, note: cap(w.text, 180) });
  };
  push({ id: 'composers-what', group: 'Composers', name: 'What did they compose?', icon: '📜', desc: 'Pick the work by the composer named', count: 10, music: music.mixed },
    composers.flatMap((c) => [whichByQ(c), c.level === 1 ? whichByQ(c) : null]));
  const bornQ = (c) => {
    if (!c.birthplace) return null;
    // Wrong towns from the same country first, then from neighbours in time.
    const pool = composers.filter((x) => x.id !== c.id && x.birthplace).map((x) => ({ value: x.birthplace, y: cy(x) ?? 1700, same: x.country === c.country }));
    return choice(`Where was ${c.name} born?`, c.birthplace, distractors(c.birthplace, pool, 3, r, (x) => (x.same ? 0 : 3) + Math.abs((x.y ?? 0) - (cy(c) ?? 0)) / 100), { item: c.id, note: cap(c.text, 180),
      ...(c.birthAt ? { after: { at: c.birthAt, zoom: 6, pins: [{ at: c.birthAt, label: c.birthplace, icon: '🎼' }] } } : {}) });
  };
  push({ id: 'composers-born', group: 'Composers', name: 'Where were they born?', icon: '🏠', desc: 'Birthplaces: pick the town, then tap it on the map', count: 10, music: music.mixed,
    generate: [{ ask: 'where', from: { cat: 'composer', tags: ['level-1'] }, km: 350, count: 3, prompt: 'Where was {name} born? Tap the place on the map.' },
      { ask: 'country', from: { cat: 'composer' }, count: 2, prompt: 'In which country (today) was {name} born?' }] },
    composers.filter((c) => c.level <= 2).map(bornQ));
  push({ id: 'composers-born-expert', group: 'Composers', name: 'Birthplaces of the specialists', icon: '🏠', desc: 'Lesser-known composers and where they came from', count: 10, music: music.mixed,
    generate: [{ ask: 'where', from: { cat: 'composer', tags: ['level-3'] }, km: 400, count: 3, prompt: 'Where was {name} born? Tap the place on the map.' }] },
    composers.filter((c) => c.level === 3).map(bornQ));
  push({ id: 'composers-died', group: 'Composers', name: 'Where did they die?', icon: '🕯️', desc: 'Exile, travel and the cities where composers ended their lives', count: 10, music: music.mixed },
    composers.filter((c) => c.deathplace && c.died).map((c) => {
      const pool = composers.filter((x) => x.id !== c.id && x.deathplace).map((x) => ({ value: x.deathplace, y: yearOf(x.died) ?? 1800 }));
      return choice(`Where did ${c.name} die?`, c.deathplace, distractors(c.deathplace, pool, 3, r, nearYear(yearOf(c.died) ?? 1800)), { item: c.id, note: `${c.name} died in ${c.deathplace} in ${yearOf(c.died)}.` });
    }));
  push({ id: 'composers-when', group: 'Composers', name: 'When did they live?', icon: '📅', desc: 'Birth years, and who came first', count: 10, music: music.mixed,
    generate: [{ ask: 'year', from: { cat: 'composer', tags: ['level-1'], has: ['date'] }, count: 4, prompt: 'When was {name} born?' },
      { ask: 'year', from: { cat: 'composer', tags: ['level-2'], has: ['date'] }, count: 3, prompt: 'When was {name} born?' },
      { ask: 'order', from: { cat: 'composer', tags: ['level-1'] }, count: 3 }] });
  // Teachers and pupils
  const tq = [];
  for (const c of composers) for (const t of c.teachers) {
    const tc = composerById.get(t) ?? composers.find((x) => fold(x.name) === fold(t));
    if (!tc) continue;
    const pool = composers.filter((x) => x.id !== tc.id && x.id !== c.id && Math.abs((cy(x) ?? 0) - (cy(tc) ?? 0)) < 60).map((x) => ({ value: x.name, y: cy(x) }));
    tq.push(choice(`Who was one of ${c.name}'s teachers?`, tc.name, distractors(tc.name, pool, 3, r, nearYear(cy(tc) ?? 1700)), { item: c.id, note: `${tc.name} taught ${c.name}.` }));
  }
  push({ id: 'composers-teachers', group: 'Composers', name: 'Teachers and pupils', icon: '🧑‍🏫', desc: 'Who taught whom: the chains that pass music on', count: 10, music: music.mixed }, tq);
  // Women composers
  const women = composers.filter((c) => c.gender === 'f');
  push({ id: 'composers-women', group: 'Composers', name: 'Women composers', icon: '👩‍🎤', desc: 'From Hildegard to Saariaho', count: 10, music: music.mixed },
    [...women.map(bornQ), ...women.map(whichByQ), ...works.filter((w) => composerById.get(w.composer)?.gender === 'f').map(wroteQ),
      ...women.filter((c) => c.born).map((c) => q({ type: 'year', q: `When was ${c.name} born?`, year: yearOf(c.born), item: c.id, note: cap(c.text, 180) }))]);
  // Nationalities
  const nats = uniq(composers.map((c) => c.nationality).filter(Boolean));
  push({ id: 'composers-nationality', group: 'Composers', name: 'Nationalities', icon: '🌍', desc: 'Where composers came from', count: 10, music: music.mixed },
    composers.filter((c) => c.nationality && c.level <= 2).map((c) => choice(`What was ${c.name}'s nationality?`, c.nationality, shuffle(nats.filter((n) => n !== c.nationality), r).slice(0, 3), { item: c.id })));

  // ---------------- Works ----------------
  const fams2 = uniq(works.map((w) => GENRE_NAMES[w.genre]));
  push({ id: 'works-genre', group: 'Works', name: 'What kind of work is it?', icon: '🏷️', desc: 'Symphony, opera, song cycle, mass, étude…', count: 10, music: music.mixed },
    works.filter((w) => w.genre !== 'other' && w.level <= 2).map((w) => {
      const near = fams2.filter((g) => g !== GENRE_NAMES[w.genre] && !/^Other$/.test(g));
      return choice(`What kind of work is ${named(w)} by ${cname(w.composer)}?`, GENRE_NAMES[w.genre], shuffle(near, r).slice(0, 3), { item: w.id });
    }));
  push({ id: 'works-nicknames', group: 'Works', name: 'Nicknames', icon: '💬', desc: '“Eroica”, “Moonlight”, “Surprise”…', count: 10, music: music.mixed },
    works.filter((w) => w.nickname).map((w) => {
      const pool = works.filter((x) => x.id !== w.id && (x.genre === w.genre || x.composer === w.composer)).map((x) => ({ value: wlabel(x), y: wy(x) }));
      return choice(`Which work is nicknamed “${w.nickname}”?`, wlabel(w), distractors(wlabel(w), pool, 3, r, nearYear(wy(w) ?? 1800)), { item: w.id, note: cap(w.text, 180) });
    }));
  push({ id: 'works-when', group: 'Works', name: 'When was it written?', icon: '📅', desc: 'Dates of masterpieces, and their order', count: 10, music: music.mixed,
    generate: [{ ask: 'year', from: { cat: 'work', tags: ['level-1', 'whole'], has: ['date'] }, count: 5, prompt: 'When was {name} by {by} written?' },
      { ask: 'order', from: { cat: 'work', tags: ['level-1', 'whole'] }, count: 3 }, { ask: 'era', from: { cat: 'work', tags: ['level-1'] }, count: 2 }] });
  push({ id: 'works-premieres', group: 'Works', name: 'Where did it premiere?', icon: '🎟️', desc: 'Tap the city where it was first heard', count: 8, music: music.mixed,
    generate: [{ ask: 'where', from: { cat: 'work', has: ['at'] }, km: 300, prompt: 'Where was {name} by {by} first performed? Tap it on the map.' }] });
  // Catalogue numbers
  const catPrefix = (s) => (/^(BWV|K|KV|Hob|D|RV|HWV|TWV|Wq|H|S|L|Kk|WAB|SWV|BuxWV|Op|WoO|ZWV|Sz|BB|TrV|FP|M|Z|G|P|Kp|MWV|ZWV)\b\.?/i.exec(s ?? '') || [])[1];
  const catQs = [];
  const prefOwner = new Map();
  for (const w of works) { const p = catPrefix(w.catalog); if (p && !/^(Op|WoO)$/i.test(p)) { const k = p.toUpperCase(); if (!prefOwner.has(k)) prefOwner.set(k, new Set()); prefOwner.get(k).add(w.composer); } }
  for (const [p, set] of prefOwner) if (set.size === 1) {
    const cid = [...set][0];
    const pool = composers.filter((x) => x.id !== cid && x.level <= 2).map((x) => ({ value: x.name, y: cy(x) }));
    catQs.push(choice(`Whose works are numbered with the catalogue “${p}”?`, cname(cid), distractors(cname(cid), pool, 3, r, nearYear(cy(composerById.get(cid)) ?? 1700)), { item: cid }));
  }
  for (const w of works.filter((x) => x.catalog && x.level === 1 && whole(x))) {
    const pool = works.filter((x) => x.composer === w.composer && x.catalog && x.id !== w.id && whole(x)).map((x) => x.catalog);
    if (pool.length >= 2) catQs.push(choice(`What is the catalogue number of ${cname(w.composer)}'s ${named(w)}?`, w.catalog, shuffle(pool, r).slice(0, 3), { item: w.id }));
  }
  push({ id: 'works-catalogues', group: 'Works', name: 'Catalogue numbers', icon: '🔢', desc: 'BWV, K., Hob., D., RV… for the true connoisseur', count: 10, music: music.mixed }, catQs);
  // Sets and movements
  const setQs = works.filter((w) => w.parent).map((w) => {
    const p = K.workById.get(w.parent);
    const pool = works.filter((x) => !x.parent && x.id !== p.id && works.some((y) => y.parent === x.id)).map((x) => ({ value: x.name, y: wy(x) }));
    return choice(`“${w.name}” is part of which larger work?`, p.name, distractors(p.name, pool, 3, r, nearYear(wy(p) ?? 1800)), { item: w.id, note: `${w.name} belongs to ${cname(p.composer)}'s ${p.name}.` });
  });
  push({ id: 'works-sets', group: 'Works', name: 'Arias, movements and sets', icon: '🧩', desc: 'Which opera, cycle or set does it come from?', count: 10, music: music.mixed }, setQs);

  // ---------------- Eras ----------------
  for (const e of ERAS) {
    const cs = composers.filter((c) => c.era === e.id), ws = works.filter((w) => w.era === e.id);
    const list = [...ws.filter((w) => w.level <= 2).map(wroteQ), ...cs.map(bornQ), ...cs.map(whichByQ),
      ...ws.filter((w) => w.recs.length).map(pieceQ),
      ...cs.filter((c) => c.born).map((c) => q({ type: 'year', q: `When was ${c.name} born?`, year: yearOf(c.born), item: c.id }))];
    push({ id: `era-${e.id}`, group: 'Eras', name: `The ${eraShort(e.id)} era`, icon: e.icon, desc: `${e.start}–${e.end > 2050 ? 'today' : e.end}: its composers, works and sounds`, count: 12, music: music.era[e.id] ?? music.mixed }, list);
  }
  push({ id: 'era-which', group: 'Eras', name: 'Which era?', icon: '🕰️', desc: 'Place composers and works in their era', count: 10, music: music.mixed,
    generate: [{ ask: 'era', from: { cat: 'composer' }, count: 5, prompt: 'In which era did {name} work?' }, { ask: 'era', from: { cat: 'work', tags: ['whole'] }, count: 5 }] });
  const styleQs = [];
  const styleNames = Object.values(STYLE_NAMES);
  for (const c of composers) for (const s of c.styles.slice(0, 2)) styleQs.push(choice(`Which movement, school or style is ${c.name} associated with?`, STYLE_NAMES[s],
    shuffle(styleNames.filter((x) => x !== STYLE_NAMES[s] && !c.styles.some((y) => STYLE_NAMES[y] === x)), r).slice(0, 3), { item: c.id }));
  push({ id: 'era-styles', group: 'Eras', name: 'Schools and styles', icon: '🏛️', desc: 'Ars nova, galant, verismo, the Five, Les Six, spectralism…', count: 10, music: music.mixed }, styleQs);

  // ---------------- Keys (the challenging side) ----------------
  const keyed = works.filter((w) => w.key && /\b(major|minor)\b/i.test(w.key));
  const allKeys = uniq(keyed.map((w) => w.key));
  const keyQ = (w) => {
    const mode = /minor/i.test(w.key) ? 'minor' : 'major';
    const nm = keyless(named(w));
    if (KEY_IN.test(nm) || KEY_IN.test(w.catalog ?? '')) return null;
    const pool = allKeys.filter((k) => k !== w.key && new RegExp(mode, 'i').test(k));
    return choice(`In which key is ${cname(w.composer)}'s ${nm}${w.catalog ? ` (${w.catalog})` : ''}?`, w.key, shuffle(pool, r).slice(0, 3), { item: w.id, note: `${w.name}: ${w.key}.` });
  };
  push({ id: 'keys-famous', group: 'Keys and modes (master)', name: 'Keys of famous works', icon: '🔑', desc: 'Beethoven 5 in C minor, the B minor Mass…', count: 10, music: music.keyboard },
    keyed.filter((w) => w.level === 1).map(keyQ));
  push({ id: 'keys-expert', group: 'Keys and modes (master)', name: 'Keys: expert', icon: '🗝️', desc: 'The keys of less famous works', count: 12, music: music.keyboard },
    keyed.filter((w) => w.level >= 2).map(keyQ));
  push({ id: 'keys-major-minor', group: 'Keys and modes (master)', name: 'Major or minor? (knowledge)', icon: '☯️', desc: 'Is it in a major or a minor key?', count: 12, music: music.keyboard },
    keyed.filter((w) => !KEY_IN.test(keyless(named(w)))).map((w) => q({ q: `Is ${cname(w.composer)}'s ${keyless(named(w))} in a major or a minor key?`, answer: modeOf(w), wrong: [modeOf(w) === 'Major' ? 'Minor' : 'Major'], item: w.id, note: `It is in ${w.key}.` })));
  // Key signatures and relatives from keys.json
  const ksQs = [];
  const keyNames = D.learning.keys.map((k) => plain(k.name));
  for (const k of D.learning.keys) {
    if (!k.name) continue;
    if (k.signature) ksQs.push(choice(`What is the key signature of ${k.name}?`, plain(k.signature), uniq(D.learning.keys.map((x) => plain(x.signature ?? '')).filter((s) => s && s !== plain(k.signature))).sort(() => r() - 0.5).slice(0, 3), { item: `key-${slug(k.id)}` }));
    if (k.relative) ksQs.push(choice(`What is the relative key of ${k.name}?`, plain(k.relative), shuffle(keyNames.filter((x) => x !== plain(k.relative) && x !== plain(k.name) && (/minor/i.test(x) === /minor/i.test(k.relative))), r).slice(0, 3), { item: `key-${slug(k.id)}` }));
    if (k.signature && /major/i.test(k.name)) ksQs.push(choice(`Which major key has ${plain(k.signature)}?`, plain(k.name), shuffle(keyNames.filter((x) => /major/i.test(x) && x !== plain(k.name)), r).slice(0, 3), { item: `key-${slug(k.id)}` }));
  }
  push({ id: 'keys-signatures', group: 'Keys and modes (master)', name: 'Key signatures and relative keys', icon: '♯', desc: 'Sharps, flats and the circle of fifths', count: 12, music: music.keyboard }, ksQs);
  // Modes by ear (synth)
  const modes = ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian'];
  const mname = (m) => m[0].toUpperCase() + m.slice(1);
  const modeQs = [];
  for (const m of modes) if (K.synth(`mode-${m}`)) for (let k = 0; k < 3; k++) modeQs.push(choice('Which mode is this? (the scale on C, then a melody)', mname(m), shuffle(modes.filter((x) => x !== m), r).slice(0, 3).map(mname), { audio: `@s-mode-${m}` }));
  push({ id: 'modes-by-ear', group: 'Keys and modes (master)', name: 'Modes by ear', icon: '🎼', desc: 'Dorian, Phrygian, Lydian, Mixolydian… on the same tonic', count: 7, music: music.keyboard, volume: 0.2 }, modeQs);
  // Forms by ear (synth miniatures)
  const formIds = { 'form-binary': 'Binary form', 'form-ternary': 'Ternary form', 'form-rondo': 'Rondo', 'form-variations': 'Theme and variations', 'form-minuet-trio': 'Minuet and trio',
    'form-sonata': 'Sonata form', 'form-fugue': 'Fugue', 'form-ritornello': 'Ritornello form', 'form-strophic': 'Strophic song', 'form-through-composed': 'Through-composed song' };
  const formQs = [];
  for (const [id, nm] of Object.entries(formIds)) if (K.synth(id)) for (let k = 0; k < 2; k++) formQs.push(choice('Which form does this short piece follow?', nm, shuffle(Object.values(formIds).filter((x) => x !== nm), r).slice(0, 3), { audio: `@s-${id}` }));
  push({ id: 'forms-by-ear', group: 'Forms and genres', name: 'Forms by ear', icon: '📐', desc: 'Short pieces written to show each form', count: 8, music: music.classical, volume: 0.2 }, formQs);

  // ---------------- Learning files: theory and history quizzes ----------------
  const convert = (x, where) => {
    if (!x || !x.q) return null;
    const extra = {};
    const snd = x.example ? exampleSound(x.example) : null;
    if (snd) extra.audio = snd; else if (x.example && /ear-/.test(x.quiz ?? '')) return null;
    if (x.note) extra.note = cap(x.note, 300);
    if (x.term) extra.item = `term-${slug(x.term)}`;
    if (extra.item && !K.itemIds.has(extra.item)) delete extra.item;
    const type = x.type ?? 'choice';
    if (type === 'truefalse') return typeof x.answer === 'boolean' ? q({ type: 'truefalse', q: cap(x.q, 300), answer: x.answer, ...extra }) : null;
    if (type === 'order') {
      const things = (x.things ?? []).filter((t) => t && t.text != null && Number.isFinite(t.value)).map((t) => ({ text: cap(t.text, 80), value: t.value }));
      if (things.length < 3 || new Set(things.map((t) => t.value)).size !== things.length) return null;
      return q({ type: 'order', q: cap(x.q, 300), things: things.slice(0, 6), ...(x.low ? { low: x.low } : {}), ...(x.high ? { high: x.high } : {}), ...extra });
    }
    if (typeof x.answer !== 'string' || !Array.isArray(x.wrong)) { log.push(`${where}: bad question`); return null; }
    const wrong = uniq(x.wrong.filter((s) => typeof s === 'string').map((s) => cap(s, 120))).filter((s) => fold(s) !== fold(x.answer)).slice(0, 5);
    return wrong.length ? q({ q: cap(x.q, 300), answer: cap(x.answer, 120), wrong, ...extra }) : null;
  };
  const QS = [...D.learning.questionsTheory, ...D.learning.questionsHistory];
  const byQuiz = new Map();
  for (const x of QS) { const k = x.quiz ?? 'misc'; if (!byQuiz.has(k)) byQuiz.set(k, []); byQuiz.get(k).push(x); }
  const TQ = {
    'terms-1': ['Theory', 'Musical terms I', '📖', 'Tempo, dynamics, articulation: the basics', music.keyboard],
    'terms-2': ['Theory', 'Musical terms II', '📖', 'Ornaments, techniques, harmony, texture', music.keyboard],
    'terms-3': ['Theory', 'Musical terms III (master)', '📕', 'Advanced harmony, analysis and 20th-century terms', music.keyboard],
    notation: ['Theory', 'Notation', '🎼', 'Reading music: clefs, signatures, symbols', music.keyboard],
    'ear-1': ['Ear training', 'Ear training I', '👂', 'Major and minor, textures, dynamics, articulation', null],
    'ear-2': ['Ear training', 'Ear training II', '👂', 'Cadences, intervals, chords and modes', null],
    'ear-3': ['Ear training', 'Ear training III (master)', '👂', 'Augmented sixths, Neapolitan, modulations, polytonality, rows', null],
    forms: ['Forms and genres', 'Forms and structure', '📐', 'Sonata form, rondo, fugue, variations…', music.classical],
    genres: ['Forms and genres', 'Genres', '🎭', 'From motet to symphonic poem', music.classical],
    'history-of-forms': ['Forms and genres', 'How forms evolved', '🌳', 'Where forms were born, how they changed, why they faded', music.classical],
    keys: ['Keys and modes (master)', 'Keys and signatures', '🔑', 'Signatures, relative keys, the keys of famous works', music.keyboard],
    modes: ['Keys and modes (master)', 'Modes', '🎼', 'The church modes and their colours', music.keyboard],
    'eras-1': ['History and traditions', 'Eras I', '🕰️', 'Recognise the great eras', music.mixed],
    'eras-2': ['History and traditions', 'Eras II', '🕰️', 'Eras in depth', music.mixed],
    'eras-3': ['History and traditions', 'Eras III (master)', '🕰️', 'Sub-periods and styles', music.mixed],
    traditions: ['History and traditions', 'Traditions', '⛪', 'Chant, Notre-Dame, Venice, Versailles, the lied…', music.mixed],
    'women-composers': ['History and traditions', 'Women composers in history', '👩‍🎤', 'A thousand years of women composers', music.mixed],
    'firsts-and-records': ['History and traditions', 'Firsts and records', '🏆', 'The first opera, the first public concert hall…', music.mixed],
  };
  for (const [qid, xs] of byQuiz) {
    const meta = TQ[qid];
    if (!meta) continue;
    const [group, name, icon, desc, mus] = meta;
    push({ id: `q-${qid}`, group, name, icon, desc, count: 12, ...(mus ? { music: mus } : {}), ...(qid.startsWith('ear') ? { music: music.calm, volume: 0.15 } : {}) },
      xs.map((x, k) => convert(x, `${qid}[${k}]`)));
  }
  // Quizzes generated from the terms (definition ⇄ term)
  const terms = D.learning.terms.filter((t) => t.term && t.short);
  for (const lv of [1, 2, 3]) {
    const ts = terms.filter((t) => (t.level ?? 1) === lv);
    const list = [];
    for (const t of ts) {
      const same = ts.filter((x) => x.id !== t.id && x.kind === t.kind);
      const wrongT = shuffle(same, r).concat(shuffle(ts.filter((x) => x.id !== t.id), r)).map((x) => plain(x.term));
      const wrongD = shuffle(same, r).concat(shuffle(ts.filter((x) => x.id !== t.id), r)).map((x) => plain(x.short));
      const snd = (t.examples ?? []).map((e) => exampleSound(e)).find(Boolean);
      list.push(choice(`Which term means: “${plain(t.short)}”?`, plain(t.term), uniq(wrongT).slice(0, 3), { item: `term-${slug(t.id)}`, note: cap(t.text, 200) }));
      list.push(choice(`What does “${plain(t.term)}” mean?`, plain(t.short), uniq(wrongD).slice(0, 3), { item: `term-${slug(t.id)}`, ...(snd ? { audio: snd } : {}) }));
    }
    push({ id: `terms-gen-${lv}`, group: 'Theory', name: ['Term or meaning? I', 'Term or meaning? II', 'Term or meaning? III (master)'][lv - 1], icon: '🔤', desc: `${ts.length} terms, both ways, with examples to hear`, count: 12, music: music.keyboard }, list);
  }

  // ---------------- Lesson quizzes ----------------
  for (const l of lessons) {
    if (!l.quiz?.length) continue;
    push({ id: `lq-${l.id}`, group: `Lesson quizzes: ${l.groupName}`, name: `${l.name}: test yourself`, icon: l.icon ?? '✅', desc: `After the lesson “${l.name}”`, count: Math.min(10, l.quiz.length), music: l.musicList?.length ? l.musicList : music.mixed },
      l.quiz.map((x, k) => convert(x, `${l.id}.quiz[${k}]`)));
  }

  // ---------------- Master exams ----------------
  const pool = (ids) => quizzes.filter((z) => ids.some((p) => z.id.startsWith(p))).flatMap((z) => z.questions ?? []);
  push({ id: 'exam-apprentice', group: 'Master exams', name: 'Apprentice exam', icon: '🥉', desc: '20 questions across the basics', count: 20, music: music.mixed },
    pool(['listen-piece', 'composers-who', 'era-which', 'q-terms-1', 'q-eras-1', 'terms-gen-1', 'q-ear-1']).slice(0, 2900));
  push({ id: 'exam-scholar', group: 'Master exams', name: 'Scholar exam', icon: '🥈', desc: '25 questions: listening, works, forms, keys', count: 25, music: music.mixed },
    pool(['listen-composer', 'listen-genre', 'works-', 'q-forms', 'q-terms-2', 'keys-famous', 'q-ear-2', 'q-eras-2', 'compare-']).slice(0, 2900));
  push({ id: 'exam-master', group: 'Master exams', name: 'Grand master exam', icon: '🥇', desc: '30 of the hardest questions in the pack', count: 30, music: music.mixed },
    pool(['listen-piece-expert', 'listen-composer-expert', 'composers-who-expert', 'composers-teachers', 'works-catalogues', 'keys-expert', 'keys-signatures', 'modes-by-ear', 'q-terms-3', 'q-ear-3', 'q-eras-3', 'q-modes', 'terms-gen-3', 'era-styles']).slice(0, 2900));

  // ---------------- The map after each answer ----------------
  // Every question about a composer or a work ends on the map: where the work was written or first heard, or where
  // the composer was born, with a pin.
  const placeAfter = (id) => {
    const it = K.workById.get(id);
    if (it) {
      const c = composerById.get(it.composer);
      const ev = c?.life.find((e) => e.at && e.works.includes(it.id));
      if (ev) return { at: ev.at, label: `${c.name}: ${ev.place || ev.title}, ${yearOf(ev.date)}`, icon: '🎵' };
      if (it.premiere?.at) return { at: it.premiere.at, label: `First performed${it.premiere.place ? ` at ${it.premiere.place}` : ' here'}${it.premiere.date ? `, ${yearOf(it.premiere.date)}` : ''}`, icon: '🎟️' };
      if (c?.birthAt) return { at: c.birthAt, label: `${c.name} was born in ${c.birthplace || 'this place'}`, icon: '🎼' };
      return null;
    }
    const c = composerById.get(id);
    return c?.birthAt ? { at: c.birthAt, label: `${c.name} was born in ${c.birthplace || 'this place'}`, icon: '🎼' } : null;
  };
  for (const z of quizzes) for (const x of z.questions ?? []) {
    if (x.after || x.type === 'tap' || !x.item) continue;
    const p = placeAfter(x.item);
    if (p) x.after = { at: p.at, zoom: 6, pins: [{ at: p.at, label: p.label, icon: p.icon }] };
  }

  // ---------------- Dailies ----------------
  const ids = new Set(quizzes.map((z) => z.id));
  const has = (xs) => xs.filter((x) => ids.has(x));
  const dailies = [
    { id: 'daily', name: 'Classical daily', icon: '🗓️', desc: 'Five questions a day from the whole pack', count: 5, music: music.mixed,
      quizzes: has(['listen-piece', 'listen-composer', 'composers-who', 'composers-born', 'works-genre', 'era-which', 'q-terms-1', 'q-eras-1', 'keys-famous', 'compare-era']) },
    { id: 'daily-listening', name: 'Listening daily', icon: '🎧', desc: 'Five things to hear each day', count: 5, music: music.calm, volume: 0.15,
      quizzes: has(['listen-piece', 'listen-composer', 'listen-era', 'listen-genre', 'listen-major-minor', 'compare-era', 'compare-composer', 'compare-minor', 'q-ear-1', 'q-ear-2']) },
    { id: 'daily-master', name: 'Master’s daily', icon: '👑', desc: 'The hard side: keys, modes, catalogues, analysis', count: 5, music: music.keyboard,
      quizzes: has(['keys-expert', 'keys-signatures', 'modes-by-ear', 'works-catalogues', 'composers-teachers', 'q-terms-3', 'q-ear-3', 'q-modes', 'listen-composer-expert']) },
  ].filter((d) => d.quizzes.length);
  return { quizzes, dailies };
}

/** Background playlists: whole recordings, chosen by era and kind, up to four pieces by a composer. */
export function playlists(D, K) {
  const ws = K.worksWithSound.filter((w) => K.trackOf(w));
  const pickN = (xs, n) => {
    const per = new Map(); const out = [];
    for (const w of xs) { const k = per.get(w.composer) ?? 0; if (k >= 4) continue; per.set(w.composer, k + 1); out.push(K.trackOf(w)); if (out.length >= n) break; }
    // Interleave composers so the same one does not play twice in a row.
    return out.filter(Boolean);
  };
  const sortFame = (xs) => xs.slice().sort((a, b) => a.level - b.level || (b.recs.length - a.recs.length));
  const era = {};
  for (const e of ERAS) era[e.id] = pickN(sortFame(ws.filter((w) => w.era === e.id)), 40);
  // Eras with few free recordings (after 1945): their own, then the nearest eras'.
  for (const [i, e] of ERAS.entries()) if (era[e.id].length < 12) {
    const near = ERAS.map((x, k) => ({ x, d: Math.abs(k - i) })).filter((y) => y.d > 0).sort((a, b) => a.d - b.d).flatMap((y) => era[y.x.id]);
    era[e.id] = uniq([...era[e.id], ...near]).slice(0, 20);
  }
  const calmGenres = new Set(['nocturne', 'prelude', 'character-piece', 'lute-song', 'chant', 'suite', 'partita', 'variations', 'piano-sonata', 'keyboard-sonata', 'prelude-fugue', 'serenade', 'string-quartet']);
  const calm = pickN(sortFame(ws.filter((w) => calmGenres.has(w.genre))), 40);
  const keyboard = pickN(sortFame(ws.filter((w) => ['keyboard-sonata', 'prelude-fugue', 'prelude', 'piano-sonata', 'variations', 'partita', 'suite', 'nocturne', 'etude'].includes(w.genre))), 40);
  const classical = pickN(sortFame(ws.filter((w) => w.era === 'classical')), 40);
  const mixed = pickN(shuffle(ws.filter((w) => w.level <= 2), rng(1791)), 60);
  return { era, calm: calm.length ? calm : mixed, keyboard: keyboard.length ? keyboard : mixed, classical: classical.length ? classical : mixed, mixed };
}
