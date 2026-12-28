// Add-ons (v0.58.0): checks a pack against the format (format.ts) before it is installed, with each problem's place
// in the file ("quizzes[2].questions[5].wrong") so its author, or the model writing it, can fix it. Errors stop the
// install; warnings don't. The same checks run in Node (scripts/addons/check.mjs), so this file imports only format.ts.
import {
  FORMAT, LANGS, WORLD_IDS, FOLLOW_IDS, SPEED_IDS,
  type Pack, type Text, type MediaRef, type View, type Question, type Generate, type ItemQuery, type Condition, type Area,
} from './format';

export interface Issue { path: string; msg: string }
export interface Checked { ok: boolean; errors: Issue[]; warnings: Issue[]; counts: Record<string, number> }
/** What the checker can compare against: the countries the app knows (ISO alpha-3) and the files of the pack's zip. */
export interface CheckContext { countries?: Set<string>; files?: Set<string> }

const ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/;
const PACK_ID = /^[a-z0-9][a-z0-9-]{1,39}$/;
const VERSION = /^\d+(\.\d+){0,3}([-+][0-9A-Za-z.-]+)?$/;
const DATE = /^-?\d{1,6}(-\d{2}(-\d{2})?)?$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
// (Extensions of up to 7 letters: ".geojson".)
const FILE = /^[A-Za-z0-9_][A-Za-z0-9_./-]*\.[A-Za-z0-9]{2,7}$/;
const MEDIA_EXT = /\.(mp3|m4a|aac|ogg|oga|opus|wav|webm|flac|jpg|jpeg|png|webp|gif|svg|avif|json|geojson)$/i;
const ASKS = ['name', 'by', 'cat', 'era', 'country', 'year', 'where', 'order'];
const SHOWS = ['audio', 'img', 'name', 'text', 'quote'];
const HAS = ['audio', 'img', 'at', 'date', 'by', 'era', 'country', 'text', 'quote'];
/** The most a pack may hold (a phone keeps it all). */
const MAX = { items: 20000, places: 5000, list: 500, questions: 3000, steps: 300, stops: 200, points: 20000, cards: 3000, targets: 1000 };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const isObj = (x: unknown): x is Record<string, any> => !!x && typeof x === 'object' && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** The year of a date ("1685-03-21" → 1685.2, "-500" → -500), or null. */
export function yearOf(d: string | undefined): number | null {
  if (!d || !DATE.test(d)) return null;
  const neg = d.startsWith('-');
  const [y, m, day] = (neg ? d.slice(1) : d).split('-').map(Number);
  const year = neg ? -y : y;
  return year + ((m ? m - 1 : 0) + (day ? (day - 1) / 31 : 0)) / 12;
}

/** Checks a pack (already parsed from JSON). */
export function checkPack(raw: unknown, ctx: CheckContext = {}): Checked {
  const errors: Issue[] = [], warnings: Issue[] = [];
  const err = (path: string, msg: string) => { if (errors.length < 200) errors.push({ path, msg }); };
  const warn = (path: string, msg: string) => { if (warnings.length < 200) warnings.push({ path, msg }); };
  const counts: Record<string, number> = {};
  if (!isObj(raw)) { err('', 'A pack is a JSON object ({ … }).'); return { ok: false, errors, warnings, counts }; }
  const p = raw as unknown as Pack;

  // ---- small checks
  const text = (x: unknown, path: string, required = true): boolean => {
    if (x == null) { if (required) err(path, 'Missing text.'); return !required; }
    if (typeof x === 'string') { if (!x.trim()) err(path, 'Empty text.'); return !!x.trim(); }
    if (!isObj(x)) { err(path, 'A text is a string or {"en": "…", "es": "…"}.'); return false; }
    const keys = Object.keys(x);
    const known = keys.filter((k) => (LANGS as readonly string[]).includes(k));
    for (const k of keys) if (!known.includes(k)) warn(`${path}.${k}`, `Unknown language "${k}" (the app speaks ${LANGS.join(', ')}).`);
    if (!known.length) { err(path, 'A text needs at least one language (en, es, pt, fr or de).'); return false; }
    for (const k of known) if (typeof x[k] !== 'string' || !(x[k] as string).trim()) err(`${path}.${k}`, 'Empty or not a string.');
    if (!known.includes('en')) warn(path, 'No English text: readers of other languages see the first one given.');
    for (const l of claimed) if (!known.includes(l)) { const m = (missingLang[l] ??= { n: 0, first: path }); m.n++; }
    return true;
  };
  // The languages the pack says it has: a text without one of them is counted (one warning per language, at the end).
  const claimed = Array.isArray(p.languages) ? p.languages.filter((l) => (LANGS as readonly string[]).includes(l)) : [];
  const missingLang: Record<string, { n: number; first: string }> = {};
  const textList = (x: unknown, path: string, min: number, max: number) => {
    if (!Array.isArray(x)) { err(path, `A list of ${min} to ${max} texts.`); return; }
    if (x.length < min || x.length > max) err(path, `Needs ${min} to ${max} texts (has ${x.length}).`);
    x.forEach((t, i) => text(t, `${path}[${i}]`));
  };
  const lonLat = (x: unknown, path: string): boolean => {
    if (!Array.isArray(x) || x.length !== 2 || !isNum(x[0]) || !isNum(x[1])) { err(path, 'A point is [longitude, latitude], two numbers.'); return false; }
    if (Math.abs(x[0]) > 180 || Math.abs(x[1]) > 90) { err(path, `Out of range: longitude −180…180, latitude −90…90 (got [${x[0]}, ${x[1]}]). Is it [latitude, longitude]?`); return false; }
    return true;
  };
  const world = (x: unknown, path: string) => { if (x != null && !(WORLD_IDS as readonly string[]).includes(x as string)) err(path, `Unknown world "${String(x)}" (one of ${WORLD_IDS.join(', ')}).`); };
  const country = (x: unknown, path: string) => {
    if (typeof x !== 'string' || !/^[A-Z]{3}$/.test(x)) { err(path, `A country is its ISO 3166-1 alpha-3 code in capitals ("AUT"), got ${JSON.stringify(x)}.`); return; }
    if (ctx.countries && !ctx.countries.has(x)) err(path, `Unknown country code "${x}".`);
  };
  const date = (x: unknown, path: string, required = false) => {
    if (x == null) { if (required) err(path, 'Missing date.'); return; }
    if (typeof x !== 'string' || !DATE.test(x)) err(path, `A date is "YYYY", "YYYY-MM" or "YYYY-MM-DD" ("-500" for 500 BC), got ${JSON.stringify(x)}.`);
  };
  const color = (x: unknown, path: string) => { if (x != null && (typeof x !== 'string' || !HEX.test(x))) err(path, `A colour is "#rrggbb", got ${JSON.stringify(x)}.`); };
  const num = (x: unknown, path: string, min: number, max: number, int = false) => {
    if (x == null) return;
    if (!isNum(x) || x < min || x > max || (int && !Number.isInteger(x))) err(path, `A${int ? 'n integer' : ' number'} from ${min} to ${max}, got ${JSON.stringify(x)}.`);
  };
  const media = p.media && isObj(p.media) ? p.media : {};
  const mediaRef = (x: unknown, path: string, kind?: 'audio' | 'img') => {
    if (x == null) return;
    let src: unknown = x;
    if (isObj(x)) {
      src = x.src;
      if (x.alt != null) text(x.alt, `${path}.alt`);
      if (x.title != null) text(x.title, `${path}.title`);
      num(x.start, `${path}.start`, 0, 36000); num(x.end, `${path}.end`, 0, 36000);
      for (const k of ['by', 'license', 'page']) if (x[k] != null && typeof x[k] !== 'string') err(`${path}.${k}`, 'A string.');
    }
    if (typeof src !== 'string' || !src) { err(path, 'A media file is a string ("media/x.mp3", "https://…", "commons:File.ogg", "@name") or {"src": …}.'); return; }
    if (src.startsWith('@')) { if (!(src.slice(1) in media)) err(path, `No media "${src.slice(1)}" in the pack's "media" table.`); return; }
    if (src.startsWith('https://')) return;
    if (src.startsWith('http://')) { err(path, 'Use https:// addresses (phones refuse http://).'); return; }
    if (src.startsWith('commons:')) { if (src.length < 12 || !/\.[A-Za-z0-9]{2,5}$/.test(src)) err(path, 'commons: needs the file name with its extension ("commons:Bach.jpg").'); return; }
    if (src.startsWith('data:')) { if (src.length > 3_000_000) warn(path, 'A large data: file; put it in a .zip instead.'); return; }
    if (!FILE.test(src) || src.includes('..')) { err(path, `Not a file path or address: ${JSON.stringify(src)}.`); return; }
    if (!MEDIA_EXT.test(src)) warn(path, `Unusual file type: ${src}.`);
    if (kind === 'audio' && /\.(jpg|jpeg|png|webp|gif|svg|avif)$/i.test(src)) err(path, 'A picture where a sound is expected.');
    if (kind === 'img' && /\.(mp3|m4a|aac|ogg|oga|opus|wav|webm|flac)$/i.test(src)) err(path, 'A sound where a picture is expected.');
    if (ctx.files && !ctx.files.has(src)) err(path, `The zip has no file "${src}".`);
    else if (!ctx.files) warn(path, `"${src}" must be in the pack's .zip, next to addon.json.`);
  };
  /** A list of objects with unique ids. */
  const list = (key: string, max: number): Record<string, unknown>[] => {
    const v = (p as unknown as Record<string, unknown>)[key];
    if (v == null) return [];
    if (!Array.isArray(v)) { err(key, 'A list ([ … ]).'); return []; }
    if (v.length > max) err(key, `At most ${max} (has ${v.length}).`);
    const seen = new Set<string>();
    v.forEach((x, i) => {
      if (!isObj(x)) { err(`${key}[${i}]`, 'An object ({ … }).'); return; }
      const id = x.id;
      if (typeof id !== 'string' || !ID.test(id)) err(`${key}[${i}].id`, `An id of letters, digits, - _ . (got ${JSON.stringify(id)}).`);
      else if (seen.has(id)) err(`${key}[${i}].id`, `Id "${id}" is used twice.`);
      else seen.add(id);
    });
    counts[key] = v.length;
    return v.filter(isObj);
  };
  const ids = (l: Record<string, unknown>[]) => new Set(l.map((x) => x.id as string));

  // ---- the pack's head
  if (p.mundora == null) err('mundora', 'Missing "mundora": 1 (the format version).');
  else if (!isNum(p.mundora) || p.mundora < 1) err('mundora', 'The format version is a number: 1.');
  else if (p.mundora > FORMAT) err('mundora', `Written for format ${p.mundora}; this Mundora reads format ${FORMAT}. Update Mundora.`);
  if (typeof p.id !== 'string' || !PACK_ID.test(p.id)) err('id', `The pack's id is 2 to 40 lower-case letters, digits and dashes ("classical-music"), got ${JSON.stringify(p.id)}.`);
  if (typeof p.version !== 'string' || !VERSION.test(p.version)) err('version', `A version like "1.0.0", got ${JSON.stringify(p.version)}.`);
  text(p.name, 'name');
  if (p.description != null) text(p.description, 'description');
  for (const k of ['author', 'license', 'icon'] as const) if (p[k] != null && typeof p[k] !== 'string') err(k, 'A string.');
  for (const k of ['homepage', 'update'] as const) if (p[k] != null && (typeof p[k] !== 'string' || !(p[k] as string).startsWith('https://'))) err(k, 'An https:// address.');
  color(p.color, 'color');
  if (p.languages != null) {
    if (!Array.isArray(p.languages) || !p.languages.length) err('languages', 'A list of language codes (["en", "es"]).');
    else p.languages.forEach((l, i) => { if (!(LANGS as readonly string[]).includes(l)) err(`languages[${i}]`, `Unknown language "${String(l)}".`); });
  }
  if (p.media != null) {
    if (!isObj(p.media)) err('media', 'An object of named media ({"aria": {"src": …}}).');
    else for (const [k, v] of Object.entries(p.media)) {
      if (typeof v === 'string' && v.startsWith('@')) err(`media.${k}`, 'A media entry cannot point to another one.');
      else mediaRef(v, `media.${k}`);
    }
  }

  // ---- shared lists
  const cats = list('categories', MAX.list);
  cats.forEach((c, i) => { text(c.name, `categories[${i}].name`); color(c.color, `categories[${i}].color`); });
  const catIds = ids(cats);
  const eras = list('eras', MAX.list);
  eras.forEach((e, i) => {
    text(e.name, `eras[${i}].name`); color(e.color, `eras[${i}].color`);
    if (!isNum(e.start) || !isNum(e.end) || (e.start as number) >= (e.end as number)) err(`eras[${i}]`, 'An era needs "start" and "end" years, start before end.');
    if (e.text != null) text(e.text, `eras[${i}].text`);
  });
  const eraIds = ids(eras);
  const places = list('places', MAX.places);
  places.forEach((x, i) => {
    text(x.name, `places[${i}].name`); lonLat(x.at, `places[${i}].at`); world(x.world, `places[${i}].world`);
    num(x.zoom, `places[${i}].zoom`, 0.5, 400); if (x.text != null) text(x.text, `places[${i}].text`); mediaRef(x.img, `places[${i}].img`, 'img');
  });
  const placeIds = ids(places);
  const place = (x: unknown, path: string) => { if (x != null && (typeof x !== 'string' || !placeIds.has(x))) err(path, `No place "${String(x)}" in "places".`); };
  const items = list('items', MAX.items);
  const itemIds = ids(items);
  const item = (x: unknown, path: string) => { if (x != null && (typeof x !== 'string' || !itemIds.has(x))) err(path, `No item "${String(x)}" in "items".`); };
  items.forEach((x, i) => {
    const at = `items[${i}]`;
    text(x.name, `${at}.name`);
    if (x.cat != null && !catIds.has(x.cat as string)) warn(`${at}.cat`, `No category "${String(x.cat)}" in "categories".`);
    if (x.era != null && !eraIds.has(x.era as string)) err(`${at}.era`, `No era "${String(x.era)}" in "eras".`);
    if (x.tags != null && (!Array.isArray(x.tags) || x.tags.some((t) => typeof t !== 'string'))) err(`${at}.tags`, 'A list of words.');
    if (x.at != null) lonLat(x.at, `${at}.at`);
    place(x.place, `${at}.place`); world(x.world, `${at}.world`);
    if (x.country != null) country(x.country, `${at}.country`);
    date(x.date, `${at}.date`); date(x.end, `${at}.end`);
    if (x.by != null && typeof x.by !== 'string') err(`${at}.by`, 'An item id or a name.');
    for (const k of ['text', 'details', 'quote', 'wiki']) if (x[k] != null) text(x[k], `${at}.${k}`);
    mediaRef(x.img, `${at}.img`, 'img'); mediaRef(x.audio, `${at}.audio`, 'audio');
    if (x.link != null && (typeof x.link !== 'string' || !x.link.startsWith('https://'))) err(`${at}.link`, 'An https:// address.');
    if (x.facts != null && (!isObj(x.facts) || Object.values(x.facts).some((v) => typeof v !== 'string' && !isNum(v)))) err(`${at}.facts`, 'An object of facts: {"Symphonies": 9}.');
    if (x.aka != null && (!Array.isArray(x.aka) || x.aka.some((t) => typeof t !== 'string'))) err(`${at}.aka`, 'A list of names.');
  });
  const itemOf = new Map(items.map((x) => [x.id as string, x]));

  /** Items a query picks (to warn when too few). */
  const pick = (q: ItemQuery | undefined, path: string): Record<string, unknown>[] => {
    if (q == null) return items;
    if (!isObj(q)) { err(path, 'An item query: {"cat": …, "tags": […], "era": …, "has": […]}.'); return []; }
    const asList = (v: unknown) => (v == null ? null : Array.isArray(v) ? v as string[] : [v as string]);
    const cat = asList(q.cat), era = asList(q.era);
    cat?.forEach((c) => { if (!catIds.has(c)) err(`${path}.cat`, `No category "${c}".`); });
    era?.forEach((e) => { if (!eraIds.has(e)) err(`${path}.era`, `No era "${e}".`); });
    q.ids?.forEach((id, k) => item(id, `${path}.ids[${k}]`));
    q.has?.forEach((h, k) => { if (!HAS.includes(h)) err(`${path}.has[${k}]`, `One of ${HAS.join(', ')}.`); });
    return items.filter((x) => (!cat || cat.includes(x.cat as string)) && (!era || era.includes(x.era as string) || era.some((e) => inEra(x, e)))
      && (!q.tags || q.tags.every((t) => (x.tags as string[] | undefined)?.includes(t))) && (!q.ids || q.ids.includes(x.id as string))
      && (!q.has || q.has.every((h) => (h === 'at' ? x.at != null || x.place != null : x[h] != null))));
  };
  const inEra = (x: Record<string, unknown>, e: string) => {
    const era = eras.find((r) => r.id === e), y = yearOf(x.date as string);
    return !!era && y != null && y >= (era.start as number) && y < (era.end as number);
  };
  const generate = (g: Generate, path: string, where?: string) => {
    if (!isObj(g)) { err(path, 'An object: {"ask": …, "from": …}.'); return; }
    const ask = g.ask as string;
    if (typeof ask !== 'string' || !(ASKS.includes(ask) || /^fact:.+/.test(ask))) { err(`${path}.ask`, `One of ${ASKS.join(', ')}, or "fact:<key>".`); return; }
    if (g.show != null && !SHOWS.includes(g.show)) err(`${path}.show`, `One of ${SHOWS.join(', ')}.`);
    if (g.prompt != null) text(g.prompt, `${path}.prompt`);
    if (g.label != null) text(g.label, `${path}.label`);
    num(g.count, `${path}.count`, 1, 100, true); num(g.km, `${path}.km`, 1, 20000);
    const pool = pick(g.from, `${path}.from`);
    const need = ask === 'order' ? 4 : ask === 'where' ? 1 : 2;
    const fits = pool.filter((x) => {
      if (ask === 'by') return x.by != null;
      if (ask === 'cat') return x.cat != null;
      if (ask === 'era') return x.era != null || eras.some((e) => inEra(x, e.id as string));
      if (ask === 'country') return x.country != null;
      if (ask === 'year' || ask === 'order') return yearOf(x.date as string) != null;
      if (ask === 'where') return x.at != null || x.place != null;
      if (ask.startsWith('fact:')) return isNum((x.facts as Record<string, unknown> | undefined)?.[ask.slice(5)]);
      return true;
    });
    if (g.show === 'audio' && !fits.some((x) => x.audio)) err(`${path}.show`, 'None of these items has "audio".');
    if (g.show === 'img' && !fits.some((x) => x.img)) err(`${path}.show`, 'None of these items has "img".');
    if (fits.length < need) err(path, `Only ${fits.length} item(s) fit "${ask}"${where ? ` in ${where}` : ''}: it needs at least ${need}.`);
    else if (ask === 'name' && fits.length < 4) warn(path, `Only ${fits.length} items fit: questions will have fewer than four choices.`);
    if (['by', 'cat', 'era', 'country'].includes(ask)) {
      const answers = new Set(fits.map((x) => (ask === 'era' ? x.era ?? eras.find((e) => inEra(x, e.id as string))?.id : x[ask]) as string));
      if (answers.size < 2) err(path, `All these items have the same "${ask}": nothing to choose between.`);
      else if (answers.size < 4) warn(path, `Only ${answers.size} different answers for "${ask}": questions will have fewer than four choices.`);
    }
  };
  const view = (v: View | undefined, path: string) => {
    if (v == null) return;
    if (!isObj(v)) { err(path, 'A view is an object.'); return; }
    world(v.world, `${path}.world`);
    if (v.at != null) lonLat(v.at, `${path}.at`);
    num(v.zoom, `${path}.zoom`, 0.5, 400); place(v.place, `${path}.place`);
    if (v.map != null && v.map !== 'photo' && v.map !== 'elev') err(`${path}.map`, '"photo" or "elev".');
    if (v.filters != null && (!Array.isArray(v.filters) || v.filters.some((f) => typeof f !== 'string'))) err(`${path}.filters`, 'A list of filter ids.');
    v.highlight?.forEach((c, k) => country(c, `${path}.highlight[${k}]`));
    color(v.color, `${path}.color`);
    v.pins?.forEach((x, k) => { if (typeof x === 'string') place(x, `${path}.pins[${k}]`); else if (isObj(x)) { lonLat(x.at, `${path}.pins[${k}].at`); if (x.label != null) text(x.label, `${path}.pins[${k}].label`); } else err(`${path}.pins[${k}]`, 'A place id or {"at": [lon, lat], "label": …}.'); });
    if (v.route != null) {
      if (!Array.isArray(v.route) || v.route.length < 2) err(`${path}.route`, 'At least two points or places.');
      else v.route.forEach((x, k) => (typeof x === 'string' ? place(x, `${path}.route[${k}]`) : lonLat(x, `${path}.route[${k}]`)));
    }
    const modes = ['solar', 'space', 'sky', 'galaxy'].filter((k) => (v as Record<string, unknown>)[k] != null);
    if (modes.length > 1) err(path, `One of solar, space, sky or galaxy per view (has ${modes.join(', ')}).`);
    if (v.solar != null) {
      if (!isObj(v.solar)) err(`${path}.solar`, 'An object.');
      else { date(v.solar.date, `${path}.solar.date`); num(v.solar.speed, `${path}.solar.speed`, 0, 100000); if (v.solar.scale != null && !['inner', 'planets', 'outer'].includes(v.solar.scale)) err(`${path}.solar.scale`, '"inner", "planets" or "outer".'); }
    }
    if (v.space != null) {
      const s = v.space;
      if (!isObj(s)) err(`${path}.space`, 'An object.');
      else {
        world(s.body, `${path}.space.body`);
        if (s.follow != null && !(FOLLOW_IDS as readonly string[]).includes(s.follow)) err(`${path}.space.follow`, `One of ${FOLLOW_IDS.join(', ')}.`);
        if (s.lock != null && !['free', 'orbit', 'planet', 'sun', 'ride'].includes(s.lock)) err(`${path}.space.lock`, 'One of free, orbit, planet, sun, ride.');
        if (s.speed != null && !(SPEED_IDS as readonly string[]).includes(s.speed)) err(`${path}.space.speed`, `One of ${SPEED_IDS.join(', ')}.`);
        num(s.zoom, `${path}.space.zoom`, 0.01, 40);
      }
    }
    if (v.sky != null) {
      const s = v.sky;
      if (!isObj(s)) err(`${path}.sky`, 'An object.');
      else {
        if (s.place != null) lonLat(s.place, `${path}.sky.place`);
        if (s.time != null && (typeof s.time !== 'string' || Number.isNaN(Date.parse(s.time)))) err(`${path}.sky.time`, 'An ISO date-time ("1610-01-07T22:00:00Z").');
        num(s.fov, `${path}.sky.fov`, 1, 180); num(s.ra, `${path}.sky.ra`, 0, 360); num(s.dec, `${path}.sky.dec`, -90, 90);
        if (s.frame != null && s.frame !== 'horizon' && s.frame !== 'celestial') err(`${path}.sky.frame`, '"horizon" or "celestial".');
      }
    }
    if (v.galaxy != null && typeof v.galaxy !== 'string') err(`${path}.galaxy`, 'A scale or an object id.');
    if (v.story != null) {
      if (!isObj(v.story) || typeof v.story.id !== 'string') err(`${path}.story`, '{"id": "<story id>", "step": 1}.');
      else { storyRefs.push([v.story.id, `${path}.story.id`]); num(v.story.step, `${path}.story.step`, 1, MAX.steps, true); }
    }
  };
  const storyRefs: [string, string][] = [];

  // ---- quizzes
  const question = (q: Question, path: string, quizWorld: unknown) => {
    if (!isObj(q)) { err(path, 'A question is an object.'); return; }
    text(q.q, `${path}.q`);
    mediaRef(q.img, `${path}.img`, 'img'); mediaRef(q.audio, `${path}.audio`, 'audio');
    view(q.view, `${path}.view`); view(q.after, `${path}.after`);
    if (q.note != null) text(q.note, `${path}.note`);
    item(q.item, `${path}.item`);
    const type = q.type ?? 'choice';
    if (type === 'choice') {
      const c = q as { answer?: unknown; wrong?: unknown };
      text(c.answer, `${path}.answer`); textList(c.wrong, `${path}.wrong`, 1, 5);
    } else if (type === 'truefalse') {
      if (typeof (q as { answer?: unknown }).answer !== 'boolean') err(`${path}.answer`, 'true or false.');
    } else if (type === 'tap') {
      const t = q as { at?: unknown; place?: unknown; country?: unknown; km?: unknown; world?: unknown };
      if (t.at == null && t.place == null && t.country == null) err(path, 'A tap question needs "at", "place" or "country".');
      if (t.at != null) lonLat(t.at, `${path}.at`);
      place(t.place, `${path}.place`);
      world(t.world, `${path}.world`);
      if (t.country != null) { country(t.country, `${path}.country`); if ((t.world ?? quizWorld ?? 'earth') !== 'earth') err(`${path}.country`, 'Countries are on the Earth.'); }
      num(t.km, `${path}.km`, 1, 20000);
    } else if (type === 'year') {
      const y = q as { year?: unknown; options?: unknown };
      if (!isNum(y.year) || !Number.isInteger(y.year)) err(`${path}.year`, 'An integer year (negative for BC).');
      if (y.options != null && (!Array.isArray(y.options) || y.options.length < 2 || y.options.length > 6 || !y.options.includes(y.year))) err(`${path}.options`, '2 to 6 years, the right one among them.');
    } else if (type === 'order') {
      const o = q as { things?: unknown; low?: unknown; high?: unknown };
      if (!Array.isArray(o.things) || o.things.length < 3 || o.things.length > 6) err(`${path}.things`, '3 to 6 things to put in order.');
      else {
        o.things.forEach((t, k) => { if (!isObj(t)) { err(`${path}.things[${k}]`, '{"text": …, "value": …}.'); return; } text(t.text, `${path}.things[${k}].text`); if (!isNum(t.value)) err(`${path}.things[${k}].value`, 'A number (a year, a size…).'); mediaRef(t.img, `${path}.things[${k}].img`, 'img'); });
        const vals = o.things.map((t) => (isObj(t) ? t.value : null));
        if (new Set(vals).size !== vals.length) err(`${path}.things`, 'Two things have the same value: the order would be unclear.');
      }
      if (o.low != null) text(o.low, `${path}.low`);
      if (o.high != null) text(o.high, `${path}.high`);
    } else if (type === 'listen') {
      const l = q as { answer?: unknown; wrong?: unknown };
      const choice = (c: unknown, cp: string) => {
        if (!isObj(c)) { err(cp, 'A sound to pick: {"text": …, "audio": …}.'); return; }
        text(c.text, `${cp}.text`); if (c.audio == null) err(`${cp}.audio`, 'Missing audio.'); else mediaRef(c.audio, `${cp}.audio`, 'audio');
      };
      choice(l.answer, `${path}.answer`);
      if (!Array.isArray(l.wrong) || l.wrong.length < 1 || l.wrong.length > 3) err(`${path}.wrong`, 'Needs 1 to 3 other sounds.');
      else {
        l.wrong.forEach((c, k) => choice(c, `${path}.wrong[${k}]`));
        // The answers are told apart by their words: two alike would be one answer.
        const said = [l.answer, ...l.wrong].filter(isObj).map((c) => JSON.stringify(c.text));
        if (new Set(said).size < said.length) err(`${path}.wrong`, 'Each sound needs its own words: two sounds have the same.');
      }
    } else if (type === 'clues') {
      const c = q as { clues?: unknown; answer?: unknown; wrong?: unknown; route?: unknown; world?: unknown };
      text(c.answer, `${path}.answer`); textList(c.wrong, `${path}.wrong`, 1, 5);
      if (c.route != null && typeof c.route !== 'boolean') err(`${path}.route`, 'true or false.');
      world(c.world, `${path}.world`);
      if (!Array.isArray(c.clues) || c.clues.length < 2 || c.clues.length > 10) err(`${path}.clues`, '2 to 10 clues, shown one at a time.');
      else c.clues.forEach((k, i) => {
        const kp = `${path}.clues[${i}]`;
        if (!isObj(k)) { err(kp, 'A clue: {"text": …, "at": [lon, lat]}.'); return; }
        if (k.text == null && k.at == null && k.place == null && k.img == null && k.audio == null) err(kp, 'A clue needs "text", "at", "place", "img" or "audio".');
        if (k.text != null) text(k.text, `${kp}.text`);
        if (k.label != null) text(k.label, `${kp}.label`);
        if (k.at != null) lonLat(k.at, `${kp}.at`);
        place(k.place, `${kp}.place`);
        mediaRef(k.img, `${kp}.img`, 'img'); mediaRef(k.audio, `${kp}.audio`, 'audio');
      });
    } else err(`${path}.type`, `Unknown question type "${String(type)}" (choice, truefalse, tap, year, order, listen or clues).`);
  };
  const playlist = (m: unknown, path: string) => { if (m == null) return; if (Array.isArray(m)) m.forEach((x, k) => mediaRef(x, `${path}[${k}]`, 'audio')); else mediaRef(m, path, 'audio'); };
  /** Music and a group (v0.59.0), on quizzes, dailies, fills and decks (tours and stories: a group). */
  const extras = (x: Record<string, unknown>, at: string, music = true) => {
    if (x.group != null) text(x.group, `${at}.group`);
    if (!music) return;
    playlist(x.music, `${at}.music`); num(x.volume, `${at}.volume`, 0, 1);
  };
  const quizzes = list('quizzes', MAX.list);
  quizzes.forEach((z, i) => {
    const at = `quizzes[${i}]`;
    text(z.name, `${at}.name`); if (z.desc != null) text(z.desc, `${at}.desc`);
    extras(z, at);
    num(z.count, `${at}.count`, 1, 100, true); world(z.world, `${at}.world`);
    if (z.order != null && z.order !== 'shuffle' && z.order !== 'given') err(`${at}.order`, '"shuffle" or "given".');
    const qs = z.questions, gs = z.generate;
    if (qs != null && !Array.isArray(qs)) err(`${at}.questions`, 'A list of questions.');
    if (gs != null && !Array.isArray(gs)) err(`${at}.generate`, 'A list of generators.');
    const nq = Array.isArray(qs) ? qs.length : 0, ng = Array.isArray(gs) ? gs.length : 0;
    if (!nq && !ng) err(at, 'A quiz needs "questions" or "generate".');
    if (nq > MAX.questions) err(`${at}.questions`, `At most ${MAX.questions}.`);
    if (Array.isArray(qs)) qs.forEach((q, k) => question(q as Question, `${at}.questions[${k}]`, z.world));
    if (Array.isArray(gs)) gs.forEach((g, k) => generate(g as Generate, `${at}.generate[${k}]`, `quiz "${String(z.id)}"`));
    counts.questions = (counts.questions ?? 0) + nq;
  });
  const quizIds = ids(quizzes);

  // ---- fills and decks
  const fills = list('fills', MAX.list);
  fills.forEach((f, i) => {
    const at = `fills[${i}]`;
    text(f.name, `${at}.name`); if (f.desc != null) text(f.desc, `${at}.desc`); if (f.prompt != null) text(f.prompt, `${at}.prompt`);
    extras(f, at);
    if (!Array.isArray(f.targets) || !f.targets.length) { err(`${at}.targets`, 'A list of countries to find.'); return; }
    if (f.targets.length > MAX.targets) err(`${at}.targets`, `At most ${MAX.targets}.`);
    f.targets.forEach((t, k) => {
      const tp = `${at}.targets[${k}]`;
      if (!isObj(t)) { err(tp, 'An object.'); return; }
      country(t.country, `${tp}.country`);
      if (t.name == null && t.item == null) err(tp, 'Needs "name" (what is asked) or "item".');
      if (t.name != null) text(t.name, `${tp}.name`);
      item(t.item, `${tp}.item`);
      mediaRef(t.img, `${tp}.img`, 'img'); mediaRef(t.audio, `${tp}.audio`, 'audio');
      if (t.clues != null) textList(t.clues, `${tp}.clues`, 1, 6);
      if (t.note != null) text(t.note, `${tp}.note`);
    });
  });
  const fillIds = ids(fills);
  const decks = list('decks', MAX.list);
  decks.forEach((d, i) => {
    const at = `decks[${i}]`;
    text(d.name, `${at}.name`); if (d.desc != null) text(d.desc, `${at}.desc`);
    extras(d, at);
    const cards = d.cards;
    if (cards == null && d.generate == null) { err(at, 'A deck needs "cards" or "generate".'); return; }
    if (cards != null) {
      if (!Array.isArray(cards)) { err(`${at}.cards`, 'A list of cards.'); return; }
      if (cards.length > MAX.cards) err(`${at}.cards`, `At most ${MAX.cards}.`);
      const seen = new Set<string>();
      cards.forEach((c, k) => {
        const cp = `${at}.cards[${k}]`;
        if (!isObj(c)) { err(cp, 'An object.'); return; }
        if (typeof c.id !== 'string' || !ID.test(c.id)) err(`${cp}.id`, 'An id.'); else if (seen.has(c.id)) err(`${cp}.id`, `Id "${c.id}" is used twice.`); else seen.add(c.id);
        text(c.q, `${cp}.q`); text(c.answer, `${cp}.answer`);
        if (c.wrong != null) textList(c.wrong, `${cp}.wrong`, 1, 5);
        mediaRef(c.img, `${cp}.img`, 'img'); mediaRef(c.audio, `${cp}.audio`, 'audio');
        if (c.country != null) country(c.country, `${cp}.country`);
        if (c.aka != null && (!Array.isArray(c.aka) || c.aka.some((x) => typeof x !== 'string'))) err(`${cp}.aka`, 'A list of names.');
        if (c.note != null) text(c.note, `${cp}.note`);
      });
      const answers = new Set(cards.filter(isObj).map((c) => JSON.stringify(c.answer)));
      if (cards.some((c) => isObj(c) && c.wrong == null) && answers.size < 4) err(`${at}.cards`, 'Cards without "wrong" answers need at least four different answers in the deck.');
      counts.cards = (counts.cards ?? 0) + cards.length;
    }
    if (d.generate != null) {
      const g = d.generate as Record<string, unknown>;
      if (!isObj(g) || !['name', 'by', 'country', 'era'].includes(g.ask as string)) err(`${at}.generate.ask`, 'One of name, by, country, era.');
      else generate(g as unknown as Generate, `${at}.generate`, `deck "${String(d.id)}"`);
    }
  });
  const deckIds = ids(decks);

  // ---- tours and stories
  const tours = list('tours', MAX.list);
  tours.forEach((t, i) => {
    const at = `tours[${i}]`;
    text(t.name, `${at}.name`); if (t.desc != null) text(t.desc, `${at}.desc`);
    extras(t, at, false);
    playlist(t.music, `${at}.music`); num(t.volume, `${at}.volume`, 0, 1);
    if (t.quiz != null && (typeof t.quiz !== 'string' || !quizIds.has(t.quiz))) err(`${at}.quiz`, `No quiz "${String(t.quiz)}" in "quizzes".`);
    if (!Array.isArray(t.stops) || !t.stops.length) { err(`${at}.stops`, 'A list of stops.'); return; }
    if (t.stops.length > MAX.stops) err(`${at}.stops`, `At most ${MAX.stops}.`);
    t.stops.forEach((s, k) => {
      const sp = `${at}.stops[${k}]`;
      if (!isObj(s)) { err(sp, 'An object.'); return; }
      text(s.title, `${sp}.title`); text(s.text, `${sp}.text`);
      if (s.caption != null) text(s.caption, `${sp}.caption`);
      mediaRef(s.img, `${sp}.img`, 'img'); mediaRef(s.sound, `${sp}.sound`, 'audio');
      if (s.music !== null) playlist(s.music, `${sp}.music`);
      num(s.seconds, `${sp}.seconds`, 2, 600); item(s.item, `${sp}.item`);
      view(s as View, sp);
      if (s.at == null && s.place == null && s.solar == null && s.space == null && s.sky == null && s.galaxy == null && s.story == null && s.world == null && s.highlight == null && s.pins == null) warn(sp, 'This stop does not move the map (no at, place, world, highlight, pins, solar, space, sky, galaxy or story).');
    });
  });
  const tourIds = ids(tours);
  const stories = list('stories', MAX.list);
  const area = (a: Area, path: string) => {
    if (typeof a === 'string') { country(a, path); return; }
    if (Array.isArray(a)) { if (!a.length) err(path, 'An empty list.'); a.forEach((x, k) => area(x as Area, `${path}[${k}]`)); return; }
    if (!isObj(a)) { err(path, 'An area: a country code, a list, or {"countries"|"geojson"|"circle"|"poly": …}.'); return; }
    const keys = Object.keys(a).filter((k) => ['countries', 'geojson', 'circle', 'poly'].includes(k));
    if (!keys.length) err(path, 'An area shape needs countries, geojson, circle or poly.');
    a.countries?.forEach((c, k) => country(c, `${path}.countries[${k}]`));
    if (a.circle != null) { if (!isObj(a.circle)) err(`${path}.circle`, '{"at": [lon, lat], "km": 200}.'); else { lonLat(a.circle.at, `${path}.circle.at`); num(a.circle.km, `${path}.circle.km`, 1, 20000); if (a.circle.km == null) err(`${path}.circle.km`, 'Missing km.'); } }
    if (a.poly != null) { if (!Array.isArray(a.poly) || a.poly.length < 3) err(`${path}.poly`, 'At least three [lon, lat] corners.'); else a.poly.forEach((x, k) => lonLat(x, `${path}.poly[${k}]`)); }
    if (a.geojson != null) {
      if (typeof a.geojson === 'string') mediaRef(a.geojson, `${path}.geojson`);
      else if (!isObj(a.geojson) || typeof a.geojson.type !== 'string') err(`${path}.geojson`, 'GeoJSON (a geometry, Feature or FeatureCollection) or a file of the pack.');
    }
  };
  stories.forEach((s, i) => {
    const at = `stories[${i}]`;
    text(s.name, `${at}.name`); if (s.summary != null) text(s.summary, `${at}.summary`);
    extras(s, at, false);
    date(s.start, `${at}.start`, true); date(s.end, `${at}.end`, true);
    if (s.at != null) lonLat(s.at, `${at}.at`); num(s.zoom, `${at}.zoom`, 0.5, 400); world(s.world, `${at}.world`);
    if (s.trail != null && typeof s.trail !== 'boolean') err(`${at}.trail`, 'true or false.');
    const sides = Array.isArray(s.sides) ? s.sides.filter(isObj) : [];
    if (s.sides != null && !Array.isArray(s.sides)) err(`${at}.sides`, 'A list of sides.');
    const sideIds = new Set<string>();
    sides.forEach((d, k) => { if (typeof d.id !== 'string' || !ID.test(d.id)) err(`${at}.sides[${k}].id`, 'An id.'); else sideIds.add(d.id); text(d.name, `${at}.sides[${k}].name`); color(d.color, `${at}.sides[${k}].color`); if (d.color == null) err(`${at}.sides[${k}].color`, 'Missing colour.'); });
    if (!Array.isArray(s.steps) || !s.steps.length) { err(`${at}.steps`, 'A list of steps.'); return; }
    if (s.steps.length > MAX.steps) err(`${at}.steps`, `At most ${MAX.steps}.`);
    let last = -Infinity;
    s.steps.forEach((st, k) => {
      const sp = `${at}.steps[${k}]`;
      if (!isObj(st)) { err(sp, 'An object.'); return; }
      date(st.date, `${sp}.date`, true);
      const y = yearOf(st.date as string);
      if (y != null) { if (y < last) warn(`${sp}.date`, 'Earlier than the step before.'); last = y; }
      text(st.title, `${sp}.title`); text(st.text, `${sp}.text`); if (st.details != null) text(st.details, `${sp}.details`);
      if (st.at != null) lonLat(st.at, `${sp}.at`); num(st.zoom, `${sp}.zoom`, 0.5, 400); place(st.place, `${sp}.place`); world(st.world, `${sp}.world`);
      if (st.areas != null) {
        if (!isObj(st.areas)) err(`${sp}.areas`, 'An object: {"<side id>": area}.');
        else for (const [side, a] of Object.entries(st.areas)) {
          if (!sideIds.has(side)) err(`${sp}.areas.${side}`, `No side "${side}" in the story's "sides".`);
          if (a !== null) area(a as Area, `${sp}.areas.${side}`);
          if (a !== null && (st.world ?? s.world ?? 'earth') !== 'earth') err(`${sp}.areas.${side}`, 'Areas are drawn on the Earth only.');
        }
      }
      if (st.moves != null) {
        if (!Array.isArray(st.moves)) err(`${sp}.moves`, 'A list of moves.');
        else st.moves.forEach((m, n) => {
          const mp = `${sp}.moves[${n}]`;
          if (!isObj(m)) { err(mp, 'An object.'); return; }
          if (m.side != null && !sideIds.has(m.side as string)) err(`${mp}.side`, `No side "${String(m.side)}".`);
          color(m.color, `${mp}.color`);
          if (!Array.isArray(m.path) || m.path.length < 2) err(`${mp}.path`, 'At least two points or places.');
          else m.path.forEach((x, q) => (typeof x === 'string' ? place(x, `${mp}.path[${q}]`) : lonLat(x, `${mp}.path[${q}]`)));
          if (m.by != null && !['land', 'sea', 'air', 'space'].includes(m.by as string)) err(`${mp}.by`, 'land, sea, air or space.');
          if (m.label != null) text(m.label, `${mp}.label`);
        });
      }
      if (st.events != null) {
        if (!Array.isArray(st.events)) err(`${sp}.events`, 'A list of events.');
        else st.events.forEach((e, n) => {
          const ep = `${sp}.events[${n}]`;
          if (!isObj(e)) { err(ep, 'An object.'); return; }
          if (e.at == null && e.place == null) err(ep, 'An event needs "at" or "place".');
          if (e.at != null) lonLat(e.at, `${ep}.at`); place(e.place, `${ep}.place`); date(e.date, `${ep}.date`);
          text(e.title, `${ep}.title`); if (e.text != null) text(e.text, `${ep}.text`);
          mediaRef(e.img, `${ep}.img`, 'img'); mediaRef(e.audio, `${ep}.audio`, 'audio');
        });
      }
      if (st.show != null) {
        if (!Array.isArray(st.show)) err(`${sp}.show`, 'A list of item ids.');
        else st.show.forEach((x, n) => { item(x, `${sp}.show[${n}]`); const it = itemOf.get(x as string); if (it && it.at == null && it.place == null) err(`${sp}.show[${n}]`, `Item "${String(x)}" has no "at" or "place" to pin it.`); });
      }
      mediaRef(st.img, `${sp}.img`, 'img'); mediaRef(st.audio, `${sp}.audio`, 'audio');
    });
  });
  const storyIds = ids(stories);
  for (const [id, path] of storyRefs) if (!storyIds.has(id)) err(path, `No story "${id}" in "stories".`);

  // ---- filters
  const filters = list('filters', MAX.list);
  filters.forEach((f, i) => {
    const at = `filters[${i}]`;
    text(f.name, `${at}.name`); if (f.desc != null) text(f.desc, `${at}.desc`); if (f.credit != null) text(f.credit, `${at}.credit`);
    world(f.world, `${at}.world`);
    if (f.unit != null) text(f.unit, `${at}.unit`);
    if (f.colors != null) { if (!Array.isArray(f.colors) || f.colors.length < 2 || f.colors.length > 7) err(`${at}.colors`, '2 to 7 colours, low to high.'); else f.colors.forEach((c, k) => color(c, `${at}.colors[${k}]`)); }
    if (f.scale != null && !['linear', 'log', 'quantile'].includes(f.scale as string)) err(`${at}.scale`, 'linear, log or quantile.');
    const fcats = Array.isArray(f.categories) ? f.categories.filter(isObj) : null;
    fcats?.forEach((c, k) => { if (typeof c.id !== 'string') err(`${at}.categories[${k}].id`, 'An id.'); text(c.name, `${at}.categories[${k}].name`); color(c.color, `${at}.categories[${k}].color`); });
    const catSet = fcats ? new Set(fcats.map((c) => c.id as string)) : catIds;
    if (f.type === 'points') {
      if (f.points == null && f.items == null) err(at, 'A points filter needs "points" or "items".');
      if (f.points != null) {
        if (!Array.isArray(f.points)) err(`${at}.points`, 'A list of points.');
        else {
          if (f.points.length > MAX.points) err(`${at}.points`, `At most ${MAX.points}.`);
          f.points.forEach((x, k) => {
            const pp = `${at}.points[${k}]`;
            if (!isObj(x)) { err(pp, 'An object.'); return; }
            if (x.item == null) text(x.name, `${pp}.name`);
            if (x.at == null && x.place == null && x.item == null) err(pp, 'A point needs "at", "place" or "item".');
            if (x.at != null) lonLat(x.at, `${pp}.at`); place(x.place, `${pp}.place`); item(x.item, `${pp}.item`);
            if (x.cat != null && !catSet.has(x.cat as string)) warn(`${pp}.cat`, `No category "${String(x.cat)}".`);
            if (x.text != null) text(x.text, `${pp}.text`); date(x.date, `${pp}.date`);
            mediaRef(x.img, `${pp}.img`, 'img'); mediaRef(x.audio, `${pp}.audio`, 'audio');
          });
          counts.points = (counts.points ?? 0) + f.points.length;
        }
      }
      if (f.items != null) { const n = pick(f.items as ItemQuery, `${at}.items`).filter((x) => x.at != null || x.place != null).length; if (!n) err(`${at}.items`, 'No item with "at" or "place" fits.'); }
    } else if (f.type === 'countries') {
      if ((f.world ?? 'earth') !== 'earth') err(`${at}.world`, 'A countries filter is on the Earth.');
      if (!isObj(f.values) || !Object.keys(f.values).length) err(`${at}.values`, 'An object: {"AUT": 12, "DEU": 30} or {"AUT": "<category id>"}.');
      else {
        const vals = Object.entries(f.values);
        for (const [c, v] of vals) { country(c, `${at}.values.${c}`); if (typeof v !== 'string' && !isNum(v)) err(`${at}.values.${c}`, 'A number or a category id.'); }
        const strs = vals.filter(([, v]) => typeof v === 'string');
        if (strs.length && strs.length !== vals.length) err(`${at}.values`, 'All numbers or all categories, not both.');
        for (const [c, v] of strs) if (!catSet.has(v as string)) err(`${at}.values.${c}`, `No category "${String(v)}".`);
      }
    } else if (f.type === 'areas' || f.type === 'lines') {
      if (f.geojson == null) err(`${at}.geojson`, 'A GeoJSON FeatureCollection, or a .geojson file of the pack.');
      else if (typeof f.geojson === 'string') mediaRef(f.geojson, `${at}.geojson`);
      else if (!isObj(f.geojson) || f.geojson.type !== 'FeatureCollection' || !Array.isArray(f.geojson.features)) err(`${at}.geojson`, 'A GeoJSON FeatureCollection ({"type": "FeatureCollection", "features": […]}).');
    } else err(`${at}.type`, 'points, countries, areas or lines.');
  });
  const filterIds = ids(filters);

  // ---- dailies
  const dailies = list('dailies', MAX.list);
  dailies.forEach((d, i) => {
    const at = `dailies[${i}]`;
    text(d.name, `${at}.name`); if (d.desc != null) text(d.desc, `${at}.desc`);
    extras(d, at);
    num(d.count, `${at}.count`, 1, 20, true);
    if (d.quizzes != null) { if (!Array.isArray(d.quizzes)) err(`${at}.quizzes`, 'A list of quiz ids.'); else d.quizzes.forEach((q, k) => { if (!quizIds.has(q as string)) err(`${at}.quizzes[${k}]`, `No quiz "${String(q)}".`); }); }
    if (d.generate != null) { if (!Array.isArray(d.generate)) err(`${at}.generate`, 'A list of generators.'); else d.generate.forEach((g, k) => generate(g as Generate, `${at}.generate[${k}]`, `daily "${String(d.id)}"`)); }
    if (!quizzes.length && !(Array.isArray(d.generate) && d.generate.length)) err(at, 'A daily needs quizzes in the pack or its own "generate".');
  });

  // ---- achievements
  const achievements = list('achievements', MAX.list);
  const achIds = ids(achievements);
  const refIn = (set: Set<string>, what: string, v: unknown, path: string, allowAny = false) => {
    if (allowAny && v === 'any') return;
    if (v === 'all') return;
    const l = Array.isArray(v) ? v : [v];
    l.forEach((x, k) => { if (typeof x !== 'string' || !set.has(x)) err(Array.isArray(v) ? `${path}[${k}]` : path, `No ${what} "${String(x)}".`); });
  };
  const counting = (c: Record<string, unknown>) => ['times', 'mastered', 'daily', 'streak', 'plays', 'count', 'worlds'].some((k) => isNum(c[k]));
  const condition = (c: Condition, path: string, depth = 0): void => {
    if (!isObj(c)) { err(path, 'A condition is an object (see the guide).'); return; }
    if (depth > 4) { err(path, 'Conditions nested too deep.'); return; }
    const k = Object.keys(c).find((x) => ['quiz', 'quizzes', 'tour', 'tours', 'story', 'stories', 'fill', 'deck', 'daily', 'streak', 'worlds', 'seen', 'plays', 'all', 'any', 'achievements'].includes(x));
    const v = (c as Record<string, unknown>)[k ?? ''];
    switch (k) {
      case 'quiz': refIn(quizIds, 'quiz', v, `${path}.quiz`, true); num((c as Record<string, unknown>).score, `${path}.score`, 0, 100, true); num((c as Record<string, unknown>).times, `${path}.times`, 1, 100000, true); break;
      case 'quizzes': refIn(quizIds, 'quiz', v, `${path}.quizzes`); break;
      case 'tour': refIn(tourIds, 'tour', v, `${path}.tour`, true); break;
      case 'tours': refIn(tourIds, 'tour', v, `${path}.tours`); break;
      case 'story': refIn(storyIds, 'story', v, `${path}.story`, true); break;
      case 'stories': refIn(storyIds, 'story', v, `${path}.stories`); break;
      case 'fill': refIn(fillIds, 'fill', v, `${path}.fill`); num((c as Record<string, unknown>).stars, `${path}.stars`, 1, 3, true); break;
      case 'deck': { refIn(deckIds, 'deck', v, `${path}.deck`); const m = (c as Record<string, unknown>).mastered; if (m != null && m !== 'all') num(m, `${path}.mastered`, 1, 100000, true); break; }
      case 'daily': case 'streak': case 'plays': num(v, `${path}.${k}`, 1, 100000, true); break;
      case 'worlds': if (isNum(v)) num(v, `${path}.worlds`, 1, WORLD_IDS.length, true); else if (Array.isArray(v)) v.forEach((w, n) => world(w, `${path}.worlds[${n}]`)); else err(`${path}.worlds`, 'A list of worlds or a number.'); break;
      case 'seen': { if (v !== 'items' && !filterIds.has(v as string)) err(`${path}.seen`, `No points filter "${String(v)}" (or "items").`); const n = (c as Record<string, unknown>).count; if (n != null && n !== 'all') num(n, `${path}.count`, 1, 100000, true); break; }
      case 'all': case 'any': if (!Array.isArray(v) || !v.length) err(`${path}.${k}`, 'A list of conditions.'); else v.forEach((x, n) => condition(x as Condition, `${path}.${k}[${n}]`, depth + 1)); break;
      case 'achievements': refIn(achIds, 'achievement', v, `${path}.achievements`); break;
      default: err(path, 'Unknown condition (quiz, quizzes, tour, tours, story, stories, fill, deck, daily, streak, worlds, seen, plays, all, any, achievements).');
    }
  };
  achievements.forEach((a, i) => {
    const at = `achievements[${i}]`;
    text(a.name, `${at}.name`); text(a.how, `${at}.how`);
    if (typeof a.icon !== 'string' || !a.icon) err(`${at}.icon`, 'An emoji.');
    condition(a.when as Condition, `${at}.when`);
    if (a.tiers != null) {
      if (!Array.isArray(a.tiers) || a.tiers.length < 2 || a.tiers.length > 5 || a.tiers.some((x, k) => !isNum(x) || x < 1 || !Number.isInteger(x) || (k > 0 && x <= (a.tiers as number[])[k - 1]))) err(`${at}.tiers`, '2 to 5 growing whole numbers ([5, 25, 100]).');
      else if (isObj(a.when) && !counting(a.when as Record<string, unknown>)) err(`${at}.tiers`, 'Tiers need a condition that counts (times, mastered, daily, streak, plays, count or worlds as a number).');
    }
  });

  for (const [l, m] of Object.entries(missingLang)) warn(m.first, `${m.n} text(s) have no "${l}", though "languages" lists it (the first is here).`);
  if (!quizzes.length && !fills.length && !decks.length && !tours.length && !stories.length && !filters.length && !dailies.length) warn('', 'This pack adds nothing to play or see (no quizzes, fills, decks, tours, stories, filters or dailies).');
  return { ok: !errors.length, errors, warnings, counts };
}
