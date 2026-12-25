#!/usr/bin/env node
// Religions through time (v0.88.0): checks faiths.json, units.json, shares/*.txt and profiles/*.json (README.md) and
// writes public/data/religions/: index.json (faiths, regions, followers over time, the list of profiles), shares.json
// (what part of each place followed what, at its dates), units.json (the regions' shapes) and p/<id>.json (the pages).
//
//   node scripts/data/religions/build-religions.mjs                 build (--shapes: the regions' shapes too)
//   node scripts/data/religions/build-religions.mjs --check         check, and that what is published is up to date
//   node scripts/data/religions/build-religions.mjs --profile <id>  check one profile
//   node scripts/data/religions/build-religions.mjs --at <year> [--branches]   print the world at a date
//   node scripts/data/religions/build-religions.mjs --place <id>    print a place's shares over time
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const OUT = path.join(ROOT, 'public/data/religions');
const args = process.argv.slice(2);
const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
const CHECK = args.includes('--check');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const errors = [], warnings = [];
const err = (m) => errors.push(m), warn = (m) => warnings.push(m);

const faiths = read(path.join(HERE, 'faiths.json'));
const units = read(path.join(HERE, 'units.json')).units;
const items = new Set(read(path.join(ROOT, 'public/data/beliefs/items.json')).items.map((x) => x.id));
const stories = new Set(read(path.join(ROOT, 'public/data/beliefs/index.json')).stories.map((x) => x.id));
const FAM = new Map(faiths.families.map((f) => [f.c, f]));
const CODES = new Map(faiths.families.map((f) => [f.c, f.c]));
for (const b of faiths.branches) { if (!FAM.has(b.fam)) err(`branch ${b.c}: no family ${b.fam}`); CODES.set(b.c, b.fam); }

// ---- Profiles ------------------------------------------------------------------------------------------------------
const PDIR = path.join(HERE, 'profiles');
const ids = fs.readdirSync(PDIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
/** Every profile there will be: what faiths.json names, and the others written. */
const KNOWN = new Set([...ids, ...faiths.families.map((f) => f.profile).filter(Boolean)]);
const TOP = ['id', 'name', 'icon', 'kind', 'codes', 'wiki', 'short', 'began', 'how', 'beliefs', 'life', 'books', 'people', 'branches', 'grew', 'places', 'today', 'links', 'story', 'src'];
const NOW = 2026;
function checkProfile(p, id) {
  const e = (m) => err(`${id}: ${m}`);
  const text = (v, max, where, opt = false) => {
    if (v == null) { if (!opt) e(`${where} missing`); return; }
    for (const l of ['en', 'es']) {
      const s = v[l];
      if (typeof s !== 'string' || !s.trim()) { e(`${where}.${l} empty`); continue; }
      const lim = l === 'es' ? Math.ceil(max * 1.2) + 5 : max;
      if (s.length > lim) e(`${where}.${l} is ${s.length} characters (at most ${lim})`);
      if (/'/.test(s)) e(`${where}.${l} has a straight apostrophe: use ’`);
      if (/"/.test(s)) e(`${where}.${l} has straight quotes: use “ ”`);
      if (/—/.test(s)) e(`${where}.${l} has an em dash`);
      if (/\s{2,}|^\s|\s$/.test(s)) e(`${where}.${l} has stray spaces`);
      if (l === 'es' && /\bBC\b|\bAD\b/.test(s)) e(`${where}.es says BC or AD (a. C., d. C.)`);
    }
    if (v.en && v.en === v.es && v.en.length > 60) e(`${where}: the Spanish is the English text`);
    for (const k of Object.keys(v)) if (k !== 'en' && k !== 'es') e(`${where}: unknown language ${k}`);
  };
  const year = (y, where, opt = false) => { if (y == null) { if (!opt) e(`${where} missing`); return; } if (!Number.isInteger(y) || y === 0 || y < -100000 || y > NOW) e(`${where}: ${y} is not a year`); };
  const at = (a, where, opt = false) => { if (a == null) { if (!opt) e(`${where} missing`); return; } if (!Array.isArray(a) || a.length !== 2 || Math.abs(a[0]) > 180 || Math.abs(a[1]) > 90 || !a.every(Number.isFinite)) e(`${where}: ${JSON.stringify(a)} is not [lon, lat]`); };
  const wiki = (w, where, opt = true) => { if (w == null) { if (!opt) e(`${where} missing`); return; } if (typeof w.en !== 'string' || typeof w.es !== 'string') e(`${where}: { en, es } titles`); else if (/_|https?:/.test(w.en + w.es)) e(`${where}: a title, not an address`); };
  const item = (i, where) => { if (i != null && !items.has(i)) e(`${where}: no item ${i} in the beliefs stories`); };
  const keys = (o, list, where) => { for (const k of Object.keys(o ?? {})) if (!list.includes(k)) e(`${where}: unknown field ${k}`); };
  const count = (a, min, max, where) => { if (!Array.isArray(a)) { e(`${where} missing`); return []; } if (a.length < min || a.length > max) e(`${where}: ${a.length} entries (${min} to ${max})`); return a; };
  keys(p, TOP, 'profile');
  if (p.id !== id) e(`id is ${p.id}`);
  text(p.name, 60, 'name'); text(p.short, 160, 'short'); wiki(p.wiki, 'wiki', false);
  if (typeof p.icon !== 'string' || !p.icon) e('icon missing');
  if (!['living', 'ancient', 'many'].includes(p.kind)) e(`kind ${p.kind}`);
  for (const c of p.codes ?? [e('codes missing')]) if (c && !CODES.has(c)) e(`codes: no code ${c}`);
  keys(p.began, ['y', 'about', 'at', 'place', 'text'], 'began'); year(p.began?.y, 'began.y'); at(p.began?.at, 'began.at'); text(p.began?.place, 80, 'began.place'); text(p.began?.text, 260, 'began.text');
  keys(p.how, ['believers', 'historians'], 'how'); text(p.how?.believers, 750, 'how.believers'); text(p.how?.historians, 750, 'how.historians');
  count(p.beliefs, 3, 7, 'beliefs').forEach((b, i) => { keys(b, ['t', 'x'], `beliefs.${i}`); text(b.t, 40, `beliefs.${i}.t`); text(b.x, 300, `beliefs.${i}.x`); });
  count(p.life, 2, 6, 'life').forEach((b, i) => { keys(b, ['t', 'x'], `life.${i}`); text(b.t, 40, `life.${i}.t`); text(b.x, 300, `life.${i}.x`); });
  count(p.books, 1, 9, 'books').forEach((b, i) => {
    const w = `books.${i}`;
    keys(b, ['name', 'lang', 'when', 'by', 'about', 'wiki', 'item'], w);
    text(b.name, 70, `${w}.name`); text(b.lang, 70, `${w}.lang`); text(b.when, 90, `${w}.when`); text(b.about, 320, `${w}.about`);
    keys(b.by, ['believers', 'historians'], `${w}.by`); text(b.by?.believers, 260, `${w}.by.believers`, true); text(b.by?.historians, 320, `${w}.by.historians`);
    wiki(b.wiki, `${w}.wiki`); item(b.item, w);
  });
  count(p.people, 1, 16, 'people').forEach((b, i) => {
    const w = `people.${i}`;
    keys(b, ['name', 'life', 'about', 'role', 'text', 'at', 'wiki', 'item', 'nopic'], w);
    text(b.name, 50, `${w}.name`); text(b.role, 60, `${w}.role`); text(b.text, 260, `${w}.text`); at(b.at, `${w}.at`, true); wiki(b.wiki, `${w}.wiki`); item(b.item, w);
    if (b.life != null) { if (!Array.isArray(b.life) || b.life.length !== 2) e(`${w}.life: [born, died]`); else { year(b.life[0], `${w}.life`, true); year(b.life[1], `${w}.life`, true); if (b.life[0] != null && b.life[1] != null && (b.life[1] < b.life[0] || b.life[1] - b.life[0] > 125)) e(`${w}.life: ${b.life}`); } }
  });
  const bid = new Map();
  count(p.branches ?? [], 0, 20, 'branches').forEach((b, i) => {
    const w = `branches.${i}`;
    keys(b, ['id', 'name', 'from', 'to', 'of', 'why', 'where', 'people', 'code'], w);
    if (!/^[a-z0-9-]+$/.test(b.id ?? '')) e(`${w}.id`); else if (bid.has(b.id)) e(`${w}: ${b.id} twice`);
    if (b.of != null && !bid.has(b.of)) e(`${w}.of: no branch ${b.of} before it`);
    if (b.of != null && bid.has(b.of) && b.from < bid.get(b.of)) e(`${w}: from ${b.from}, before its parent (${bid.get(b.of)})`);
    bid.set(b.id, b.from);
    text(b.name, 50, `${w}.name`); text(b.why, 320, `${w}.why`); text(b.where, 120, `${w}.where`); year(b.from, `${w}.from`); year(b.to, `${w}.to`, true);
    if (b.people != null && !(b.people > 0 && b.people < 3000)) e(`${w}.people: millions today`);
    if (b.code != null && !CODES.has(b.code)) e(`${w}.code: no code ${b.code}`);
  });
  let last = -Infinity;
  count(p.grew, 3, 14, 'grew').forEach((b, i) => {
    const w = `grew.${i}`;
    keys(b, ['y', 't', 'x', 'at', 'from'], w);
    year(b.y, `${w}.y`); if (b.y < last) e(`${w}: ${b.y} after ${last}`); last = b.y;
    text(b.t, 60, `${w}.t`); text(b.x, 300, `${w}.x`); at(b.at, `${w}.at`); at(b.from, `${w}.from`, true);
  });
  count(p.places, 1, 9, 'places').forEach((b, i) => { const w = `places.${i}`; keys(b, ['name', 'at', 'x', 'wiki'], w); text(b.name, 60, `${w}.name`); at(b.at, `${w}.at`); text(b.x, 200, `${w}.x`); wiki(b.wiki, `${w}.wiki`); });
  keys(p.today, ['people', 'y', 'x'], 'today'); text(p.today?.x, 260, 'today.x');
  if (p.today && p.today.people !== null && !(p.today.people > 0 && p.today.people < 3000)) e('today.people: millions, or null');
  (p.links ?? []).forEach((b, i) => { const w = `links.${i}`; keys(b, ['id', 'how', 'x'], w); if (!KNOWN.has(b.id)) warn(`${id}: ${w}: no profile ${b.id} yet`); if (!['from', 'shaped'].includes(b.how)) e(`${w}.how: from or shaped`); text(b.x, 160, `${w}.x`); });
  if (p.story != null && !stories.has(p.story)) e(`story: no story ${p.story}`);
  if (!Array.isArray(p.src) || p.src.length < 3) e('src: at least 3');
}
const only = arg('--profile');
const profiles = new Map();
for (const id of ids) {
  let p = null;
  try { p = read(path.join(PDIR, `${id}.json`)); } catch (x) { if (!only || only === id) err(`${id}: ${x.message}`); continue; }
  profiles.set(id, p);
  if (!only || only === id) checkProfile(p, id);
}
if (only) {
  if (!profiles.has(only) && !errors.length) err(`no profile ${only}`);
  done(); console.log(`${only}: ok`); process.exit(0);
}

function done() {
  for (const w of warnings) console.warn('  note:', w);
  if (errors.length) { for (const x of errors.slice(0, 80)) console.error('  ✗', x); console.error(`${errors.length} problems`); process.exit(1); }
}

// ---- Shares --------------------------------------------------------------------------------------------------------
const pop = read(path.join(ROOT, 'public/data/then/population.json'));
const meta = read(path.join(ROOT, 'public/data/base/countries-meta.json'));
const split = new Map();
for (const id of Object.keys(units)) { const c = id.slice(0, 3); if (!split.has(c)) split.set(c, []); split.get(c).push(id); }
/** Every place that needs shares: the regions of the split countries, and every other country with people. */
const PLACES = Object.keys(pop.c).flatMap((c) => split.get(c) ?? [c]);
const placeSet = new Set(PLACES);
const shares = new Map();
const SDIR = path.join(HERE, 'shares');
for (const f of fs.readdirSync(SDIR).filter((x) => x.endsWith('.txt')).sort()) {
  fs.readFileSync(path.join(SDIR, f), 'utf8').split('\n').forEach((raw, n) => {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) return;
    const where = `${f}:${n + 1}`, m = /^([A-Z0-9\-, ]+):\s*(.+)$/.exec(line);
    if (!m) { err(`${where}: ${line.slice(0, 60)}`); return; }
    const keys = [];
    for (const part of m[2].split(';').map((s) => s.trim()).filter(Boolean)) {
      const [y, ...list] = part.split(/\s+/);
      if (!/^-?\d+$/.test(y) || +y === 0) { err(`${where}: year ${y}`); continue; }
      const v = {};
      let sum = 0, rest = null;
      if (list.join() === 'x') { if (keys.length && +y <= keys.at(-1)[0]) err(`${where}: ${y} after ${keys.at(-1)[0]}`); keys.push([+y, v]); continue; } // nobody lived there
      for (const t of list) {
        const k = /^([a-z]+(?:-[a-z]+)?)(\*|\d+(?:\.\d+)?)$/.exec(t);
        if (!k || !CODES.has(k[1])) { err(`${where}: ${y}: ${t}`); continue; }
        if (k[1] in v) err(`${where}: ${y}: ${k[1]} twice`);
        if (k[2] === '*') { if (rest) err(`${where}: ${y}: two rests`); rest = k[1]; v[k[1]] = 0; } else { v[k[1]] = +k[2]; sum += +k[2]; }
      }
      if (rest) v[rest] = 100 - sum;
      if (sum > 100.001 || (!rest && Math.abs(sum - 100) > 0.001)) err(`${where}: ${y}: adds up to ${sum}`);
      if (keys.length && +y <= keys.at(-1)[0]) err(`${where}: ${y} after ${keys.at(-1)[0]}`);
      keys.push([+y, v]);
    }
    for (const id of m[1].split(',').map((s) => s.trim()).filter(Boolean)) {
      if (!placeSet.has(id)) err(`${where}: no place ${id}`);
      else if (shares.has(id)) err(`${where}: ${id} twice`);
      else shares.set(id, keys.map(([y, v]) => [y, { ...v }]));
    }
  });
}
// A faith is not drawn in a straight line across the centuries before it was there: when one first appears at a date, it
// starts growing at most 200 years before it, and never before the religion was born (`born` in faiths.json).
const F = new Map([...faiths.families, ...faiths.branches].map((f) => [f.c, f]));
const bornIn = (c, id) => { const f = F.get(c); return f.abroad && !f.home.includes(id.slice(0, 3)) ? f.abroad : f.born ?? -1e6; };
for (const [id, keys] of shares) {
  const out = [keys[0]];
  for (let i = 1; i < keys.length; i++) {
    const [a, u] = keys[i - 1], [b, w] = keys[i];
    const starts = Object.keys(w).filter((c) => !(u[c] > 0) && w[c] > 0 && !(CODES.get(c) !== c && u[CODES.get(c)] > 0)).map((c) => [c, Math.max(a, b - 200, bornIn(c, id))]).filter(([, y]) => y > a && y < b);
    const base = (y) => { const t = (y - a) / (b - a), o = {}; let s = 0; for (const c of new Set([...Object.keys(u), ...Object.keys(w)])) { const from = starts.find((x) => x[0] === c)?.[1] ?? a; const v = y <= from ? (from > a ? 0 : u[c] ?? 0) : (u[c] ?? 0) + ((w[c] ?? 0) - (u[c] ?? 0)) * (from > a ? (y - from) / (b - from) : t); if (v > 1e-9) { o[c] = v; s += v; } } if (!s) return null; for (const c of Object.keys(o)) o[c] *= 100 / s; return o; };
    if (Object.keys(u).length && starts.length) for (const y of [...new Set(starts.map((x) => x[1]))].sort((p, q) => p - q)) { const v = base(y); if (v) out.push([y || 1, v]); }
    out.push(keys[i]);
  }
  shares.set(id, out);
}
const missing = PLACES.filter((id) => !shares.has(id));
if (missing.length) (CHECK ? err : warn)(`${missing.length} places without shares: ${missing.slice(0, 200).join(' ')}`);
done();

/** A value of [[x, v]…] at x, in a straight line between its dates. */
const lerp = (list, x) => { if (x <= list[0][0]) return list[0][1]; for (let i = 1; i < list.length; i++) if (x <= list[i][0]) { const [a, u] = list[i - 1], [b, w] = list[i]; return u + ((w - u) * (x - a)) / (b - a); } return list.at(-1)[1]; };
/** A place's shares at a year. */
function mixAt(keys, y) {
  if (y <= keys[0][0]) return { ...keys[0][1] };
  for (let i = 1; i < keys.length; i++) if (y <= keys[i][0]) {
    const [a, u] = keys[i - 1], [b, w] = keys[i], t = (y - a) / (b - a), o = {};
    for (const k of new Set([...Object.keys(u), ...Object.keys(w)])) { const v = (u[k] ?? 0) * (1 - t) + (w[k] ?? 0) * t; if (v > 1e-9) o[k] = v; }
    return o;
  }
  return { ...keys.at(-1)[1] };
}
const PEOPLE = read(path.join(HERE, 'people.json'));
function basePop(c, y) {
  const more = PEOPLE.add[c];
  if (more && y < more.at(-1)[0]) return lerp(more, y) * 1e6;
  const a = pop.c[c], Y = pop.years;
  if (!a) return 0;
  if (y <= Y[0]) return a[0] ?? 0;
  for (let i = 1; i < Y.length; i++) if (y <= Y[i]) { const u = a[i - 1], w = a[i]; if (u == null || w == null) return u ?? w ?? 0; return u + ((w - u) * (y - Y[i - 1])) / (Y[i] - Y[i - 1]); }
  return a.at(-1) ?? 0;
}
/** What to multiply a country's people by (people.json): Maddison's figures for China and India before the 20th century. */
const groups = PEOPLE.groups;
const factorOf = new Map();
for (const g of groups) for (const c of g.of) factorOf.set(c, (y) => {
  const [y0] = g.p[0], [y1] = g.p.at(-1), at = (v) => (lerp(g.p, v) * 1e6) / g.of.reduce((s, k) => s + basePop(k, v), 0);
  if (y <= y0) return at(y0);
  return y <= y1 ? at(y) : y >= y1 + 4 ? 1 : at(y1) + ((1 - at(y1)) * (y - y1)) / 4;
});
const countryPop = (c, y) => basePop(c, y) * (factorOf.get(c)?.(y) ?? 1);
/** People in a place at a year. */
function people(id, y) {
  const c = id.slice(0, 3), n = countryPop(c, y);
  if (!units[id]) return n;
  let sum = 0; for (const u of split.get(c)) sum += lerp(units[u].w, y);
  return (n * lerp(units[id].w, y)) / sum;
}

// ---- 2010 and 2020 from Pew (Our World in Data) ----------------------------------------------------------------------
const PEW = { Christians: 'chr', Jews: 'jud', Muslims: 'isl', Hindus: 'hin', Buddhists: 'bud', Other: 'other', 'No religion': 'non' };
const FIRST = { chr: 'chr-oth', jud: 'jud', isl: 'isl-sun', hin: 'hin', bud: 'bud-mah', other: 'oth', non: 'non' };
const pewCat = (code) => { const f = CODES.get(code); return ['chr', 'jud', 'isl', 'hin', 'bud', 'non'].includes(f) ? f : 'other'; };
const pewRows = fs.readFileSync(path.join(HERE, 'pew.csv'), 'utf8').trim().split('\n').map((l) => l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/));
const head = pewRows.shift().map((x) => x.trim());
const pew = new Map();
for (const r of pewRows) {
  const o = Object.fromEntries(head.map((k, i) => [k, r[i]]));
  let id = o.Code === 'OWID_KOS' ? 'XKX' : o.Code;
  if (!pop.c[id]) continue;
  const v = {}; let sum = 0;
  for (const [k, c] of Object.entries(PEW)) { v[c] = Number(o[k] || 0); sum += v[c]; }
  for (const c of Object.keys(v)) v[c] = (v[c] * 100) / sum;
  if (!pew.has(id)) pew.set(id, {});
  pew.get(id)[o.Year] = v;
}
const off = [];
for (const [c, byYear] of pew) {
  const places = split.get(c) ?? [c];
  if (!places.every((p) => shares.has(p))) continue;
  const fixed = places.map(() => []);
  for (const ys of ['2010', '2020']) {
    const y = +ys, target = byYear[ys];
    if (!target) continue;
    const mixes = places.map((p) => mixAt(shares.get(p), y)), w = places.map((p) => people(p, y)), W = w.reduce((a, b) => a + b, 0) || 1;
    const now = {}; mixes.forEach((m, i) => { for (const [k, v] of Object.entries(m)) now[pewCat(k)] = (now[pewCat(k)] ?? 0) + (v * w[i]) / W; });
    for (const k of Object.keys(target)) { const d = target[k] - (now[k] ?? 0); if (Math.abs(d) > 12) off.push(`${c} ${y} ${k}: ${(now[k] ?? 0).toFixed(0)} here, ${target[k].toFixed(0)} in Pew`); }
    // The regions' shares fitted to the country's totals, keeping each region adding up to 100.
    for (let round = 0; round < 40; round++) {
      const tot = {}; mixes.forEach((m, i) => { for (const [k, v] of Object.entries(m)) tot[pewCat(k)] = (tot[pewCat(k)] ?? 0) + (v * w[i]) / W; });
      for (const [k, t] of Object.entries(target)) {
        if ((tot[k] ?? 0) > 1e-6) { for (const m of mixes) for (const code of Object.keys(m)) if (pewCat(code) === k) m[code] *= t / tot[k]; }
        else if (t > 0.005) for (const m of mixes) m[FIRST[k]] = (m[FIRST[k]] ?? 0) + t;
      }
      for (const m of mixes) { const s = Object.values(m).reduce((a, b) => a + b, 0) || 1; for (const k of Object.keys(m)) m[k] *= 100 / s; }
    }
    mixes.forEach((m, i) => fixed[i].push([y, m]));
  }
  places.forEach((p, i) => { if (fixed[i].length) shares.set(p, [...shares.get(p).filter(([y]) => y < 2005), ...fixed[i]]); });
}

// ---- Followers over time -------------------------------------------------------------------------------------------
const YEARS = [];
for (let y = -3000; y < -1000; y += 200) YEARS.push(y);
for (let y = -1000; y < 1; y += 50) YEARS.push(y || 1);
for (let y = 50; y < 1800; y += 25) YEARS.push(y);
for (let y = 1800; y <= 2020; y += 5) YEARS.push(y);
const have = PLACES.filter((p) => shares.has(p));
function worldAt(y) {
  const o = {}; let all = 0;
  for (const p of have) { const n = people(p, y); if (!n) continue; all += n; for (const [k, v] of Object.entries(mixAt(shares.get(p), y))) o[k] = (o[k] ?? 0) + (n * v) / 100; }
  return { all, o };
}
const at = arg('--at');
if (at) {
  const { all, o } = worldAt(+at), by = {};
  for (const [k, v] of Object.entries(o)) { const c = args.includes('--branches') ? k : CODES.get(k); by[c] = (by[c] ?? 0) + v; }
  console.log(`${at}: ${(all / 1e6).toFixed(1)} million`);
  for (const [k, v] of Object.entries(by).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(8)} ${(v / 1e6).toFixed(2).padStart(9)} M ${((100 * v) / all).toFixed(1).padStart(5)} %`);
  process.exit(0);
}
if (arg('--place')) { for (const [y, m] of shares.get(arg('--place')) ?? []) console.log(y, Object.entries(m).filter(([, v]) => v > 0.05).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')); process.exit(0); }
if (args.includes('--off')) { console.log(off.join('\n')); process.exit(0); }

const r1 = (v) => (v >= 10 ? Math.round(v) : v >= 1 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);
const outShares = {};
for (const p of have) {
  outShares[p] = shares.get(p).map(([y, m]) => {
    const list = Object.entries(m).map(([k, v]) => [k, r1(v)]).filter(([, v]) => v >= 0.05).sort((a, b) => b[1] - a[1]);
    return [y, Object.fromEntries(list)];
  });
}
const total = {};
const codes = [...CODES.keys()].filter((c, i, a) => a.indexOf(c) === i);
for (const c of codes) total[c] = [];
const everyone = [];
for (const y of YEARS) { const { all, o } = worldAt(y); everyone.push(+(all / 1e6).toFixed(1)); for (const c of codes) { const v = (o[c] ?? 0) / 1e6; total[c].push(v >= 100 ? Math.round(v) : +v.toFixed(v >= 1 ? 1 : 3)); } }
for (const c of codes) if (total[c].every((v) => !v)) delete total[c];
const index = {
  about: 'Religions through time (scripts/data/religions). faiths: the religions and their branches. units: the regions of split countries, with their part of its people over time. people: what to multiply a country’s people by, at years (people.json). add: people, in millions, where the population data has none. followers: millions at each of `years`, by code. profiles: the pages.',
  families: faiths.families, branches: faiths.branches,
  units: Object.fromEntries(Object.entries(units).map(([k, u]) => [k, { w: u.w }])),
  people: Object.fromEntries([...factorOf].map(([c, f]) => [c, YEARS.filter((y) => y >= 1 && y <= 1950).map((y) => [y, +f(y).toFixed(4)])])),
  add: PEOPLE.add,
  followers: { years: YEARS, all: everyone, by: total },
  profiles: [...profiles.values()].map((p) => ({ id: p.id, name: p.name, icon: p.icon, kind: p.kind, codes: p.codes, short: p.short, y: p.began.y, about: p.began.about, at: p.began.at, place: p.began.place, people: p.today.people, links: (p.links ?? []).map((l) => [l.id, l.how]) })),
};
const files = { 'index.json': JSON.stringify(index), 'shares.json': JSON.stringify({ about: 'What part of each place’s people followed what, in per cent, at its dates (straight lines between them). Written for Mundora from historians’ estimates; 2010 and 2020: Pew Research Center (2025) through Our World in Data (CC BY 4.0).', p: outShares }) };
for (const p of profiles.values()) files[`p/${p.id}.json`] = JSON.stringify(p);
// The names, in the code: they are translated with the app's other texts, and the options and the search box need them
// before the data has loaded.
const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`, two = (n) => `{ en: ${q(n.en)}, es: ${q(n.es)} }`;
const NAMES = path.join(ROOT, 'src/religions/names.ts');
const namesTs = `// Written by scripts/data/religions/build-religions.mjs (from faiths.json, units.json and the pages): do not edit.
export type T2 = { en: string; es: string };
/** The religions the map tells apart, and their icons. */
export const FAITHS: { c: string; icon: string; name: T2 }[] = [
${faiths.families.map((f) => `  { c: ${q(f.c)}, icon: ${q(f.icon)}, name: ${two(f.name)} },`).join('\n')}
];
/** The branches (one with its religion's own code: that religion's first centuries). */
export const BRANCHES: { c: string; name: T2 }[] = [
${faiths.branches.map((b) => `  { c: ${q(b.c)}, name: ${two(b.name)} },`).join('\n')}
];
/** The religions with a page. */
export const PAGES: { id: string; icon: string; name: T2 }[] = [
${[...profiles.values()].map((p) => `  { id: ${q(p.id)}, icon: ${q(p.icon)}, name: ${two(p.name)} },`).join('\n')}
];
/** The regions of the countries that are split. */
export const UNITS: Record<string, T2> = {
${Object.entries(units).map(([id, u]) => `  ${q(id)}: ${two({ en: u.n[0], es: u.n[1] })},`).join('\n')}
};
`;

// ---- The regions' shapes -------------------------------------------------------------------------------------------
async function shapes() {
  const { default: mapshaper } = await import('mapshaper');
  const { rewindTopology } = await import('../winding.mjs');
  const topo = read(path.join(ROOT, 'public/data/base/admin1.json'));
  const unitOf = (p) => {
    const mine = Object.entries(units);
    for (const [id, u] of mine) for (const n of [...(u.adm ?? []), ...(u.adm2 ?? [])]) { const [c, name] = n.includes(':') ? n.split(':') : [id.slice(0, 3), n]; if (p.a === c && p.n === name) return id; }
    const list = split.get(p.a);
    if (!list) return null;
    for (const id of list) { const b = units[id].box; if (b && p.lx >= b[0] && p.lx <= b[2] && p.ly >= b[1] && p.ly <= b[3]) return id; }
    const rest = list.find((id) => !units[id].adm && !units[id].box);
    if (!rest) err(`${p.a}: ${p.n} is in no region`);
    return rest ?? null;
  };
  const g = topo.objects.admin1.geometries;
  const kept = [];
  for (const x of g) { const id = unitOf(x.properties); if (id) kept.push({ ...x, properties: { id } }); }
  done();
  topo.objects = { units: { type: 'GeometryCollection', geometries: kept } };
  const res = await mapshaper.applyCommands('-i in.json -dissolve id -simplify 22% keep-shapes -clean -o out.json format=topojson quantization=20000', { 'in.json': JSON.stringify(topo) });
  const out = JSON.parse(Object.values(res)[0].toString());
  const name = Object.keys(out.objects)[0];
  out.objects = { units: out.objects[name] };
  rewindTopology(out);
  const got = new Set(out.objects.units.geometries.map((x) => x.properties.id));
  for (const id of Object.keys(units)) if (!got.has(id)) err(`${id} has no shape`);
  done();
  return JSON.stringify(out);
}

if (CHECK) {
  for (const f of faiths.families) if (f.profile && !profiles.has(f.profile)) err(`${f.c}: no profile ${f.profile}`);
  for (const [f, t] of Object.entries(files)) { const at = path.join(OUT, f); if (!fs.existsSync(at) || fs.readFileSync(at, 'utf8') !== t) err(`public/data/religions/${f} is out of date: run build-religions.mjs`); }
  if (!fs.existsSync(NAMES) || fs.readFileSync(NAMES, 'utf8') !== namesTs) err('src/religions/names.ts is out of date: run build-religions.mjs');
  for (const f of fs.existsSync(path.join(OUT, 'p')) ? fs.readdirSync(path.join(OUT, 'p')) : []) if (!files[`p/${f}`]) err(`public/data/religions/p/${f} has no profile`);
  const topo = path.join(OUT, 'units.json');
  if (!fs.existsSync(topo)) err('units.json missing: run with --shapes');
  else { const got = new Set(read(topo).objects.units.geometries.map((x) => x.properties.id)); for (const id of Object.keys(units)) if (!got.has(id)) err(`${id} has no shape: run with --shapes`); }
  done();
  console.log(`religions: ${profiles.size} profiles, ${have.length} places, ok`);
} else {
  fs.mkdirSync(path.join(OUT, 'p'), { recursive: true });
  for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(OUT, f), t);
  fs.writeFileSync(NAMES, namesTs);
  if (args.includes('--shapes') || !fs.existsSync(path.join(OUT, 'units.json'))) fs.writeFileSync(path.join(OUT, 'units.json'), await shapes());
  done();
  console.log(`religions: ${profiles.size} profiles, ${have.length} of ${PLACES.length} places; ${Object.entries(files).map(([f, t]) => (f.startsWith('p/') ? 0 : `${f} ${(t.length / 1024).toFixed(0)} KB`)).filter(Boolean).join(', ')}, units.json ${(fs.statSync(path.join(OUT, 'units.json')).size / 1024).toFixed(0)} KB${off.length ? `; ${off.length} far from Pew (--off)` : ''}`);
}
