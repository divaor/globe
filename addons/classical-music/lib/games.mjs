// Fill the map sets, Master decks, map filters and achievements (the path to "Master of classical music").
import { ERAS, eraName, eraShort, GENRE_NAMES } from './data.mjs';
import { rng, shuffle, yearOf, plain, cap, slug, fold, uniq, okLonLat } from './util.mjs';
import { playlists } from './quizzes.mjs';
import { fits } from './core.mjs';
import { KEY_IN, keyless } from './quizzes.mjs';

export function buildFills(D, K, log) {
  const music = playlists(D, K);
  const r = rng(1685);
  const fills = [];
  const famous = (c) => D.works.filter((w) => w.composer === c.id && !w.parent).sort((a, b) => a.level - b.level)[0];
  const target = (c) => {
    if (!c.country) return null;
    const w = famous(c), bw = K.best.get(c.id);
    const clues = [
      `${eraShort(c.era)} era${c.born ? `, born ${yearOf(c.born)}` : ''}`,
      w ? `Composer of ${w.name}` : null,
      c.nationality ? `${c.nationality}` : null,
      c.birthplace ? `Born in ${c.birthplace}` : null,
    ].filter(Boolean);
    return { country: c.country, item: c.id, ...(bw ? { audio: K.clipOf(bw) } : {}), clues: clues.slice(0, 4),
      note: cap(`${c.name} was born in ${c.birthplace || D.countries.get(c.country)}${c.born ? ` in ${yearOf(c.born)}` : ''}. ${c.text}`, 320) };
  };
  const set = (id, name, icon, desc, cs, mus, extra = {}) => {
    const targets = cs.map(target).filter(Boolean);
    if (targets.length < 3) return;
    fills.push({ id, name, icon, desc, prompt: 'Where was {name} born?', targets, music: mus, volume: 0.3, ...extra });
  };
  set('homelands', 'Composers’ homelands', '🎼', 'The great names: tap the country where each was born', D.composers.filter((c) => c.level === 1), music.mixed, { group: 'Homelands' });
  set('homelands-2', 'Homelands of the important', '🎼', 'The next circle: masters a music lover knows', D.composers.filter((c) => c.level === 2), music.mixed, { group: 'Homelands' });
  set('homelands-3', 'Homelands of the specialists', '🎼', 'Obscure and fascinating composers', D.composers.filter((c) => c.level === 3), music.mixed, { group: 'Homelands' });
  for (const e of ERAS) set(`homelands-${e.id}`, `${eraShort(e.id)} homelands`, e.icon, `Where the composers of the ${eraShort(e.id)} era were born`, D.composers.filter((c) => c.era === e.id), music.era[e.id]?.length ? music.era[e.id] : music.mixed, { group: 'Homelands by era' });
  set('homelands-women', 'Women composers’ homelands', '👩‍🎤', 'From Hildegard to Saariaho', D.composers.filter((c) => c.gender === 'f'), music.mixed, { group: 'Homelands' });
  // Where they died (exile and travel)
  const died = D.composers.filter((c) => c.deathCountry && c.country && c.deathCountry !== c.country);
  if (died.length >= 5) fills.push({ id: 'died-abroad', group: 'Journeys', name: 'Died far from home', icon: '🕯️', desc: 'Composers who died in another country than their own', prompt: 'Where did {name} die?', music: music.mixed, volume: 0.3,
    targets: died.map((c) => ({ country: c.deathCountry, item: c.id, clues: [`Born in ${c.birthplace || D.countries.get(c.country)}`, c.deathplace ? `Died in ${c.deathplace}` : `${eraShort(c.era)} era`], note: `${c.name} died in ${c.deathplace || D.countries.get(c.deathCountry)}${c.died ? ` in ${yearOf(c.died)}` : ''}.` })) });
  // Where operas premiered
  const ops = D.works.filter((w) => /opera|singspiel|music-drama|operetta|zarzuela|tragedie/.test(w.genre) && !w.parent && w.premiere?.at);
  const iso = (at) => { // the country of a premiere: the composer's country when near, else from venues/cities with the same point
    const v = [...D.places.venues, ...D.places.cities].find((x) => okLonLat(x.at) && Math.abs(x.at[0] - at[0]) < 0.3 && Math.abs(x.at[1] - at[1]) < 0.3 && D.iso(x.country));
    return v ? D.iso(v.country) : null;
  };
  const opT = ops.map((w) => { const c = iso(w.premiere.at); return c ? { country: c, name: `${w.name} (${K.cname(w.composer)})`, ...(w.recs.length ? { audio: K.clipOf(w) } : {}), clues: [`Premiered ${yearOf(w.premiere.date) ?? yearOf(w.year) ?? ''}`.trim(), w.premiere.place ? `At ${w.premiere.place}` : `By ${K.cname(w.composer)}`], note: cap(w.text, 260) } : null; }).filter(Boolean);
  if (opT.length >= 5) fills.push({ id: 'opera-premieres', group: 'Journeys', name: 'Where operas premiered', icon: '🎭', desc: 'Tap the country where each opera was first staged', prompt: 'Where was {name} first performed?', targets: opT, music: playlists(D, K).era.romantic, volume: 0.3 });
  log.push(`fills: ${fills.length}`);
  return fills;
}

export function buildDecks(D, K, log) {
  const music = playlists(D, K);
  const decks = [];
  decks.push({ id: 'who-wrote', group: 'Works', name: 'Who wrote it?', icon: '✍️', desc: 'Masterpieces and their composers', music: music.mixed, generate: { from: { cat: 'work', tags: ['level-1'] }, show: 'name', ask: 'by' } });
  decks.push({ id: 'who-wrote-2', group: 'Works', name: 'Who wrote it? II', icon: '✍️', desc: 'The next five hundred works', music: music.mixed, generate: { from: { cat: 'work', tags: ['level-2'] }, show: 'name', ask: 'by' } });
  decks.push({ id: 'name-that-tune', group: 'Listening', name: 'Name that piece', icon: '🎧', desc: 'Hear it, name it', music: music.calm, volume: 0.2, generate: { from: { cat: 'work', has: ['audio'], tags: ['level-1'] }, show: 'audio', ask: 'name' } });
  decks.push({ id: 'whose-music', group: 'Listening', name: 'Whose music is this?', icon: '🎧', desc: 'Hear it, name the composer', music: music.calm, volume: 0.2, generate: { from: { cat: 'work', has: ['audio'] }, show: 'audio', ask: 'by' } });
  decks.push({ id: 'which-era-ear', group: 'Listening', name: 'Which era is this?', icon: '🕰️', desc: 'Hear it, place it in time', music: music.calm, volume: 0.2, generate: { from: { cat: 'work', has: ['audio'] }, show: 'audio', ask: 'era' } });
  decks.push({ id: 'composer-countries', group: 'Composers', name: 'Composers’ countries', icon: '🌍', desc: 'Pick, then tap, then type the country', music: music.mixed, generate: { from: { cat: 'composer', tags: ['level-1'] }, show: 'name', ask: 'country' } });
  decks.push({ id: 'composer-eras', group: 'Composers', name: 'Composers’ eras', icon: '🕰️', desc: 'Every composer in the pack and their era', music: music.mixed, generate: { from: { cat: 'composer' }, show: 'name', ask: 'era' } });
  // Terms, with their sounds
  for (const lv of [1, 2, 3]) {
    const ts = D.learning.terms.filter((t) => t.term && t.short && (t.level ?? 1) === lv);
    if (ts.length < 4) continue;
    const cards = ts.map((t) => { const snd = (t.examples ?? []).map((e) => K.exampleSound(e)).find(Boolean); return { id: slug(t.id), q: plain(t.term), answer: cap(t.short, 120), ...(snd ? { audio: snd } : {}), ...(t.aka?.length ? { aka: t.aka.map(plain) } : {}), note: cap(t.text, 220) }; });
    decks.push({ id: `terms-${lv}`, group: 'Theory', name: ['Musical terms I', 'Musical terms II', 'Musical terms III (master)'][lv - 1], icon: '📖', desc: `${cards.length} terms with examples to hear`, music: music.keyboard, volume: 0.25, cards: uniqBy(cards, 'id') });
  }
  // Terms the other way: definition -> term (typed later)
  const t12 = D.learning.terms.filter((t) => t.term && t.short && (t.level ?? 1) <= 2);
  if (t12.length >= 4) decks.push({ id: 'terms-reverse', group: 'Theory', name: 'Name the term', icon: '🔤', desc: 'From the meaning to the word (you will type it)', music: music.keyboard, volume: 0.25,
    cards: uniqBy(t12.map((t) => ({ id: slug(t.id), q: cap(t.short, 140), answer: plain(t.term), ...(t.aka?.length ? { aka: t.aka.map(plain) } : {}) })), 'id') });
  // Keys of famous works
  const keyed = D.works.filter((w) => w.key && /\b(major|minor)\b/i.test(w.key) && w.level <= 2 && !w.parent);
  if (keyed.length >= 4) decks.push({ id: 'keys-of-works', group: 'Keys and modes (master)', name: 'Keys of famous works', icon: '🔑', desc: 'What key is it in?', music: music.keyboard, volume: 0.25,
    cards: keyed.filter((w) => !KEY_IN.test(keyless(w.name)) && !KEY_IN.test(w.catalog ?? '')).map((w) => ({ id: slug(w.id), q: `${K.cname(w.composer)}: ${keyless(w.name)}${w.catalog ? `, ${w.catalog}` : ''}`, answer: w.key, note: `${w.name}${w.nickname ? ` (“${w.nickname}”)` : ''}` })) });
  // Key signatures
  const ks = D.learning.keys.filter((k) => k.name && k.signature);
  if (ks.length >= 4) {
    decks.push({ id: 'key-signatures', group: 'Keys and modes (master)', name: 'Key signatures', icon: '♯', desc: 'From the signature to the key', music: music.keyboard, volume: 0.25,
      cards: ks.map((k) => ({ id: slug(k.id), q: `${plain(k.signature)}: ${/minor/i.test(k.name) ? 'minor' : 'major'} key`, answer: plain(k.name) })) });
    decks.push({ id: 'relative-keys', group: 'Keys and modes (master)', name: 'Relative keys', icon: '🔄', desc: 'Every key’s relative major or minor', music: music.keyboard, volume: 0.25,
      cards: ks.filter((k) => k.relative).map((k) => ({ id: slug(k.id), q: `Relative key of ${plain(k.name)}`, answer: plain(k.relative) })) });
  }
  // Modes, by ear and by notes
  const modes = [['ionian', 'Ionian', 'The major scale'], ['dorian', 'Dorian', 'Minor with a raised 6th'], ['phrygian', 'Phrygian', 'Minor with a flat 2nd'], ['lydian', 'Lydian', 'Major with a raised 4th'],
    ['mixolydian', 'Mixolydian', 'Major with a flat 7th'], ['aeolian', 'Aeolian', 'The natural minor scale'], ['locrian', 'Locrian', 'Flat 2nd and flat 5th (diminished)']];
  decks.push({ id: 'modes', group: 'Keys and modes (master)', name: 'The modes', icon: '🎼', desc: 'Hear each mode and learn its colour', music: music.keyboard, volume: 0.2,
    cards: modes.map(([id, name, desc]) => ({ id, q: `${desc} (listen)`, answer: name, ...(K.synth(`mode-${id}`) ? { audio: `@s-mode-${id}` } : {}) })) });
  // Instruments by ear, forms by ear, chords and cadences by ear
  const byEar = (id, name, icon, desc, list) => { const cards = list.filter(([sid]) => K.synth(sid)).map(([sid, ans]) => ({ id: sid, q: 'What do you hear?', answer: ans, audio: `@s-${sid}` })); if (cards.length >= 4) decks.push({ id, group: 'Ear training', name, icon, desc, music: music.keyboard, volume: 0.15, cards }); };
  byEar('instruments-ear', 'Instruments by ear', '🎺', 'The orchestra one instrument at a time', D.places.instruments.filter((i) => i.synth).map((i) => [i.synth, plain(i.name)]));
  byEar('cadences-ear', 'Cadences by ear', '🎵', 'Perfect, plagal, imperfect, interrupted, Picardy, Phrygian', [['cadence-perfect', 'Perfect (authentic) cadence'], ['cadence-plagal', 'Plagal cadence'], ['cadence-imperfect', 'Imperfect (half) cadence'], ['cadence-interrupted', 'Interrupted (deceptive) cadence'], ['cadence-picardy', 'Picardy third'], ['cadence-phrygian', 'Phrygian cadence']]);
  byEar('intervals-ear', 'Intervals by ear', '📏', 'From the minor second to the octave', [['interval-minor-2nd', 'Minor 2nd'], ['interval-major-2nd', 'Major 2nd'], ['interval-minor-3rd', 'Minor 3rd'], ['interval-major-3rd', 'Major 3rd'], ['interval-perfect-4th', 'Perfect 4th'], ['interval-tritone', 'Tritone'], ['interval-perfect-5th', 'Perfect 5th'], ['interval-minor-6th', 'Minor 6th'], ['interval-major-6th', 'Major 6th'], ['interval-minor-7th', 'Minor 7th'], ['interval-major-7th', 'Major 7th'], ['interval-octave', 'Octave']]);
  byEar('chords-ear', 'Chords by ear', '🎹', 'Major, minor, diminished, augmented, sevenths and beyond', [['chord-major', 'Major triad'], ['chord-minor', 'Minor triad'], ['chord-diminished', 'Diminished triad'], ['chord-augmented', 'Augmented triad'], ['chord-dominant-7th', 'Dominant seventh'], ['chord-diminished-7th', 'Diminished seventh'], ['chord-half-diminished-7th', 'Half-diminished seventh'], ['chord-major-7th', 'Major seventh'], ['chord-neapolitan', 'Neapolitan sixth'], ['chord-augmented-6th', 'Augmented sixths'], ['chord-tristan', 'Tristan chord'], ['chord-cluster', 'Tone cluster'], ['chord-quartal', 'Quartal chord'], ['chord-petrushka', 'Petrushka chord (bitonal)']]);
  byEar('forms-ear', 'Forms by ear', '📐', 'Short pieces written to show each form', [['form-binary', 'Binary form'], ['form-ternary', 'Ternary form'], ['form-rondo', 'Rondo'], ['form-variations', 'Theme and variations'], ['form-minuet-trio', 'Minuet and trio'], ['form-sonata', 'Sonata form'], ['form-fugue', 'Fugue'], ['form-ritornello', 'Ritornello form'], ['form-strophic', 'Strophic'], ['form-through-composed', 'Through-composed']]);
  byEar('textures-ear', 'Textures by ear', '🧵', 'One line or many?', [['monophony', 'Monophony'], ['homophony', 'Homophony'], ['polyphony', 'Polyphony'], ['heterophony', 'Heterophony'], ['canon', 'Canon'], ['organum', 'Organum'], ['antiphony', 'Antiphony'], ['hocket', 'Hocket'], ['klangfarbenmelodie', 'Klangfarbenmelodie']]);
  // Catalogues and nicknames
  const nick = D.works.filter((w) => w.nickname && !w.parent);
  if (nick.length >= 4) decks.push({ id: 'nicknames', group: 'Works', name: 'Nicknames', icon: '💬', desc: '“Eroica”, “Moonlight”, “Trout”…', music: music.mixed, cards: nick.map((w) => ({ id: slug(w.id), q: `“${w.nickname}”`, answer: `${K.cname(w.composer)}: ${w.name}`, ...(w.recs.length ? { audio: K.clipOf(w) } : {}) })) });
  const cats = D.works.filter((w) => w.catalog && w.level === 1 && !w.parent && !/^op/i.test(w.catalog));
  if (cats.length >= 4) decks.push({ id: 'catalogues', group: 'Works', name: 'Catalogue numbers', icon: '🔢', desc: 'BWV 565, K. 525, Hob. I:94…', music: music.keyboard, cards: cats.map((w) => ({ id: slug(w.id), q: w.catalog, answer: `${K.cname(w.composer)}: ${w.name}` })) });
  const ok = decks.filter((d) => !d.generate || fits(K.items, ERAS, d.generate.from, d.generate.ask, 4));
  log.push(`decks: ${ok.length} (${decks.length - ok.length} without enough items)`);
  return ok;
}
function uniqBy(xs, k) { const s = new Set(); return xs.filter((x) => (s.has(x[k]) ? false : (s.add(x[k]), true))); }

export function buildFilters(D, K, log) {
  const filters = [];
  const eraCats = ERAS.map((e) => ({ id: e.id, name: eraShort(e.id), color: e.color, icon: e.icon }));
  filters.push({ id: 'birthplaces', type: 'points', name: 'Where composers were born', icon: '🎼', desc: 'Every composer in the pack, coloured by era', categories: eraCats,
    points: D.composers.filter((c) => c.birthAt).map((c) => ({ name: c.name, at: c.birthAt, cat: c.era, item: c.id })) });
  filters.push({ id: 'deathplaces', type: 'points', name: 'Where composers died', icon: '🕯️', desc: 'Exiles, travels and homes', categories: eraCats,
    points: D.composers.filter((c) => c.deathAt).map((c) => ({ id: `d-${c.id}`, name: c.name, at: c.deathAt, cat: c.era, item: c.id, text: `${c.name} died in ${c.deathplace || 'this place'}${c.died ? ` in ${yearOf(c.died)}` : ''}.` })) });
  const women = D.composers.filter((c) => c.gender === 'f' && c.birthAt);
  if (women.length) filters.push({ id: 'women', type: 'points', name: 'Women composers', icon: '👩‍🎤', desc: 'Where women composers were born', categories: eraCats, points: women.map((c) => ({ name: c.name, at: c.birthAt, cat: c.era, item: c.id })) });
  const genreGroups = { opera: 'Opera and stage', symphony: 'Orchestral', concerto: 'Concerto', sacred: 'Sacred and choral', chamber: 'Chamber and solo' };
  const gcat = (w) => (/opera|singspiel|drama|operetta|zarzuela|ballet|tragedie|incidental/.test(w.genre) ? 'opera' : /symphon|overture|poem|suite|serenade|divertimento/.test(w.genre) ? 'symphony' : /concert/.test(w.genre) ? 'concerto' : /mass|requiem|motet|oratorio|passion|cantata|magnificat|stabat|te-deum|anthem|chorale|psalm|hymn|choral|chant/.test(w.genre) ? 'sacred' : 'chamber');
  filters.push({ id: 'premieres', type: 'points', name: 'Where works were first heard', icon: '🎟️', desc: 'Premieres, coloured by kind', categories: Object.entries(genreGroups).map(([id, name], i) => ({ id, name, color: ['#c2255c', '#1971c2', '#e8590c', '#7048e8', '#2f9e44'][i] })),
    points: D.works.filter((w) => w.premiere?.at).map((w) => ({ id: `p-${w.id}`, name: w.name, at: w.premiere.at, cat: gcat(w), item: w.id })) });
  const vk = { 'opera-house': ['Opera houses', '#c2255c', '🎭'], 'concert-hall': ['Concert halls', '#1971c2', '🏛️'], church: ['Churches', '#7048e8', '⛪'], palace: ['Courts and palaces', '#e8590c', '👑'], festival: ['Festivals', '#2f9e44', '🎪'], school: ['Schools', '#0c8599', '🎓'], studio: ['Studios', '#495057', '🎛️'], other: ['Other', '#868e96', '🎼'] };
  const vs = D.places.venues.filter((v) => okLonLat(v.at));
  if (vs.length) filters.push({ id: 'venues', type: 'points', name: 'Opera houses, halls and churches', icon: '🏛️', desc: 'Where music was made and heard',
    categories: Object.entries(vk).map(([id, [name, color, icon]]) => ({ id, name, color, icon })), points: vs.map((v) => ({ name: plain(v.name), at: v.at, cat: vk[v.kind] ? v.kind : 'other', item: `venue-${slug(v.id)}` })) });
  const cs = D.places.cities.filter((c) => okLonLat(c.at));
  if (cs.length) filters.push({ id: 'cities', type: 'points', name: 'Musical cities', icon: '🏙️', desc: 'Cities that shaped music', points: cs.map((c) => ({ name: plain(c.name), at: c.at, icon: '🏙️', item: `city-${slug(c.id)}` })) });
  const ins = D.places.instruments.filter((i) => okLonLat(i.at));
  if (ins.length) filters.push({ id: 'instruments', type: 'points', name: 'Where instruments were born', icon: '🎺', desc: 'From the lute to the theremin', points: ins.map((i) => ({ name: plain(i.name), at: i.at, icon: '🎺', item: `instrument-${slug(i.id)}` })) });
  // Countries: composers born there, and national schools
  const count = {};
  for (const c of D.composers) if (c.country) count[c.country] = (count[c.country] ?? 0) + 1;
  filters.push({ id: 'composers-per-country', type: 'countries', name: 'Composers born in each country', icon: '🗺️', desc: 'How many of the pack’s composers each country gave', unit: 'composers', colors: ['#f3d9fa', '#7048e8'], values: count });
  const schoolOf = {};
  for (const c of D.composers) if (c.country && (c.styles.includes('nationalism') || c.styles.includes('the-five')) && c.nationality) schoolOf[c.country] ??= `${c.nationality} school`;
  const cats = uniq(Object.values(schoolOf).filter(Boolean));
  if (cats.length >= 2) filters.push({ id: 'national-schools', type: 'countries', name: 'National schools', icon: '🏳️', desc: 'Where 19th- and 20th-century composers built a national sound',
    categories: cats.map((n, i) => ({ id: slug(n), name: n, color: ['#c92a2a', '#1864ab', '#2b8a3e', '#e67700', '#5f3dc4', '#0b7285', '#a61e4d', '#5c940d', '#d9480f', '#364fc7', '#087f5b', '#862e9c'][i % 12] })),
    values: Object.fromEntries(Object.entries(schoolOf).filter(([, v]) => v).map(([k, v]) => [k, slug(v)])) });
  for (const e of ERAS) {
    const ps = D.composers.filter((c) => c.era === e.id && c.birthAt);
    if (ps.length >= 5) filters.push({ id: `era-${e.id}`, type: 'points', name: `${eraShort(e.id)} composers`, icon: e.icon, desc: `Born ${e.start}–${e.end > 2050 ? 'today' : e.end}`, categories: [{ id: e.id, name: eraShort(e.id), color: e.color }], points: ps.map((c) => ({ id: `${e.id}-${c.id}`, name: c.name, at: c.birthAt, cat: e.id, item: c.id })) });
  }
  log.push(`filters: ${filters.length}`);
  return filters;
}

export function buildAchievements(P) {
  const qids = new Set(P.quizzes.map((q) => q.id)), tids = P.tours.map((t) => t.id), sids = P.stories.map((s) => s.id), fids = new Set(P.fills.map((f) => f.id)), dids = new Set(P.decks.map((d) => d.id));
  const qs = (prefix) => P.quizzes.filter((q) => q.id.startsWith(prefix)).map((q) => q.id);
  const A = [];
  const add = (a) => A.push(a);
  add({ id: 'first-notes', name: 'First notes', icon: '🎵', how: 'Finish any quiz of the pack', when: { quiz: 'any' } });
  add({ id: 'listener', name: 'Attentive listener', icon: '🎧', how: 'Play a quiz round, tour, story or daily', when: { plays: 1 }, tiers: [10, 50, 200, 500] });
  if (qids.has('listen-piece')) add({ id: 'golden-ears', name: 'Golden ears', icon: '🏅', how: 'A perfect round of “Guess the piece”', when: { quiz: 'listen-piece', perfect: true } });
  if (qids.has('listen-piece-expert')) add({ id: 'platinum-ears', name: 'Platinum ears', icon: '💿', how: 'A perfect round of “Guess the piece: expert”', when: { quiz: 'listen-piece-expert', perfect: true } });
  if (qids.has('listen-composer-expert')) add({ id: 'style-detective', name: 'Style detective', icon: '🕵️', how: 'At least 10 of 12 in “Who composed it? (same era)”', when: { quiz: 'listen-composer-expert', score: 10 } });
  if (qids.has('listen-era')) add({ id: 'time-traveller-ear', name: 'An ear for time', icon: '🕰️', how: 'A perfect round of “Which era is this music from?”', when: { quiz: 'listen-era', perfect: true } });
  const cmp = qs('compare-');
  if (cmp.length) add({ id: 'comparer', name: 'Side by side', icon: '⚖️', how: 'Every comparison quiz with at least 6 right', when: { quizzes: cmp, score: 6 } });
  for (const z of P.quizzes.filter((q) => q.id.startsWith('era-') && /^era-(medieval|renaissance|baroque|classical|romantic|modern|postwar|contemporary)$/.test(q.id)))
    add({ id: `master-${z.id}`, name: `${z.name.replace(/^The /, '').replace(/ era$/, '')} expert`, icon: z.icon, how: `At least 10 of 12 in “${z.name}”`, when: { quiz: z.id, score: 10 } });
  const eraQ = qs('era-').filter((id) => /^era-(medieval|renaissance|baroque|classical|romantic|modern|postwar|contemporary)$/.test(id));
  if (eraQ.length) add({ id: 'all-eras', name: 'A thousand years', icon: '📜', how: 'Every era quiz with at least 9 right', when: { quizzes: eraQ, score: 9 } });
  const keyQ = P.quizzes.filter((q) => q.group === 'Keys and modes (master)').map((q) => q.id);
  if (keyQ.length) add({ id: 'key-master', name: 'Keeper of the keys', icon: '🔑', how: 'Every quiz of “Keys and modes” with at least 9 right', when: { quizzes: keyQ, score: 9 } });
  const earQ = P.quizzes.filter((q) => q.group === 'Ear training').map((q) => q.id);
  if (earQ.length) add({ id: 'ear-master', name: 'Perfect ears', icon: '👂', how: 'Every ear-training quiz with at least 10 right', when: { quizzes: earQ, score: 10 } });
  const theoryQ = P.quizzes.filter((q) => q.group === 'Theory').map((q) => q.id);
  if (theoryQ.length) add({ id: 'theorist', name: 'Theorist', icon: '📖', how: 'Every theory quiz with at least 9 right', when: { quizzes: theoryQ, score: 9 } });
  const compQ = P.quizzes.filter((q) => q.group === 'Composers').map((q) => q.id);
  if (compQ.length) add({ id: 'who-is-who', name: 'Who’s who', icon: '🎼', how: 'Every composers quiz with at least 8 right', when: { quizzes: compQ, score: 8 } });
  const workQ = P.quizzes.filter((q) => q.group === 'Works').map((q) => q.id);
  if (workQ.length) add({ id: 'repertoire', name: 'The repertoire', icon: '📚', how: 'Every works quiz with at least 8 right', when: { quizzes: workQ, score: 8 } });
  const formQ = P.quizzes.filter((q) => q.group === 'Forms and genres').map((q) => q.id);
  if (formQ.length) add({ id: 'architect', name: 'Architect of music', icon: '📐', how: 'Every forms and genres quiz with at least 9 right', when: { quizzes: formQ, score: 9 } });
  const histQ = P.quizzes.filter((q) => q.group === 'History and traditions').map((q) => q.id);
  if (histQ.length) add({ id: 'historian', name: 'Music historian', icon: '🏛️', how: 'Every history quiz with at least 9 right', when: { quizzes: histQ, score: 9 } });
  // Lessons
  for (const g of [...new Set(P.tours.filter((t) => t.group?.startsWith('Lessons: ')).map((t) => t.group))]) {
    const ids = P.tours.filter((t) => t.group === g).map((t) => t.id);
    const name = g.replace('Lessons: ', '');
    add({ id: `lessons-${slug(name)}`, name: `Studied: ${name}`, icon: '🎓', how: `Follow every lesson of “${name}” to the end`, when: { tours: ids } });
    const lq = P.quizzes.filter((q) => q.group === `Lesson quizzes: ${name}`).map((q) => q.id);
    if (lq.length) add({ id: `lessonq-${slug(name)}`, name: `Graduate: ${name}`, icon: '🧑‍🎓', how: `Pass every “${name}” lesson quiz with at least 7 right`, when: { quizzes: lq, score: 7 } });
  }
  add({ id: 'tourist', name: 'Musical tourist', icon: '🧳', how: 'Follow guided tours to their end', when: { tour: 'any', times: 1 }, tiers: [3, 10, 30, 60] });
  const city = P.tours.filter((t) => t.group === 'Musical cities').map((t) => t.id);
  if (city.length) add({ id: 'cities', name: 'Grand tour', icon: '🏙️', how: 'Every musical city tour', when: { tours: city } });
  // Stories
  for (const e of ERAS) {
    const ids = P.stories.filter((s) => s.group === `Biographies: ${eraShort(e.id)}`).map((s) => s.id);
    if (ids.length >= 2) add({ id: `lives-${e.id}`, name: `${eraShort(e.id)} lives`, icon: e.icon, how: `Read every ${eraShort(e.id)} biography in Time travel`, when: { stories: ids } });
  }
  const forms = P.stories.filter((s) => s.group === 'How forms evolved').map((s) => s.id);
  if (forms.length) add({ id: 'forms-evolved', name: 'Evolution of forms', icon: '🌳', how: 'Read how every form evolved (Time travel)', when: { stories: forms } });
  const hist = P.stories.filter((s) => s.group === 'Histories').map((s) => s.id);
  if (hist.length) add({ id: 'histories', name: 'Chronicler', icon: '📜', how: 'Read every history in Time travel', when: { stories: hist } });
  // Fills, decks, dailies, filters
  if (fids.has('homelands')) { add({ id: 'homelands', name: 'Homelands', icon: '🗺️', how: 'Find every great composer’s homeland', when: { fill: 'homelands' } }); add({ id: 'homelands-3', name: 'Homelands, three stars', icon: '⭐', how: 'All the great composers’ homelands at the first try', when: { fill: 'homelands', stars: 3 } }); }
  const allFills = P.fills.map((f) => f.id);
  add({ id: 'cartographer', name: 'Cartographer of music', icon: '🧭', how: 'Complete every Fill the map set of the pack', when: { all: allFills.map((f) => ({ fill: f })) } });
  if (dids.has('terms-1')) add({ id: 'vocabulary', name: 'Vocabulary', icon: '📖', how: 'Master musical terms (right on three different days)', when: { deck: 'terms-1', mastered: 10 }, tiers: [10, 40, 80] });
  if (dids.has('keys-of-works')) add({ id: 'keys-deck', name: 'Keys by heart', icon: '🔑', how: 'Master the keys of famous works', when: { deck: 'keys-of-works', mastered: 20 }, tiers: [20, 60, 120] });
  if (dids.has('who-wrote')) add({ id: 'repertoire-deck', name: 'Repertoire by heart', icon: '✍️', how: 'Master “Who wrote it?” cards', when: { deck: 'who-wrote', mastered: 25 }, tiers: [25, 100, 250] });
  for (const d of ['modes', 'cadences-ear', 'chords-ear', 'intervals-ear', 'forms-ear', 'instruments-ear']) if (dids.has(d)) add({ id: `deck-${d}`, name: { modes: 'Seven colours', 'cadences-ear': 'Endings', 'chords-ear': 'Chord sense', 'intervals-ear': 'Interval sense', 'forms-ear': 'Shape of music', 'instruments-ear': 'Orchestra by ear' }[d], icon: '🃏', how: `Master the whole deck “${P.decks.find((x) => x.id === d).name}”`, when: { deck: d, mastered: 'all' } });
  if (P.dailies.length) { add({ id: 'daily', name: 'Concert regular', icon: '🎟️', how: 'Play the pack’s daily challenges', when: { daily: 1 }, tiers: [7, 30, 100, 365] }); add({ id: 'streak', name: 'Season ticket', icon: '📆', how: 'Daily challenges on days in a row', when: { streak: 3 }, tiers: [3, 7, 30] }); }
  if (P.filters.some((f) => f.id === 'birthplaces')) add({ id: 'explorer', name: 'Explorer', icon: '📍', how: 'Open composers’ cards on the map (the birthplaces filter)', when: { seen: 'birthplaces', count: 10 }, tiers: [10, 50, 150] });
  if (P.filters.some((f) => f.id === 'venues')) add({ id: 'halls', name: 'Hall hopper', icon: '🏛️', how: 'Open the cards of opera houses, halls and churches', when: { seen: 'venues', count: 10 }, tiers: [10, 40] });
  // Exams and the master
  for (const [id, name, icon, score] of [['exam-apprentice', 'Apprentice', '🥉', 16], ['exam-scholar', 'Scholar', '🥈', 20], ['exam-master', 'Grand master', '🥇', 25]])
    if (qids.has(id)) add({ id: `passed-${id}`, name, icon, how: `At least ${score} right in the ${name.toLowerCase()} exam`, when: { quiz: id, score } });
  add({ id: 'maestro', name: 'Master of classical music', icon: '👑', how: 'Earn every other achievement of the pack', when: { achievements: 'all' }, secret: true });
  return A;
}
