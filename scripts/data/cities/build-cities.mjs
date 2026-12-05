// Cities of the past (v0.68.0): the towns and cities of history, with their names of the time, how many people lived
// there, their monuments with the years they were built, and what they are today. Written by hand in
// scripts/data/cities/ancient/*.json (the format in the README there); the Wikidata item, the picture and the
// Portuguese, French and German names come from scripts/data/cities/wikidata-cities.json (fetch-cities.mjs).
// Built into public/data/cities/ancient.json.
//
//   node scripts/data/cities/build-cities.mjs --check-file <file>   check one hand-written file
//   node scripts/data/cities/build-cities.mjs                       build
//   node scripts/data/cities/build-cities.mjs --check               in check:data: fails if out of date
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const HERE = path.join(ROOT, 'scripts/data/cities');
const SRC = path.join(HERE, 'ancient');
const OUT = path.join(ROOT, 'public/data/cities/ancient.json');
const WD = path.join(HERE, 'wikidata-cities.json');
const args = process.argv.slice(2);
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const km = (a, b) => {
  const r = Math.PI / 180;
  const s = Math.sin(((b[1] - a[1]) * r) / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(((b[0] - a[0]) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
};
const NOW = new Date().getUTCFullYear();
/** What a city is today, as the app reads it (its code in ancient.json). */
const TODAY = ['ruins', 'city', 'village', 'underwater', 'buried', 'lost'];
/** Each file's part of the world, [west, south, east, north]: a city far outside it has its longitude and latitude swapped or a sign wrong. */
const BOXES = {
  'mesopotamia-persia': [24, 10, 66, 45],
  africa: [-20, -36, 56, 38],
  europe: [-12, 33, 50, 66],
  asia: [48, -12, 150, 56],
  americas: [-170, -56, -30, 66],
};
const FIELDS = ['id', 'name', 'names', 'at', 'from', 'to', 'c', 'today', 'todayName', 'culture', 'pop', 'text', 'sights', 'events', 'whs', 'area', 'sources', 'q'];

let heritage = null;
const sites = () => (heritage ??= read(path.join(ROOT, 'public/data/layers/heritage.json')).sites);

// ---- Checking a hand-written file -----------------------------------------------------------------------------------
/** The problems of one file: errors stop the build, warnings are for the writer to look at. */
function checkFile(file, seenIds = new Set()) {
  const errors = [], warnings = [], base = path.basename(file, '.json');
  let j;
  try { j = read(file); } catch (e) { return { errors: [`${base}: not JSON (${e.message})`], warnings, list: [] }; }
  const list = Array.isArray(j?.cities) ? j.cities : null;
  if (!list) return { errors: [`${base}: no "cities" list`], warnings, list: [] };
  const box = BOXES[base];
  if (!box) warnings.push(`${base}: not one of the regions (${Object.keys(BOXES).join(', ')}): "at" is not checked against one`);
  const text = (o, where, max, need = true) => {
    if (o == null && !need) return;
    if (!o || typeof o !== 'object' || typeof o.en !== 'string' || typeof o.es !== 'string' || !o.en.trim() || !o.es.trim()) { errors.push(`${where}: needs "en" and "es"`); return; }
    for (const k of ['en', 'es']) {
      if (o[k].length > max) warnings.push(`${where}.${k}: ${o[k].length} characters (up to ${max})`);
      if (o[k] !== o[k].trim() || /\s{2}/.test(o[k])) errors.push(`${where}.${k}: spaces at the ends or twice`);
    }
    if (o.en === o.es && o.en.split(' ').length > 3) errors.push(`${where}: the Spanish is the same as the English`);
  };
  const year = (y, where, nullable = false) => {
    if (y === null && nullable) return true;
    if (!Number.isInteger(y) || y === 0) { errors.push(`${where}: must be a year (BC negative, no year 0)`); return false; }
    if (y > NOW) { errors.push(`${where}: ${y} is in the future`); return false; }
    if (y < -12000) { errors.push(`${where}: ${y} is before the first towns`); return false; }
    return true;
  };
  for (const [i, x] of list.entries()) {
    const at0 = `${base} #${i + 1} ${x?.id ?? '?'}`;
    if (!x || typeof x !== 'object') { errors.push(`${at0}: not an object`); continue; }
    for (const k of Object.keys(x)) if (!FIELDS.includes(k)) errors.push(`${at0}: unknown field "${k}"`);
    if (typeof x.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(x.id)) errors.push(`${at0}: "id" is a slug (lowercase letters, digits and hyphens)`);
    else if (seenIds.has(x.id)) errors.push(`${at0}: the id "${x.id}" is used twice`);
    else seenIds.add(x.id);
    if (x.q != null && !/^Q\d+$/.test(x.q)) errors.push(`${at0}: "q" is a Wikidata id (Q…)`);
    text(x.name, `${at0} name`, 40);
    for (const k of ['en', 'es']) if (/[()]/.test(x.name?.[k] ?? '')) errors.push(`${at0}: name.${k} "${x.name[k]}": one name, no brackets (its other names go in "names" or "todayName")`);
    if (!Array.isArray(x.at) || x.at.length !== 2 || !x.at.every(Number.isFinite) || Math.abs(x.at[0]) > 180 || Math.abs(x.at[1]) > 90) errors.push(`${at0}: "at" must be [longitude, latitude]`);
    else if (box && (x.at[0] < box[0] || x.at[0] > box[2] || x.at[1] < box[1] || x.at[1] > box[3])) errors.push(`${at0}: "at" [${x.at}] is outside ${base} (is it [longitude, latitude]?)`);
    const okFrom = year(x.from, `${at0} from`), okTo = year(x.to, `${at0} to`, true);
    if (okFrom && okTo && x.to != null && x.to <= x.from) errors.push(`${at0}: "to" (${x.to}) is not after "from" (${x.from})`);
    if ('c' in x && typeof x.c !== 'boolean') errors.push(`${at0}: "c" is true or false`);
    if (!TODAY.includes(x.today)) errors.push(`${at0}: "today" is one of ${TODAY.join(', ')}`);
    if (x.to == null && ['ruins', 'underwater', 'lost'].includes(x.today)) errors.push(`${at0}: "today" is ${x.today} but "to" is null (still lived in)`);
    if (x.to != null && x.today === 'city') warnings.push(`${at0}: left in ${x.to} but "today" is city (a later city on the place? then "to" is null and the names say so)`);
    text(x.todayName, `${at0} todayName`, 40, false);
    text(x.culture, `${at0} culture`, 60);
    text(x.text, `${at0} text`, 260);
    // Names of the time: within the city's life, in order, not overlapping.
    if (x.names != null) {
      if (!Array.isArray(x.names) || !x.names.length) errors.push(`${at0}: "names" is a list`);
      else {
        let last = -Infinity;
        for (const [k, n] of x.names.entries()) {
          const at = `${at0} names #${k + 1}`;
          for (const f of Object.keys(n)) if (!['from', 'to', 'en', 'es'].includes(f)) errors.push(`${at}: unknown field "${f}"`);
          text({ en: n.en, es: n.es }, at, 40);
          if (!year(n.from, `${at} from`)) continue;
          if (n.to != null && year(n.to, `${at} to`) && n.to < n.from) errors.push(`${at}: "to" before "from"`);
          if (n.from < last) errors.push(`${at}: starts before the name before it ends`);
          last = n.to ?? Infinity;
        }
      }
    }
    // People: [year, people], oldest first, within from…to.
    if (!Array.isArray(x.pop) || x.pop.length < 2 || x.pop.length > 12) errors.push(`${at0}: "pop" needs 2 to 12 [year, people]`);
    else {
      let last = -Infinity;
      for (const [k, p] of x.pop.entries()) {
        const at = `${at0} pop #${k + 1}`;
        if (!Array.isArray(p) || p.length !== 2) { errors.push(`${at}: [year, people]`); continue; }
        if (!year(p[0], `${at} year`)) continue;
        if (!Number.isInteger(p[1]) || p[1] < 0 || p[1] > 3e7) errors.push(`${at}: ${p[1]} people?`);
        if (p[0] <= last) errors.push(`${at}: ${p[0]} is not after the point before (${last})`);
        last = p[0];
        if (okFrom && p[0] < x.from) errors.push(`${at}: ${p[0]} is before "from" (${x.from})`);
        if (okTo && x.to != null && p[0] > x.to) errors.push(`${at}: ${p[0]} is after "to" (${x.to})`);
      }
      const peak = Math.max(...x.pop.map((p) => p[1] ?? 0));
      if (peak < 1000) warnings.push(`${at0}: never more than ${peak} people: a village?`);
      if (x.to != null && okTo && x.pop[x.pop.length - 1][0] < x.to - 300) warnings.push(`${at0}: the last "pop" is ${x.to - x.pop[x.pop.length - 1][0]} years before it was left`);
      if (okFrom && x.pop[0][0] > x.from + 600) warnings.push(`${at0}: the first "pop" is ${x.pop[0][0] - x.from} years after "from"`);
    }
    if (!Array.isArray(x.sights) || x.sights.length < 1 || x.sights.length > 8) errors.push(`${at0}: "sights" needs 1 to 8`);
    else for (const [k, s] of x.sights.entries()) {
      const at = `${at0} sights #${k + 1}`;
      for (const f of Object.keys(s)) if (!['en', 'es', 'from', 'to', 'c'].includes(f)) errors.push(`${at}: unknown field "${f}"`);
      text({ en: s.en, es: s.es }, at, 60);
      const a = year(s.from, `${at} from`), b = s.to == null || year(s.to, `${at} to`);
      if (a && b && s.to != null && s.to < s.from) errors.push(`${at}: destroyed before it was built`);
      if (a && okFrom && s.from < x.from - 500) warnings.push(`${at}: built ${x.from - s.from} years before the city`);
      if ('c' in s && typeof s.c !== 'boolean') errors.push(`${at}: "c" is true or false`);
    }
    if (!Array.isArray(x.events) || x.events.length < 2 || x.events.length > 8) errors.push(`${at0}: "events" needs 2 to 8`);
    else {
      let last = -Infinity;
      for (const [k, e] of x.events.entries()) {
        const at = `${at0} events #${k + 1}`;
        for (const f of Object.keys(e)) if (!['y', 'en', 'es', 'c'].includes(f)) errors.push(`${at}: unknown field "${f}"`);
        text({ en: e.en, es: e.es }, at, 120);
        if (!year(e.y, `${at} y`)) continue;
        if (e.y < last) errors.push(`${at}: ${e.y} comes before the event before (${last})`);
        last = e.y;
      }
    }
    if (x.area != null) {
      const a = x.area;
      if (!a || typeof a !== 'object' || !Number.isFinite(a.ha) || a.ha <= 0 || a.ha > 50000 || Object.keys(a).some((k) => !['ha', 'y', 'c'].includes(k))) errors.push(`${at0}: "area" is { "ha": hectares, "y": year }`);
      else if (year(a.y, `${at0} area y`) && okFrom && (a.y < x.from || (x.to != null && a.y > x.to))) errors.push(`${at0}: "area" is of ${a.y}, outside the city's years`);
    }
    if (x.whs != null) {
      const s = Number.isInteger(x.whs) ? sites().find((w) => w.ref === x.whs) : null;
      if (!s) errors.push(`${at0}: "whs" ${x.whs} is not a site of the World Heritage list (public/data/layers/heritage.json "ref")`);
      else if (Array.isArray(x.at) && km(x.at, s.at) > 60) warnings.push(`${at0}: World Heritage site ${x.whs} "${s.n[0]}" is ${Math.round(km(x.at, s.at))} km away`);
    } else if (Array.isArray(x.at) && x.at.every(Number.isFinite)) {
      const near = sites().filter((w) => w.c !== 'n' && km(x.at, w.at) < 6).sort((a, b) => km(x.at, a.at) - km(x.at, b.at))[0];
      if (near) warnings.push(`${at0}: no "whs"; ${near.ref} "${near.n[0]}" is ${km(x.at, near.at).toFixed(1)} km away`);
    }
    if (!Array.isArray(x.sources) || !x.sources.length || x.sources.length > 4 || !x.sources.every((s) => typeof s === 'string' && s.trim())) errors.push(`${at0}: "sources" needs 1 to 4 books or papers`);
    else if (x.sources.some((s) => /wikipedia|wikidata/i.test(s))) errors.push(`${at0}: "sources" are books or papers, not Wikipedia`);
  }
  // Two cities 3 km or less apart: the same place twice?
  for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
    const p = list[a]?.at, q = list[b]?.at;
    if (Array.isArray(p) && Array.isArray(q) && p.every(Number.isFinite) && q.every(Number.isFinite) && km(p, q) <= 3) warnings.push(`${base}: ${list[a].id} and ${list[b].id} are ${km(p, q).toFixed(1)} km apart`);
  }
  return { errors, warnings, list };
}

if (args[0] === '--check-file') {
  const file = path.resolve(args[1] ?? '');
  // Ids are unique in all the files: the others' ids first.
  const ids = new Set();
  for (const f of fs.existsSync(SRC) ? fs.readdirSync(SRC) : []) {
    if (!f.endsWith('.json') || path.join(SRC, f) === file) continue;
    try { for (const x of read(path.join(SRC, f)).cities ?? []) if (x?.id) ids.add(x.id); } catch { /* checked on its own */ }
  }
  const { errors, warnings, list } = checkFile(file, ids);
  for (const w of warnings) console.log(`warning: ${w}`);
  for (const e of errors) console.log(`ERROR: ${e}`);
  console.log(`${list.length} cities, ${errors.length} errors, ${warnings.length} warnings`);
  process.exit(errors.length ? 1 : 0);
}

// ---- Building ---------------------------------------------------------------------------------------------------------
const two = (o) => (o ? [o.en, o.es === o.en ? 0 : o.es] : null);
function build() {
  const errors = [], all = [], ids = new Set();
  const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.json')).sort();
  for (const f of files) {
    const r = checkFile(path.join(SRC, f), ids);
    errors.push(...r.errors);
    all.push(...r.list);
  }
  if (errors.length) { for (const e of errors) console.error(`ERROR: ${e}`); process.exit(1); }
  const wd = fs.existsSync(WD) ? read(WD) : { cities: {} };
  const cities = all.map((x) => {
    const w = wd.cities[x.id] ?? {};
    const o = {
      id: x.id, n: two(x.name), at: x.at.map((v) => Math.round(v * 1e4) / 1e4), from: x.from, to: x.to ?? null,
      today: TODAY.indexOf(x.today), cu: two(x.culture), t: two(x.text),
      pop: x.pop,
      s: x.sights.map((s) => [s.en, s.es === s.en ? 0 : s.es, s.from, s.to ?? null, s.c ? 1 : 0]),
      e: x.events.map((e) => [e.y, e.en, e.es === e.en ? 0 : e.es, e.c ? 1 : 0]),
    };
    if (x.c) o.c = 1;
    if (x.names) o.names = x.names.map((n) => [n.from, n.to ?? null, n.en, n.es === n.en ? 0 : n.es]);
    if (x.todayName) o.tn = two(x.todayName);
    if (x.whs != null) { o.whs = x.whs; const w = sites().find((v) => v.ref === x.whs); o.wn = [w.n[0], w.n[1] && w.n[1] !== w.n[0] ? w.n[1] : 0]; }
    if (x.area) o.area = [x.area.ha, x.area.y, x.area.c ? 1 : 0];
    const q = w.q ?? x.q;
    if (q) o.q = q;
    if (w.img) o.img = w.img;
    o.src = x.sources;
    return o;
  });
  cities.sort((a, b) => a.from - b.from || a.id.localeCompare(b.id));
  return JSON.stringify({ v: 1, count: cities.length, cities }) + '\n';
}

/** Wikidata labels that are not the city's name in that language (Volubilis is "Oualili" in French, Ciudad Perdida "Buriticá 200" in Portuguese). */
const SKIP_NAME = new Set(['volubilis:fr', 'ciudad-perdida:pt', 'gerasa:de']);
/** The cities' names in Portuguese, French and German (Wikidata's labels) the names catalogues still lack. */
function namesToAdd() {
  const wd = fs.existsSync(WD) ? read(WD) : { cities: {} };
  const add = { pt: {}, fr: {}, de: {} };
  for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith('.json')).sort()) for (const x of read(path.join(SRC, f)).cities) {
    const w = wd.cities[x.id];
    if (!w) continue;
    for (const l of ['pt', 'fr', 'de']) {
      const v = w[l];
      // Not a label that names something bigger ("Paysage culturel de Mapungubwe", "district de Linzi").
      if (typeof v === 'string' && v.trim() && v !== x.name.en && !/[()]/.test(v) && v.length <= x.name.en.length * 1.6 + 4 && !SKIP_NAME.has(`${x.id}:${l}`)
        // nor the modern town's name (Nisibis is not "Nusaybin" in French), nor half of a double name ("Avaris / Pi-Ramesses").
        && v !== x.todayName?.en && v !== x.todayName?.es && !x.name.en.includes('/')) add[l][x.name.en] ??= v.trim();
    }
  }
  return add;
}
const catalogue = (l) => path.join(ROOT, `public/data/i18n/${l}-data.json`);

const out = build();
const add = namesToAdd();
if (args[0] === '--check') {
  const was = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (was !== out) { console.error('public/data/cities/ancient.json is out of date: run node scripts/data/cities/build-cities.mjs'); process.exit(1); }
  for (const l of ['pt', 'fr', 'de']) {
    const d = read(catalogue(l)), missing = Object.keys(add[l]).filter((k) => !(k in d));
    if (missing.length) { console.error(`public/data/i18n/${l}-data.json lacks ${missing.length} city names (${missing.slice(0, 3).join(', ')}…): run node scripts/data/cities/build-cities.mjs`); process.exit(1); }
  }
  console.log(`cities of the past: ${JSON.parse(out).count} cities, up to date`);
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, out);
  console.log(`wrote ${path.relative(ROOT, OUT)}: ${JSON.parse(out).count} cities, ${Math.round(out.length / 1024)} KB`);
  // A name already in a catalogue (another data's, or translated by hand) is kept.
  for (const l of ['pt', 'fr', 'de']) {
    const d = read(catalogue(l));
    let n = 0;
    for (const [k, v] of Object.entries(add[l])) if (!(k in d)) { d[k] = v; n++; }
    if (n) { fs.writeFileSync(catalogue(l), JSON.stringify(d) + '\n'); console.log(`${l}-data.json: ${n} city names added`); }
  }
}
