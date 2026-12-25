// The journeys of the masterpieces (v0.67.0): where each work of public/data/artguide/collections.json was made or
// found, where it has been since and when it reached its museum. Written by hand for the best-known works
// (scripts/data/artguide/journeys/*.json, format in the README there) and put together from Wikidata for the rest
// (scripts/data/artguide/wikidata-journeys.json, by fetch-journeys.mjs). Built into public/data/artguide/journeys.json.
//
//   node scripts/data/artguide/build-journeys.mjs --check-file <file>   check one hand-written file
//   node scripts/data/artguide/build-journeys.mjs                       build
//   node scripts/data/artguide/build-journeys.mjs --check               in check:data: fails if out of date
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const HERE = path.join(ROOT, 'scripts/data/artguide');
const OUT = path.join(ROOT, 'public/data/artguide/journeys.json');
const args = process.argv.slice(2);
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const km = (a, b) => {
  const r = Math.PI / 180;
  const s = Math.sin(((b[1] - a[1]) * r) / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(((b[0] - a[0]) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
};
const r3 = (v) => Math.round(v * 1000) / 1000;

const col = read(path.join(ROOT, 'public/data/artguide/collections.json'));
const museums = col.museums.map((m) => ({ id: m[0], name: m[1], es: m[2] || m[1], at: [m[3], m[4]], city: m[5] }));
const artists = col.artists.map((a) => ({ id: a[0], name: a[1], es: a[2] || a[1] }));
const works = col.works.map((w) => ({ id: w[0], name: w[1], kind: w[3], museum: museums[w[4]], artist: w[5] >= 0 ? artists[w[5]] : null, year: w[6] }));
const workById = new Map(works.map((w) => [w.id, w]));

// The kinds of step, as the app reads them (a step's code in journeys.json).
export const WHAT = ['made', 'kept', 'lost', 'found', 'taken', 'hidden', 'museum', 'unknown'];

// ---- Checking a hand-written file -----------------------------------------------------------------------------------
/** The problems of one file: errors stop the build, warnings are for the writer to look at. */
function checkFile(file) {
  const errors = [], warnings = [];
  let j;
  try { j = read(file); } catch (e) { return { errors: [`${path.basename(file)}: not JSON (${e.message})`], warnings, list: [] }; }
  const list = Array.isArray(j?.journeys) ? j.journeys : null;
  if (!list) return { errors: [`${path.basename(file)}: no "journeys" list`], warnings, list: [] };
  const seen = new Set();
  const text = (o, where, max = 220) => {
    if (!o || typeof o !== 'object' || typeof o.en !== 'string' || typeof o.es !== 'string' || !o.en.trim() || !o.es.trim()) { errors.push(`${where}: needs "en" and "es"`); return; }
    for (const k of ['en', 'es']) if (o[k].length > max) warnings.push(`${where}.${k}: ${o[k].length} characters (up to ${max})`);
    if (o.en === o.es && o.en.split(' ').length > 3) warnings.push(`${where}: the Spanish is the same as the English`);
  };
  for (const [i, x] of list.entries()) {
    const id = x?.id, w = workById.get(id), at0 = `${path.basename(file)} #${i + 1} ${id ?? '?'} (${x?.name ?? ''})`;
    if (!/^Q\d+$/.test(id ?? '')) { errors.push(`${at0}: "id" must be a Wikidata id`); continue; }
    if (!w) errors.push(`${at0}: not a work of collections.json`);
    if (seen.has(id)) errors.push(`${at0}: twice in the file`);
    seen.add(id);
    if (x.skip != null) {
      if (typeof x.skip !== 'string' || !x.skip.trim()) errors.push(`${at0}: "skip" needs a reason`);
      if (x.steps) errors.push(`${at0}: "skip" or "steps", not both`);
      continue;
    }
    const steps = x.steps;
    if (!Array.isArray(steps) || steps.length < 2) { errors.push(`${at0}: needs two steps or more (or "skip")`); continue; }
    let last = -Infinity;
    for (const [k, s] of steps.entries()) {
      const at = `${at0} step ${k + 1}`;
      if (!WHAT.includes(s.what)) errors.push(`${at}: "what" must be one of ${WHAT.join(', ')}`);
      if (!Number.isInteger(s.y) || s.y === 0) errors.push(`${at}: "y" must be a year (no year 0; BC negative)`);
      else {
        if (s.y > new Date().getUTCFullYear()) errors.push(`${at}: ${s.y} is in the future`);
        if (s.y < last) errors.push(`${at}: ${s.y} comes before the step before (${last})`);
        last = s.y;
      }
      if ('c' in s && typeof s.c !== 'boolean') errors.push(`${at}: "c" is true or false`);
      if ('sure' in s && typeof s.sure !== 'boolean') errors.push(`${at}: "sure" is true or false`);
      if (s.what === 'unknown') {
        if (s.at || s.place) errors.push(`${at}: an "unknown" step has no "at" or "place"`);
      } else {
        if (!Array.isArray(s.at) || s.at.length !== 2 || !s.at.every(Number.isFinite) || Math.abs(s.at[0]) > 180 || Math.abs(s.at[1]) > 90) errors.push(`${at}: "at" must be [longitude, latitude]`);
        text(s.place, `${at} place`, 90);
      }
      if (s.note != null) text(s.note, `${at} note`);
      for (const k2 of Object.keys(s)) if (!['y', 'c', 'what', 'at', 'place', 'sure', 'note'].includes(k2)) errors.push(`${at}: unknown field "${k2}"`);
    }
    if (steps[0].what !== 'made') errors.push(`${at0}: the first step is "made"`);
    const end = steps[steps.length - 1];
    if (end.what !== 'museum') errors.push(`${at0}: the last step is "museum" (where it is today)`);
    else if (w && Array.isArray(end.at)) {
      const d = km(end.at, w.museum.at);
      if (d > 25) errors.push(`${at0}: the last step is ${Math.round(d)} km from ${w.museum.name} [${w.museum.at}]`);
    }
    if (w && w.year != null && Number.isInteger(steps[0].y) && Math.abs(steps[0].y - w.year) > 60) warnings.push(`${at0}: made in ${steps[0].y}, Wikidata says ${w.year}`);
    for (const [k, s] of steps.entries()) if (s.what === 'found' && k > 0 && !['lost', 'unknown', 'made'].includes(steps[k - 1].what)) warnings.push(`${at0} step ${k + 1}: "found" after "${steps[k - 1].what}"`);
  }
  return { errors, warnings, list };
}

if (args[0] === '--check-file') {
  const file = path.resolve(args[1] ?? '');
  const { errors, warnings, list } = checkFile(file);
  for (const w of warnings) console.log(`warning: ${w}`);
  for (const e of errors) console.log(`ERROR: ${e}`);
  console.log(`${list.length} journeys (${list.filter((x) => x.skip != null).length} skipped), ${errors.length} errors, ${warnings.length} warnings`);
  process.exit(errors.length ? 1 : 0);
}

// ---- Building ---------------------------------------------------------------------------------------------------------
const wd = read(path.join(HERE, 'wikidata-journeys.json'));
const two = (q) => wd.places[q] ?? null;
/** A step as the app reads it: [year or null, approximate 0/1, what, lon, lat, place, lugar (0: the same), sure 0/1, note, nota]. */
const row = (y, c, what, at, place, sure, note) => [y ?? null, c ? 1 : 0, WHAT.indexOf(what), at ? r3(at[0]) : null, at ? r3(at[1]) : null,
  place?.[0] ?? '', place && place[1] && place[1] !== place[0] ? place[1] : 0, sure === false ? 0 : 1, note?.[0] ?? '', note && note[1] !== note[0] ? note[1] : 0];

/** Where the artist worked in the year (P937): the one place, the one place of that year, or nothing. */
function artistAt(a, y) {
  const rows = (wd.worked[a?.id] ?? []).filter((r) => r[1] != null);
  if (!rows.length) return null;
  const at = (r) => ({ q: r[0], at: [r[1], r[2]] });
  if (y != null) {
    const that = rows.filter((r) => r[3] != null && r[3] <= y && (r[4] == null || y <= r[4]));
    if (that.length === 1) return at(that[0]);
  }
  const towns = new Set(rows.map((r) => `${Math.round(r[1] * 4)},${Math.round(r[2] * 4)}`));
  return towns.size === 1 ? at(rows[0]) : null;
}

/** A journey from what Wikidata says: made (or found) → the dated collections and places → the museum today. */
function fromWikidata(w) {
  const out = [];
  const made = (wd.made[w.id] ?? []).find((r) => r[1] != null);
  const found = (wd.found[w.id] ?? []).find((r) => r[1] != null);
  const foundIn = wd.foundWhen[w.id] ?? null;
  if (made) out.push(row(w.year, 0, 'made', [made[1], made[2]], two(made[0]), true, null));
  else if (!found) {
    const a = w.kind === 'painting' || w.kind === 'sculpture' ? artistAt(w.artist, w.year) : null;
    if (a) out.push(row(w.year, 0, 'made', a.at, two(a.q), false, [`Where ${w.artist.name} worked`, `Donde trabajaba ${w.artist.es}`]));
  }
  if (found) {
    // Before it was found it lay where it was found, as far as anyone knows; with no date of making, from the find.
    if (!made && w.year != null && (foundIn == null || w.year < foundIn)) out.push(row(w.year, 0, 'lost', [found[1], found[2]], two(found[0]), false, ['Where it was found later; where it was before isn’t known', 'Donde se halló después; no se sabe dónde estuvo antes']));
    out.push(row(foundIn, 0, 'found', [found[1], found[2]], two(found[0]), true, null));
  }
  // The collections and places it was in with a start date, oldest first (not the museum it is in now).
  const here = w.museum;
  const dated = [...(wd.cols[w.id] ?? []), ...(wd.locs[w.id] ?? [])].filter((r) => r[1] != null && r[3] != null && km([r[1], r[2]], here.at) > 2).sort((a, b) => a[3] - b[3]);
  for (const r of dated) if (w.year == null || r[3] >= w.year) out.push(row(r[3], 0, km([r[1], r[2]], here.at) > 2 ? 'kept' : 'museum', [r[1], r[2]], two(r[0]), true, null));
  // The museum today: since the start of its collection statement, when Wikidata has one.
  const since = [...(wd.cols[w.id] ?? []), ...(wd.locs[w.id] ?? [])].filter((r) => r[1] != null && r[3] != null && km([r[1], r[2]], here.at) <= 2).map((r) => r[3]).sort((a, b) => a - b)[0] ?? null;
  if (!out.length) return null;
  out.push(row(since, 0, 'museum', here.at, [here.name, here.es], true, null));
  // Years in order; a step with no year (unknown) keeps its place between.
  for (let i = 1; i < out.length; i++) if (out[i][0] != null && out[i - 1][0] != null && out[i][0] < out[i - 1][0]) return out.slice(0, 1).concat(out.slice(-1));
  return out;
}

function build() {
  const files = fs.readdirSync(path.join(HERE, 'journeys')).filter((f) => f.endsWith('.json')).sort();
  const hand = new Map(), skipped = new Set();
  let bad = 0;
  for (const f of files) {
    const { errors, list } = checkFile(path.join(HERE, 'journeys', f));
    for (const e of errors) console.error(`ERROR: ${e}`);
    bad += errors.length;
    for (const x of list) {
      if (x.skip != null) { skipped.add(x.id); continue; }
      hand.set(x.id, x.steps.map((s) => row(s.y, s.c, s.what, s.at, s.place ? [s.place.en, s.place.es] : null, s.sure, s.note ? [s.note.en, s.note.es] : null)));
    }
  }
  if (bad) throw new Error(`${bad} errors in the hand-written journeys`);
  const j = {};
  let fromWd = 0;
  for (const w of works) {
    if (hand.has(w.id)) { j[w.id] = { h: 1, s: hand.get(w.id) }; continue; }
    if (skipped.has(w.id)) continue;
    const s = fromWikidata(w);
    if (s) { j[w.id] = { s }; fromWd++; }
  }
  const out = {
    about: 'The journeys of the works of collections.json (v0.67.0): work qid → { h: 1 when written by hand (scripts/data/artguide/journeys), s: steps }. A step: [year (BC negative; null: not known), approximate 0/1, what (0 made, 1 kept, 2 lost, 3 found, 4 taken, 5 hidden, 6 museum, 7 unknown), lon, lat, place, lugar (0: the same), sure 0/1, note, nota (0: the same)]. Built by scripts/data/artguide/build-journeys.mjs from those files and Wikidata (CC0).',
    journeys: j,
  };
  return { text: `${JSON.stringify(out)}\n`, hand: hand.size, fromWd, skipped: skipped.size };
}

const b = build();
if (args[0] === '--check') {
  const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (now !== b.text) { console.error('public/data/artguide/journeys.json is out of date: run node scripts/data/artguide/build-journeys.mjs'); process.exit(1); }
  console.log(`journeys: up to date (${b.hand} by hand, ${b.fromWd} from Wikidata)`);
} else {
  fs.writeFileSync(OUT, b.text);
  console.log(`journeys.json: ${b.hand} by hand, ${b.fromWd} from Wikidata, ${b.skipped} skipped; ${(b.text.length / 1024).toFixed(0)} KB`);
}
