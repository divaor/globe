// Life in the past (v0.69.0): checks the hand-written profiles (scripts/data/lifepast/past/*.json, README.md) and writes
// public/data/lifepast/past.json (the profiles) and public/data/lifepast/countries.json (Gapminder's and OWID's numbers by
// today's countries from 1800, and which of today's countries lie under each polity of the maps from 1800 on).
//
//   node scripts/data/lifepast/build-lifepast.mjs              # build (countries.json needs .cache/lifepast, see fetch-lifepast.mjs)
//   node scripts/data/lifepast/build-lifepast.mjs --check      # check the profiles, and that past.json is up to date
//   node scripts/data/lifepast/build-lifepast.mjs --coverage europe|mideast|asia|africa|americas|all
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import { geoArea, geoBounds, geoCentroid, geoContains } from 'd3-geo';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SRC = path.join(ROOT, 'scripts/data/lifepast/past');
const OUT = path.join(ROOT, 'public/data/lifepast');
const CACHE = path.join(ROOT, '.cache/lifepast');
const HIST = path.join(ROOT, 'public/data/history');
/** Gapminder's 2017 dollars per Maddison Project 2011 dollar (the median ratio over 509 country-years, 1820–2000). */
export const GM_PER_MPD = 1.34;

const GOV = ['band', 'chiefdom', 'city-states', 'kingdom', 'empire', 'theocracy', 'feudal', 'republic', 'democracy', 'nomads', 'colony', 'dictatorship'];
const FOOD = ['wheat', 'rice', 'millet', 'maize', 'roots', 'herding', 'fish', 'foraging', 'mixed'];
const FAMILY = ['indo-european', 'uralic', 'turkic', 'mongolic', 'tungusic', 'afro-asiatic', 'kartvelian', 'sino-tibetan', 'austroasiatic', 'kra-dai',
  'austronesian', 'dravidian', 'japonic', 'koreanic', 'niger-congo', 'nilo-saharan', 'khoisan', 'australian', 'eskimo-aleut', 'na-dene', 'algic',
  'iroquoian', 'siouan', 'uto-aztecan', 'mayan', 'oto-manguean', 'chibchan', 'quechuan', 'aymaran', 'arawakan', 'cariban', 'tupian', 'isolate', 'other'];
const NUM = { life: [15, 85], adult: [35, 85], child: [1, 75], gdp: [400, 70000], literacy: [0, 100], height: [145, 185], unfree: [0, 90], war: [0, 3], pop: [100, 2e9] };
// Characters at most, in English (Spanish may be 15% longer).
const TEXT = { govText: 160, foodText: 170, beliefs: 130, women: 170, daily: 240 };
const ENUM = { gov: GOV, food: FOOD, family: FAMILY };
const KEYS = new Set([...Object.keys(NUM), ...Object.keys(TEXT), ...Object.keys(ENUM), 'langs']);

const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const COVER = args.includes('--coverage') ? args[args.indexOf('--coverage') + 1] ?? 'all' : null;

// ---- The border maps ---------------------------------------------------------------------------------------------
const entities = JSON.parse(fs.readFileSync(path.join(HIST, 'entities.json'), 'utf8'));
const snaps = JSON.parse(fs.readFileSync(path.join(HIST, 'index.json'), 'utf8')).snapshots;
const mapCache = new Map();
/** A map's polities: name, area (km²), label point (the middle of its biggest part), features. */
function mapOf(year) {
  if (mapCache.has(year)) return mapCache.get(year);
  const s = snaps.find((x) => x.year === year);
  const t = JSON.parse(fs.readFileSync(path.join(HIST, s.file), 'utf8'));
  const list = [];
  for (const f of feature(t, t.objects.world).features) {
    const n = f.properties.n;
    if (!n) continue;
    let best = f, bestA = -1;
    if (f.geometry.type === 'MultiPolygon') for (const c of f.geometry.coordinates) {
      const g = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: c } }, a = geoArea(g);
      if (a > bestA) { bestA = a; best = g; }
    }
    list.push({ n, km2: geoArea(f) * 6371 * 6371, lp: geoCentroid(best), f });
  }
  mapCache.set(year, list);
  return list;
}
export const regionOf = ([lon, lat]) => {
  if (lon < -25) return 'americas';
  if (lon >= -25 && lon <= 55 && lat < 13) return 'africa';
  if (lon >= -25 && lon <= 60 && lat >= 35 && !(lon > 26 && lat < 42) && !(lon > 40 && lat < 45)) return 'europe';
  if (lon >= -25 && lon <= 90 && lat >= 13 && lat < 56 && !(lon > 75 && lat < 35)) return 'mideast';
  return 'asia';
};

// ---- The profiles ------------------------------------------------------------------------------------------------
const files = fs.existsSync(SRC) ? fs.readdirSync(SRC).filter((f) => f.endsWith('.json')).sort() : [];
const errors = [], warnings = [];
const profiles = [];
const isText = (v) => v && typeof v === 'object' && typeof v.en === 'string' && v.en.trim() && (v.es == null || typeof v.es === 'string');
function checkValues(where, v) {
  for (const [k, x] of Object.entries(v)) {
    if (!KEYS.has(k)) { errors.push(`${where}: unknown value "${k}"`); continue; }
    if (NUM[k]) { if (typeof x !== 'number' || x < NUM[k][0] || x > NUM[k][1]) errors.push(`${where}: ${k} ${x} out of ${NUM[k].join('–')}`); }
    else if (ENUM[k]) { if (!ENUM[k].includes(x)) errors.push(`${where}: ${k} "${x}" is not one of ${ENUM[k].join(', ')}`); }
    else if (TEXT[k]) {
      if (!isText(x)) errors.push(`${where}: ${k} needs {en, es}`);
      else for (const l of ['en', 'es']) { const max = Math.round(TEXT[k] * (l === 'es' ? 1.15 : 1)); if (x[l] && x[l].length > max) errors.push(`${where}: ${k}.${l} is ${x[l].length} characters (at most ${max})`); }
    } else if (k === 'langs') {
      if (!Array.isArray(x) || !x.length || x.length > 5 || !x.every((l) => isText(l) && l.en.length <= 40)) errors.push(`${where}: langs needs 1–5 {en, es} of at most 40 characters`);
    }
  }
}
for (const file of files) {
  let doc;
  try { doc = JSON.parse(fs.readFileSync(path.join(SRC, file), 'utf8')); } catch (e) { errors.push(`${file}: ${e.message}`); continue; }
  for (const p of doc.profiles ?? []) {
    const where = `${file} ${p.id ?? '?'}`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id ?? '')) errors.push(`${where}: bad id`);
    if (!isText(p.name) || p.name.en.length > 60) errors.push(`${where}: name needs {en, es} of at most 60 characters`);
    if (!Number.isInteger(p.from) || !Number.isInteger(p.to) || p.from > p.to || p.from < -12000 || p.to > 2026) errors.push(`${where}: from/to`);
    const names = p.names ?? [], areas = p.areas ?? [];
    if (!names.length && !areas.length) errors.push(`${where}: needs names or areas`);
    for (const n of names) {
      const e = entities[n];
      if (!e) {
        const low = n.toLowerCase(), near = Object.keys(entities).filter((k) => k.toLowerCase().includes(low.slice(0, 6))).slice(0, 4);
        errors.push(`${where}: "${n}" is on no map${near.length ? ` (maybe ${near.map((x) => `"${x}"`).join(', ')})` : ''}`);
      } else if (e.last < p.from || e.first > p.to) warnings.push(`${where}: "${n}" is on the maps ${e.first}–${e.last}, outside ${p.from}–${p.to}`);
    }
    const badBox = (b) => !Array.isArray(b) || b.length !== 4 || !b.every(Number.isFinite) || b[0] >= b[2] || b[1] >= b[3] || b[0] < -180 || b[2] > 180 || b[1] < -90 || b[3] > 90;
    for (const b of areas) if (badBox(b)) errors.push(`${where}: bad area ${JSON.stringify(b)}`);
    if (p.where != null && (!names.length || !Array.isArray(p.where) || !p.where.length || p.where.some(badBox))) errors.push(`${where}: "where" is a list of boxes, for a profile with names`);
    checkValues(`${where} base`, p.base ?? {});
    const eras = p.eras ?? [];
    if (!eras.length) errors.push(`${where}: needs eras`);
    eras.forEach((e, i) => {
      if (!Number.isInteger(e.from) || e.from < p.from || e.from > p.to || (i && e.from <= eras[i - 1].from)) errors.push(`${where} era ${i}: from ${e.from}`);
      const { from: _f, ...v } = e;
      checkValues(`${where} era ${e.from}`, v);
    });
    if (eras[0] && eras[0].from !== p.from) errors.push(`${where}: the first era starts at ${eras[0].from}, not at from ${p.from}`);
    // What every year before 1800 should have.
    for (const e of eras) {
      if (e.from >= 1800) continue;
      const v = { ...p.base, ...e };
      for (const k of ['gov', 'food', 'family', 'langs', 'life', 'gdp']) if (v[k] == null) errors.push(`${where} era ${e.from}: no ${k}`);
    }
    const src = p.sources ?? [];
    if (!src.length || src.length > 5) errors.push(`${where}: 1–5 sources`);
    for (const s of src) if (/wikipedia|wikidata/i.test(s)) errors.push(`${where}: no Wikipedia as a source`);
    profiles.push({ ...p, file });
  }
}
const ids = new Map();
for (const p of profiles) { if (ids.has(p.id)) errors.push(`${p.file} ${p.id}: id also in ${ids.get(p.id)}`); ids.set(p.id, p.file); }
// A name in two profiles for the same years.
const byName = new Map();
for (const p of profiles) for (const n of p.names ?? []) { if (!byName.has(n)) byName.set(n, []); byName.get(n).push(p); }
// Unless both hold it only in boxes of their own (`where`): a map's name for far-apart places.
const meet = (x, y) => x[0] <= y[2] && y[0] <= x[2] && x[1] <= y[3] && y[1] <= x[3];
for (const [n, list] of byName) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
  const a = list[i], b = list[j];
  if (a.from > b.to || b.from > a.to) continue;
  if (a.where && b.where && !a.where.some((x) => b.where.some((y) => meet(x, y)))) continue;
  errors.push(`"${n}" is in ${a.id} and ${b.id} for the same years${a.where && b.where ? ' and places' : ''}`);
}

/** The profile of a polity of a map (the same rule as src/then/lifepast.ts). */
export function profileOf(n, lp, year) {
  const inBox = (b) => lp[0] >= b[0] && lp[0] <= b[2] && lp[1] >= b[1] && lp[1] <= b[3];
  for (const p of byName.get(n) ?? []) if (p.from <= year && year <= p.to && (!p.where || p.where.some(inBox))) return p;
  let best = null, bestA = Infinity;
  for (const p of profiles) {
    if (!p.areas || p.from > year || year > p.to) continue;
    for (const b of p.areas) {
      if (lp[0] < b[0] || lp[0] > b[2] || lp[1] < b[1] || lp[1] > b[3]) continue;
      const a = (b[2] - b[0]) * (b[3] - b[1]);
      if (a < bestA) { bestA = a; best = p; }
    }
  }
  return best;
}

if (COVER) {
  const years = snaps.map((s) => s.year).filter((y) => y >= -10000 && y <= 1900);
  const left = new Map();
  console.log(`${profiles.length} profiles in ${files.length} files`);
  for (const y of years) {
    let all = 0, got = 0;
    for (const s of mapOf(y)) {
      if (COVER !== 'all' && regionOf(s.lp) !== COVER) continue;
      all += s.km2;
      if (profileOf(s.n, s.lp, y)) got += s.km2;
      else { const e = left.get(s.n) ?? { km2: 0, years: [] }; e.km2 += s.km2; e.years.push(y); left.set(s.n, e); }
    }
    if (all) console.log(`${String(y).padStart(6)}  ${(got / all * 100).toFixed(0).padStart(3)}% of the area`);
  }
  const top = [...left].sort((a, b) => b[1].km2 - a[1].km2).slice(0, 40);
  if (top.length) console.log(`\nNot covered yet, biggest first:\n${top.map(([n, e]) => `  ${n} (${e.years.join(', ')})`).join('\n')}`);
}
for (const w of warnings) console.warn(`warning: ${w}`);
if (errors.length) { for (const e of errors) console.error(`error: ${e}`); console.error(`${errors.length} errors`); process.exit(1); }
if (COVER) process.exit(0);

// ---- past.json ---------------------------------------------------------------------------------------------------
const two = (t) => (t.es && t.es !== t.en ? [t.en, t.es] : [t.en]);
function pack(v) {
  const o = {};
  for (const [k, x] of Object.entries(v)) {
    if (k === 'from') continue;
    if (TEXT[k]) o[k] = two(x);
    else if (k === 'langs') o[k] = x.map(two);
    else if (k === 'gdp') o[k] = Math.round(x * GM_PER_MPD / 10) * 10;
    else o[k] = x;
  }
  return o;
}
const past = {
  about: 'Life in the past (v0.69.0): how people lived in the polities of the border maps, written for the app from historians’ estimates (scripts/data/lifepast/past/*.json). gdp is in Gapminder’s 2017 international dollars (Maddison Project 2011 dollars × 1.34). See scripts/data/lifepast/README.md.',
  v: 1,
  p: profiles.sort((a, b) => a.from - b.from || a.id.localeCompare(b.id)).map((p) => ({
    id: p.id, n: two(p.name), ...(p.names?.length ? { names: p.names } : {}), ...(p.areas?.length ? { areas: p.areas } : {}), ...(p.where ? { where: p.where } : {}),
    from: p.from, to: p.to, base: pack(p.base ?? {}), e: p.eras.map((e) => ({ f: e.from, ...pack(e) })), src: p.sources,
  })),
};
const pastTxt = JSON.stringify(past) + '\n';
if (CHECK) {
  const have = fs.existsSync(path.join(OUT, 'past.json')) ? fs.readFileSync(path.join(OUT, 'past.json'), 'utf8') : '';
  if (have !== pastTxt) { console.error('public/data/lifepast/past.json is out of date: run node scripts/data/lifepast/build-lifepast.mjs'); process.exit(1); }
  const c = JSON.parse(fs.readFileSync(path.join(OUT, 'countries.json'), 'utf8'));
  if (!c.years?.length || !c.lex || !c.gdp || !c.w) { console.error('public/data/lifepast/countries.json is broken'); process.exit(1); }
  console.log(`Life in the past: ${profiles.length} profiles OK`);
  process.exit(0);
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'past.json'), pastTxt);
console.log(`past.json: ${profiles.length} profiles, ${(pastTxt.length / 1024).toFixed(0)} KB`);

// ---- countries.json ----------------------------------------------------------------------------------------------
if (!fs.existsSync(path.join(CACHE, 'gm-lex.csv'))) { console.log('no .cache/lifepast downloads: countries.json not rebuilt (run fetch-lifepast.mjs)'); process.exit(0); }
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-meta.json'), 'utf8'));
const LAST = 2025;
const YEARS = [];
for (let y = 1800; y <= LAST; y += 5) YEARS.push(y);
function series(file, col, f = (x) => x) {
  const rows = fs.readFileSync(path.join(CACHE, file), 'utf8').trim().split('\n');
  const head = rows[0].split(','), ci = head.indexOf(col);
  const by = {};
  for (const r of rows.slice(1)) {
    const p = r.split(','), iso = p[0].toUpperCase(), t = +p[1], v = +p[ci];
    if (!meta[iso] || !Number.isFinite(v)) continue;
    (by[iso] ??= {})[t] = v;
  }
  const out = {};
  for (const [iso, m] of Object.entries(by)) out[iso] = YEARS.map((y) => (m[y] == null ? null : f(m[y])));
  return out;
}
const round = (d) => (x) => Math.round(x * 10 ** d) / 10 ** d;
const lex = series('gm-lex.csv', 'lex', round(1));
const gdp = series('gm-gdp.csv', 'gdp_pcap', (x) => Math.round(x / 10) * 10);
const child = series('gm-child.csv', 'child_mortality_0_5_year_olds_dying_per_1000_born', (x) => Math.round(x) / 10);
// OWID's regimes: 0 closed autocracy, 1 electoral autocracy, 2 electoral democracy, 3 liberal democracy.
const REG = { 'Closed autocracy': 0, 'Electoral autocracy': 1, 'Electoral democracy': 2, 'Liberal democracy': 3 };
const regime = {};
{
  const rows = fs.readFileSync(path.join(CACHE, 'owid-regime.csv'), 'utf8').trim().split('\n').slice(1);
  const by = {};
  for (const r of rows) {
    const p = r.split(','), iso = p[1], t = +p[2], v = REG[p[p.length - 1]];
    if (!meta[iso] || v == null) continue;
    (by[iso] ??= {})[t] = v;
  }
  for (const [iso, m] of Object.entries(by)) {
    const ys = Object.keys(m).map(Number).sort((a, b) => a - b);
    regime[iso] = YEARS.map((y) => { let v = null; for (const t of ys) { if (t > y) break; v = m[t]; } return v; });
  }
}

// Today's countries under each polity of the maps from 1800, weighted by their people then (HYDE/OWID, then/population.json).
const pop = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/then/population.json'), 'utf8'));
const popAt = (iso, y) => {
  const ys = pop.years, v = pop.c[iso];
  if (!v) return null;
  let i = ys.findIndex((x) => x >= y);
  if (i < 0) i = ys.length - 1;
  return v[i] ?? v.find((x) => x != null) ?? null;
};
const ct = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-50m.json'), 'utf8'));
const countries = feature(ct, ct.objects.countries).features.map((f) => ({ id: f.id ?? f.properties.id, f, b: geoBounds(f) }));
const inBox = (b, [x, y]) => y >= b[0][1] && y <= b[1][1] && (b[0][0] <= b[1][0] ? x >= b[0][0] && x <= b[1][0] : x >= b[0][0] || x <= b[1][0]);
const STEP = 0.5;
const grid = []; // land cells: [lon, lat, country, cell km²]
for (let lat = -60 + STEP / 2; lat < 84; lat += STEP) for (let lon = -180 + STEP / 2; lon < 180; lon += STEP) {
  const p = [lon, lat];
  const c = countries.find((x) => inBox(x.b, p) && geoContains(x.f, p));
  if (c) grid.push([lon, lat, c.id, (STEP * 111.2) ** 2 * Math.cos(lat * Math.PI / 180)]);
}
const cellsOf = {};
for (const g of grid) cellsOf[g[2]] = (cellsOf[g[2]] ?? 0) + g[3];
const w = {};
for (const s of snaps.filter((x) => x.year >= 1800)) {
  const polities = mapOf(s.year).map((x) => ({ ...x, b: geoBounds(x.f) }));
  const acc = new Map();
  for (const g of grid) {
    const p = [g[0], g[1]];
    const hit = polities.find((x) => inBox(x.b, p) && geoContains(x.f, p));
    if (!hit) continue;
    const share = popAt(g[2], s.year) ?? 0;
    if (!share) continue;
    const m = acc.get(hit.n) ?? new Map();
    m.set(g[2], (m.get(g[2]) ?? 0) + (g[3] / cellsOf[g[2]]) * share);
    acc.set(hit.n, m);
  }
  const out = {};
  for (const [n, m] of acc) {
    const tot = [...m.values()].reduce((a, b) => a + b, 0);
    const list = [...m].map(([iso, v]) => [iso, v / tot]).filter((x) => x[1] >= 0.02).sort((a, b) => b[1] - a[1]);
    const t2 = list.reduce((a, b) => a + b[1], 0);
    out[n] = list.map(([iso, v]) => [iso, Math.round((v / t2) * 100) / 100]);
  }
  w[s.year] = out;
  console.log(`weights ${s.year}: ${Object.keys(out).length} polities`);
}
const countriesOut = {
  about: 'Life in the past (v0.69.0), by today’s countries: life expectancy at birth (lex, years), income per person (gdp, 2017 international dollars, prices adjusted) and children dying before 5 (child, %) from Gapminder Fast Track (CC BY 4.0); regime from Our World in Data, “Political regime” (Regimes of the World by Lührmann, Tannenberg and Lindberg, from V-Dem; CC BY 4.0): 0 closed autocracy, 1 electoral autocracy, 2 electoral democracy, 3 liberal democracy. years: every fifth year. w: for each map from 1800, today’s countries under each polity with their share of its people.',
  years: YEARS, lex, gdp, child, regime, w,
};
fs.writeFileSync(path.join(OUT, 'countries.json'), JSON.stringify(countriesOut) + '\n');
console.log(`countries.json: ${(fs.statSync(path.join(OUT, 'countries.json')).size / 1024).toFixed(0)} KB`);
