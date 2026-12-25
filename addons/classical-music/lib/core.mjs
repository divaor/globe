// The pack's catalogue: its named media (every recording once, with its credit), its items (composers, works, terms,
// venues, cities, instruments, forms, keys) and places, and the lookups the other builders share.
import { recordingInfo, GENRE_NAMES, FORM_NAMES, STYLE_NAMES, eraName, fullCatalog, surname } from './data.mjs';
import { shortHash, yearOf, plain, cap, slug, fold, uniq, okLonLat, round4 } from './util.mjs';

const nonEmpty = (k, v) => (v ? { [k]: v } : {});
/** Do enough items fit a generator's query (the app's own rules, src/addons/questions.ts pickItems)? */
export function fits(items, eras, q, ask, need) {
  const list = (v) => (v == null ? null : Array.isArray(v) ? v : [v]);
  const cat = list(q?.cat), era = list(q?.era);
  const eraOf = (x) => x.era ?? eras.find((e) => { const y = parseInt(x.date, 10); return y >= e.start && y < e.end; })?.id;
  const xs = items.filter((x) => (!cat || cat.includes(x.cat)) && (!era || era.includes(eraOf(x))) && (!q?.tags || q.tags.every((t) => x.tags?.includes(t)))
    && (!q?.has || q.has.every((h) => (h === 'at' ? x.at != null || x.place != null : x[h] != null))));
  const val = (x) => (ask === 'by' ? x.by : ask === 'era' ? eraOf(x) : ask === 'country' ? x.country : ask === 'where' ? x.at : ask === 'year' || ask === 'order' ? x.date : ask === 'name' ? x.name : x[ask]);
  const ok = xs.filter((x) => val(x) != null);
  const distinct = new Set(ok.map((x) => JSON.stringify(val(x)))).size;
  return ok.length >= need && (['where', 'year', 'order', 'name'].includes(ask) || distinct >= Math.min(4, need));
}

export const SYNTH_CREDIT = { by: 'Made for this pack: rendered from MIDI with the FluidR3 GM soundfont', license: 'CC0' };

export function buildCore(D, opts, log) {
  const { composers, composerById, works } = D;
  const media = {};
  const recById = new Map();   // file -> media id
  const recInfo = new Map();
  const workById = new Map(works.map((w) => [w.id, w]));
  const cname = (id) => composerById.get(id)?.name ?? id;

  // ---- recordings: one media entry per Commons file (verified first; unverified only when allowed)
  let skipped = 0, unverified = 0;
  const recording = (file, title) => {
    if (recById.has(file)) return recById.get(file);
    const info = recordingInfo(D.meta, file);
    if (!info) { skipped++; return null; }
    if (!info.verified) {
      if (!opts.unverified) { skipped++; return null; }
      unverified++;
    }
    const id = `r-${shortHash(file)}`;
    // Commons sometimes names the composer as the file's author: then the credit says the performer is on the page.
    const composerOnly = info.verified && composers.some((c) => fold(c.name) === fold(info.by));
    media[id] = {
      src: `commons:${file}`,
      by: info.verified ? (composerOnly ? `${info.by} (composer); performer on the file page` : info.by) : 'Wikimedia Commons contributors (see the file page)',
      license: info.verified ? info.license : 'Free licence (see the file page)',
      page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`,
      ...(title ? { title } : {}),
    };
    recById.set(file, id); recInfo.set(id, info);
    return id;
  };
  // Each work's recordings, in its order.
  for (const w of works) {
    w.recs = [];
    for (const a of w.audio) {
      const title = `${cname(w.composer)}: ${w.name}${a.part ? ` – ${a.part}` : ''}`;
      const id = recording(a.file, title);
      if (id) w.recs.push({ id, part: a.part, movement: a.movement, clip: a.clip, duration: recInfo.get(id)?.duration ?? null });
    }
  }
  // Synth examples
  const synth = (id) => {
    if (!D.synthDur[id]) return null;
    const mid = `s-${id}`;
    media[mid] ??= { src: `media/synth/${id}.mp3`, ...SYNTH_CREDIT, title: id.replace(/-/g, ' ') };
    return mid;
  };

  /** A clip of a work for a question: its first recording, the part asked (start/end). */
  // Recordings known to be shorter than 12 seconds (a sample, a fragment) are not used as clips or music.
  const longEnough = (r) => !(r.duration && r.duration < 12);
  const clipOf = (w, k = 0) => {
    const r = w?.recs?.filter(longEnough)[k];
    if (!r) return null;
    const [s, e] = Array.isArray(r.clip) && r.clip.length === 2 && r.clip[1] > r.clip[0] ? r.clip : [0, 30];
    const end = r.duration && e > r.duration ? Math.max(5, Math.floor(r.duration)) : e;
    return { src: `@${r.id}`, start: Math.max(0, s), end: Math.min(end, s + 40) };
  };
  /** A whole recording (background music). */
  const trackOf = (w, k = 0) => { const r = w?.recs?.filter(longEnough)[k]; return r ? `@${r.id}` : null; };

  // ---- resolving a work reference ({composer, work, catalog, movement}) from the learning files
  const normCat = (s) => fold(s).replace(/\b(no|nr|op|opus)\b/g, (m) => (m.startsWith('o') ? 'op' : 'no')).replace(/\s+/g, ' ');
  const byComposer = new Map();
  for (const w of works) { if (!byComposer.has(w.composer)) byComposer.set(w.composer, []); byComposer.get(w.composer).push(w); }
  const resolveWork = (ref) => {
    if (!ref || typeof ref !== 'object') return null;
    if (ref.id && workById.has(ref.id)) return workById.get(ref.id);
    const list = byComposer.get(ref.composer) ?? [];
    if (!list.length) return null;
    if (ref.catalog) {
      const c = normCat(ref.catalog);
      const hit = list.find((w) => w.catalog && normCat(w.catalog) === c) ?? list.find((w) => w.catalog && (normCat(w.catalog).startsWith(c) || c.startsWith(normCat(w.catalog))) && Math.abs(normCat(w.catalog).length - c.length) < 4);
      if (hit) return hit;
    }
    if (ref.work) {
      const t = fold(ref.work);
      return list.find((w) => fold(w.name) === t) ?? list.find((w) => w.nickname && fold(w.nickname) === t)
        ?? list.find((w) => fold(w.name).includes(t) || t.includes(fold(w.name))) ?? null;
    }
    return null;
  };
  /** An example's sound: a synth file, or a real work's clip (its movement's recording when known). */
  const exampleSound = (ex, whole = false) => {
    if (!ex) return null;
    if (ex.synth) {
      const id = synth(ex.synth); if (!id) return null;
      if (!whole && (ex.start != null || ex.end != null)) return { src: `@${id}`, start: Math.max(0, ex.start ?? 0), end: ex.end ?? 0 };
      return `@${id}`;
    }
    const w = resolveWork(ex);
    if (!w?.recs?.length) return null;
    let k = 0;
    if (ex.movement != null) {
      // A number ("movement": 2) or a section's name ("Hallelujah"): the recording of that part.
      const m = ex.movement, f = typeof m === 'string' ? fold(m) : null;
      const i = w.recs.findIndex((r) => (f ? fold(r.part ?? '').includes(f) : r.movement === m || new RegExp(`(^|\\D)${m}(\\D|$)`).test(r.part ?? '')));
      if (i >= 0) k = i;
    }
    return whole ? trackOf(w, k) : clipOf(w, k);
  };

  // ---- items
  const items = [];
  const itemIds = new Set();
  const add = (it) => { if (itemIds.has(it.id)) { log.push(`item ${it.id} twice`); return; } itemIds.add(it.id); items.push(it); };
  const best = new Map(); // composer -> best work (with sound, lowest level)
  for (const w of works) {
    if (!w.recs.length) continue;
    const b = best.get(w.composer);
    if (!b || w.level < b.level || (w.level === b.level && !w.parent && b.parent)) best.set(w.composer, w);
  }
  for (const c of composers) {
    const facts = {};
    if (c.birthplace) facts['Born in'] = c.birthplace;
    if (c.deathplace) facts['Died in'] = c.deathplace;
    if (c.nationality) facts.Nationality = c.nationality;
    for (const [k, v] of Object.entries(c.facts)) if (!(k in facts) && Object.keys(facts).length < 7) facts[k] = v;
    const tags = uniq([`level-${c.level}`, c.era, ...c.styles, c.gender === 'f' ? 'woman' : 'man', ...(c.life.length >= 5 ? ['biography'] : [])]);
    const bw = best.get(c.id);
    add({
      id: c.id, name: c.name, cat: 'composer', tags, icon: c.gender === 'f' ? '👩‍🎤' : '🎼',
      ...(c.birthAt ? { at: c.birthAt } : {}), ...(c.country ? { country: c.country } : {}),
      ...(c.born ? { date: c.born } : {}), ...(c.died ? { end: c.died } : {}), era: c.era,
      text: cap(c.text || `${c.name}, ${c.nationality} composer.`, 420), ...(c.details ? { details: cap(c.details, 1800) } : {}),
      ...(bw ? { audio: clipOf(bw) } : {}),
      ...(Object.keys(facts).length ? { facts } : {}),
      ...(c.wiki ? { wiki: c.wiki } : {}),
      ...(c.aka.length ? { aka: c.aka.slice(0, 8) } : {}),
    });
  }
  for (const w of works) {
    const c = composerById.get(w.composer);
    const facts = {};
    if (w.catalog) facts.Catalogue = w.catalog;
    if (w.key) facts.Key = w.key;
    facts.Genre = GENRE_NAMES[w.genre];
    if (w.forms.length) facts.Forms = w.forms.map((f) => FORM_NAMES[f]).join(', ');
    if (w.scoring) facts.Scoring = cap(w.scoring, 90);
    if (w.nickname) facts.Nickname = w.nickname;
    if (w.parent) facts['Part of'] = workById.get(w.parent)?.name ?? '';
    const at = w.premiere?.at ?? null;
    const tags = uniq([`level-${w.level}`, w.era, `genre-${w.genre}`, ...w.forms.map((f) => `form-${f}`), ...w.styles,
      ...(w.mode ? [`mode-${slug(w.mode)}`] : []), ...(w.key ? ['keyed'] : []), ...(w.parent ? ['part'] : ['whole']),
      ...(c?.gender === 'f' ? ['by-woman'] : []), ...w.tags.map(slug).filter(Boolean)]);
    const details = [w.details, w.listen ? `Listen: ${w.listen}` : '', w.movements.length ? `Movements: ${w.movements.join('; ')}.` : ''].filter(Boolean).join(' ');
    add({
      id: w.id, name: w.name, cat: 'work', by: w.composer, tags, icon: '🎵',
      ...(at ? { at } : {}), ...(w.year ? { date: w.year } : {}), era: w.era,
      text: cap(w.text || `${GENRE_NAMES[w.genre]} by ${c?.name}.`, 420), ...(details ? { details: cap(details, 1800) } : {}),
      ...(w.recs.length ? { audio: clipOf(w) } : {}),
      facts, ...(w.wiki ? { wiki: w.wiki } : {}),
      ...(w.nickname || w.catalog ? { aka: uniq([w.nickname, w.catalog ? `${w.name} ${w.catalog}` : null].filter(Boolean)) } : {}),
    });
  }

  // Places: cities and venues (for tour stops, story events), and items for their cards.
  const places = [];
  const placeIds = new Set();
  const addPlace = (p) => { if (!placeIds.has(p.id) && okLonLat(p.at)) { placeIds.add(p.id); places.push(p); } };
  for (const c of D.places.cities) {
    if (!c?.id || !okLonLat(c.at)) continue;
    const id = `city-${slug(c.id)}`;
    addPlace({ id, name: plain(c.name), at: round4(c.at), zoom: c.zoom ?? 9, icon: '🏙️', ...(c.text ? { text: cap(c.text, 300) } : {}) });
    add({ id, name: plain(c.name), cat: 'city', icon: '🏙️', at: round4(c.at), ...(D.iso(c.country) ? { country: D.iso(c.country) } : {}),
      text: cap(c.text || c.name, 420), ...(c.details ? { details: cap(c.details, 1800) } : {}), tags: (c.eras ?? []).filter(Boolean), ...(c.wiki ? { wiki: c.wiki } : { wiki: plain(c.name) }) });
  }
  const venueKinds = { 'opera-house': 'Opera house', 'concert-hall': 'Concert hall', church: 'Church', palace: 'Palace or court', festival: 'Festival', school: 'School', studio: 'Studio', other: 'Other' };
  for (const v of D.places.venues) {
    if (!v?.id || !okLonLat(v.at)) continue;
    const id = `venue-${slug(v.id)}`;
    const facts = {};
    if (v.city) facts.City = plain(v.city);
    facts.Kind = venueKinds[v.kind] ?? 'Other';
    if (v.opened) facts.Opened = String(v.opened);
    const pre = (v.premieres ?? []).map((p) => { const w = resolveWork(p); return w ? `${w.name} (${cname(w.composer)}${p.date ? `, ${yearOf(p.date)}` : ''})` : null; }).filter(Boolean);
    addPlace({ id, name: plain(v.name), at: round4(v.at), zoom: 15, icon: v.kind === 'opera-house' ? '🎭' : v.kind === 'church' ? '⛪' : v.kind === 'concert-hall' ? '🏛️' : '🎼' });
    add({ id, name: plain(v.name), cat: 'venue', icon: v.kind === 'opera-house' ? '🎭' : v.kind === 'church' ? '⛪' : '🏛️', at: round4(v.at),
      ...(D.iso(v.country) ? { country: D.iso(v.country) } : {}), ...(v.opened && /^\d{3,4}$/.test(String(v.opened)) ? { date: String(v.opened).padStart(4, '0') } : {}),
      text: cap(v.text || v.name, 420), ...(v.details || pre.length ? { details: cap([v.details, pre.length ? `Premieres here: ${pre.join('; ')}.` : ''].filter(Boolean).join(' '), 1800) } : {}),
      facts, tags: [`venue-${v.kind ?? 'other'}`], ...(v.wiki ? { wiki: v.wiki } : {}) });
  }
  for (const i of D.places.instruments) {
    if (!i?.id || !i.name) continue;
    const id = `instrument-${slug(i.id)}`;
    const snd = i.synth ? synth(i.synth) : null;
    const facts = { Family: i.family ?? '' };
    if (i.inventor) facts.Inventor = plain(i.inventor);
    if (i.invented) facts.Invented = String(i.invented);
    add({ id, name: plain(i.name), cat: 'instrument', icon: '🎺', ...(okLonLat(i.at) ? { at: round4(i.at) } : {}),
      ...(i.invented && /^-?\d{1,4}$/.test(String(i.invented)) ? { date: String(i.invented) } : {}),
      text: cap(i.text || i.name, 420), ...(i.details ? { details: cap(i.details, 1800) } : {}), facts, tags: [`family-${i.family ?? 'other'}`],
      ...(snd ? { audio: `@${snd}` } : {}), ...(i.wiki ? { wiki: i.wiki } : {}) });
  }
  for (const t of D.learning.terms) {
    if (!t?.id || !t.term) continue;
    const id = `term-${slug(t.id)}`;
    const ex = (t.examples ?? []).map((e) => exampleSound(e)).find(Boolean);
    const exText = (t.examples ?? []).map((e) => { const w = e.synth ? null : resolveWork(e); return e.listen ? `${w ? `${cname(w.composer)}, ${w.name}: ` : ''}${plain(e.listen)}` : null; }).filter(Boolean).slice(0, 2);
    add({ id, name: plain(t.term), cat: 'term', icon: '📖', tags: [`kind-${t.kind ?? 'other'}`, `level-${t.level ?? 1}`],
      text: cap(t.text || t.short, 420), ...nonEmpty('details', cap([t.details, t.lang ? `Origin: ${t.lang}.` : '', exText.length ? `Listen: ${exText.join(' ')}` : ''].filter(Boolean).join(' '), 1800)),
      ...(ex ? { audio: ex } : {}), ...(t.aka?.length ? { aka: t.aka.map(plain).slice(0, 6) } : {}), facts: { Meaning: cap(t.short, 120) } });
  }
  for (const f of D.learning.forms) {
    if (!f?.id || !f.name) continue;
    const id = `form-${slug(f.id)}`;
    const ex = (f.examples ?? []).map((e) => exampleSound(e)).find(Boolean);
    add({ id, name: plain(f.name), cat: 'form', icon: '📐', tags: [`formkind-${f.kind ?? 'genre'}`, ...(f.peak ?? [])],
      ...(Number.isInteger(f.born) ? { date: String(f.born).padStart(4, '0') } : {}),
      text: cap(f.text || f.name, 420), ...(f.details ? { details: cap(f.details, 1800) } : {}), ...(ex ? { audio: ex } : {}),
      facts: { ...(f.born ? { Born: String(f.born) } : {}), ...(f.peak?.length ? { 'Peak': f.peak.map(eraName).join(', ') } : {}), ...(f.fading ? { Faded: String(f.fading) } : {}) } });
  }
  for (const k of D.learning.keys) {
    if (!k?.id || !k.name) continue;
    const id = `key-${slug(k.id)}`;
    const ex = (k.examples ?? []).map((e) => exampleSound(e)).find(Boolean);
    add({ id, name: plain(k.name), cat: 'key', icon: '🔑', tags: [/minor/i.test(k.name) ? 'minor-key' : 'major-key'],
      text: cap(`${k.name}: ${k.signature ?? ''}. Relative key: ${k.relative ?? '?'}. ${k.character ?? ''}`, 420),
      ...nonEmpty('details', cap([k.character, (k.examples ?? []).map((e) => resolveWork(e)).filter(Boolean).map((w) => `${cname(w.composer)}: ${w.name}`).join('; ')].filter(Boolean).join(' Famous works in it: '), 1800)),
      ...(ex ? { audio: ex } : {}), facts: { Signature: plain(k.signature ?? ''), Relative: plain(k.relative ?? ''), Parallel: plain(k.parallel ?? '') } });
  }

  log.push(`recordings: ${recById.size} used (${unverified} unverified), ${skipped} skipped`);
  return { media, items, places, itemIds, workById, clipOf, trackOf, resolveWork, exampleSound, synth, cname, best, recInfo,
    worksWithSound: works.filter((w) => w.recs.some(longEnough)), surname: (id) => surname(composerById.get(id)) };
}

export { fullCatalog };
