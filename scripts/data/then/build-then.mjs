// Time machine: the open data the app reads from public/data/then/. Every download is kept in .cache/then, so a
// second run asks nothing again and writes the same files.
//
//   NODE_USE_ENV_PROXY=1 node scripts/data/then/build-then.mjs            everything
//   NODE_USE_ENV_PROXY=1 node scripts/data/then/build-then.mjs world      (or population, eruptions, ice): one file
//
// Every time is `x`, the astronomical calendar year (0 is 1 BCE, -9999 is 10,000 BCE; fractions allowed). A source
// dated in years before present (BP, before 1950) becomes x = 1950 - BP. Every list is sorted by x.
//
//   world.json       the whole planet through time: people (OWID: HYDE 3.3, Gapminder, UN WPP), carbon dioxide (the
//                    Antarctic ice cores' 800,000-year composite, then Mauna Loa from 1959), the global mean
//                    temperature against 1850-1900 (HadCRUT5 from 1850, Temp12k for the last 12,000 years, EPICA Dome
//                    C's Antarctic temperature halved before that: an approximation, stitched so there is no jump),
//                    and sea level against today (Spratt & Lisiecki 2016, 798,000 years).
//   population.json  people per country on today's borders (OWID), with the app's country ids.
//   eruptions.json   every confirmed Holocene eruption of the Smithsonian's Global Volcanism Program, with its volcano.
//   ice.json         the ice sheets of the last Ice Age as TopoJSON, one object per time slice: North America from
//                    Dyke (2004) via Natural Resources Canada (radiocarbon slices put on calendar years, 21.8-0.93 ka),
//                    Eurasia from DATED-1 (Hughes et al. 2016, PANGAEA; most-credible margins, 31-10 ka).
//   SOURCES.md       (written by hand) the sources, licences and what was done to them.
//
// Wikimedia's sites are never asked.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import mapshaper from 'mapshaper';
import { feature } from 'topojson-client';
import { geoArea } from 'd3-geo';
import { rewindTopology } from '../winding.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'public/data/then');
const CACHE = path.join(ROOT, '.cache/then');
const UA = 'AtlasGlobe-research/1.0 (https://example.org)';
const write = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d) + '\n'); };
const kb = (f) => `${Math.round(fs.statSync(f).size / 1024)} KB`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A download, kept in the cache (binary when `bin`). At most three tries; a server that says it is busy (503, 429)
 *  gets a few minutes' rest before the next. */
async function get(url, name, bin = false) {
  const f = path.join(CACHE, name);
  if (fs.existsSync(f)) return bin ? fs.readFileSync(f) : fs.readFileSync(f, 'utf8');
  for (let i = 0; i < 3; i++) {
    let busy = false;
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA } });
      busy = r.status === 503 || r.status === 429;
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      const b = Buffer.from(await r.arrayBuffer());
      fs.mkdirSync(CACHE, { recursive: true });
      fs.writeFileSync(f, b);
      return bin ? b : b.toString('utf8');
    } catch (e) {
      if (i === 2) throw e;
      console.warn(`  ${e.message}; trying again in ${busy ? '3 minutes' : '10 seconds'}`);
      await sleep(busy ? 180000 : 10000);
    }
  }
}

/** Rounding helpers: to `d` decimals, and to three significant figures. */
const r = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
const sig3 = (v) => (v === 0 ? 0 : Number(v.toPrecision(3)));

/** Data lines of a text table: every line that is not a comment, split on white space, all numbers. */
const table = (txt, cols) => txt.split('\n').filter((l) => !l.startsWith('#')).map((l) => l.trim().split(/\s+/).map(Number))
  .filter((v) => v.length >= cols && v.slice(0, cols).every(Number.isFinite));

/** Largest-Triangle-Three-Buckets: `n` of the points that keep the line's shape (its peaks and troughs). */
function lttb(pts, n) {
  if (pts.length <= n) return pts;
  const out = [pts[0]];
  const size = (pts.length - 2) / (n - 2);
  let a = 0;
  for (let i = 0; i < n - 2; i++) {
    const s = Math.floor(i * size) + 1, e = Math.floor((i + 1) * size) + 1;
    const ns = e, ne = Math.min(Math.floor((i + 2) * size) + 1, pts.length);
    let ax = 0, ay = 0;
    for (let j = ns; j < ne; j++) { ax += pts[j][0]; ay += pts[j][1]; }
    ax /= ne - ns; ay /= ne - ns;
    let best = -1, pick = s;
    for (let j = s; j < e; j++) {
      const area = Math.abs((pts[a][0] - ax) * (pts[j][1] - pts[a][1]) - (pts[a][0] - pts[j][0]) * (ay - pts[a][1]));
      if (area > best) { best = area; pick = j; }
    }
    out.push(pts[pick]);
    a = pick;
  }
  out.push(pts.at(-1));
  return out;
}

/** Every point's x must be larger than the one before. */
function ascending(name, pts) {
  for (let i = 1; i < pts.length; i++) if (!(pts[i][0] > pts[i - 1][0])) throw new Error(`${name}: x not ascending at ${pts[i - 1][0]}, ${pts[i][0]}`);
}

/** The value of a series at x, by straight lines between its points. */
function at(pts, x) {
  let i = pts.findIndex((p) => p[0] >= x);
  if (i < 0) return pts.at(-1)[1];
  if (i === 0) return pts[0][1];
  const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

// ---- Our World in Data: population ----------------------------------------------------------------------------------
const OWID_URL = 'https://ourworldindata.org/grapher/population.csv?v=1&csvType=full&useColumnShortNames=true';

/** OWID's population file as rows { entity, code, year, pop } (population_historical: HYDE 3.3 to 1799, Gapminder to
 *  1949, UN WPP 2024 from 1950). */
async function owid() {
  const csv = (await get(OWID_URL, 'owid-population.csv')).trim().split('\n');
  const head = csv[0].split(',');
  if (head.join() !== 'entity,code,year,population_historical') throw new Error(`OWID: unexpected columns ${head}`);
  return csv.slice(1).map((l) => {
    const m = l.match(/^("(?:[^"]|"")*"|[^,]*),([^,]*),(-?\d+),(.*)$/);
    if (!m) throw new Error(`OWID: cannot read ${l}`);
    return { entity: m[1].replace(/^"|"$/g, '').replace(/""/g, '"'), code: m[2], year: Number(m[3]), pop: m[4] === '' ? null : Number(m[4]) };
  });
}

// ---- world.json ---------------------------------------------------------------------------------------------------
async function world() {
  // People.
  const rows = await owid();
  const pop = rows.filter((w) => w.code === 'OWID_WRL' && w.pop != null).map((w) => [w.year, sig3(w.pop)]).sort((a, b) => a[0] - b[0]);
  ascending('pop', pop);

  // Carbon dioxide: the ice cores to 1958, every point of the last 2,000 years and the older ones thinned to keep
  // the line's shape; then Mauna Loa's annual means.
  const ice = table(await get('https://www.ncei.noaa.gov/pub/data/paleo/icecore/antarctica/antarctica2015co2composite.txt', 'antarctica2015co2composite.txt'), 2)
    .map(([bp, ppm]) => [Math.round(1950 - bp), ppm]).filter(([x]) => x < 1959).sort((a, b) => a[0] - b[0]);
  // Two samples can share a rounded year: average them.
  const iceU = [];
  for (const p of ice) {
    const last = iceU.at(-1);
    if (last && last[0] === p[0]) { last[1] = (last[1] * last[2] + p[1]) / (last[2] + 1); last[2]++; } else iceU.push([p[0], p[1], 1]);
  }
  const recent = iceU.filter(([x]) => x >= -50), old = iceU.filter(([x]) => x < -50);
  const iceThin = [...lttb(old, 1500 - recent.length), ...recent].map(([x, v]) => [x, r(v, 1)]);
  const mlo = table(await get('https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_annmean_mlo.txt', 'co2_annmean_mlo.txt'), 2).map(([y, v]) => [y, r(v, 1)]);
  const co2 = [...iceThin, ...mlo];
  ascending('co2', co2);

  // Temperature against 1850-1900. HadCRUT5 (against 1961-1990) moved onto 1850-1900.
  const had = (await get('https://www.metoffice.gov.uk/hadobs/hadcrut5/data/HadCRUT.5.0.2.0/analysis/diagnostics/HadCRUT.5.0.2.0.analysis.summary_series.global.annual.csv', 'hadcrut5-global-annual.csv'))
    .trim().split('\n').slice(1).map((l) => l.split(',').map(Number)).filter((v) => Number.isFinite(v[0]) && Number.isFinite(v[1]));
  const base = had.filter(([y]) => y >= 1850 && y <= 1900);
  if (base.length !== 51) throw new Error(`HadCRUT5: ${base.length} years in 1850-1900`);
  const baseMean = base.reduce((s, v) => s + v[1], 0) / base.length;
  const hadcrut = had.map(([y, v]) => [y, r(v - baseMean, 2)]);
  // Temp12k (Kaufman et al. 2020): the global median of all methods, against 1800-1900 (taken as pre-industrial),
  // before 1850.
  const k = (await get('https://www.ncei.noaa.gov/pub/data/paleo/reconstructions/kaufman2020/temp12k_allmethods_percentiles.csv', 'temp12k_allmethods_percentiles.csv')).trim().split('\n');
  const kh = k[0].split(',').map((s) => s.trim());
  const [kAge, kMed] = [kh.indexOf('ages'), kh.indexOf('global_median')];
  if (kAge < 0 || kMed < 0) throw new Error(`Temp12k: unexpected columns ${kh}`);
  const temp12k = k.slice(1).map((l) => l.split(',').map(Number)).map((v) => [Math.round(1950 - v[kAge]), r(v[kMed], 2)])
    .filter(([x]) => x < 1850).sort((a, b) => a[0] - b[0]);
  const oldest12k = temp12k[0];
  // EPICA Dome C (Jouzel et al. 2007): Antarctic temperature against the last 1,000 years, halved as a rough global
  // value, older than 12,000 years BP, as 1,000-year means; moved so that its value at 12 ka (the mean of 11.75-12.25
  // ka) meets Temp12k's oldest value.
  const edc = table(await get('https://www.ncei.noaa.gov/pub/data/paleo/icecore/antarctica/epica_domec/edc3deuttemp2007.txt', 'edc3deuttemp2007.txt'), 5)
    .map((v) => [v[2], v[4] / 2]);
  const near12 = edc.filter(([bp]) => bp >= 11750 && bp <= 12250);
  const edc12 = near12.reduce((s, v) => s + v[1], 0) / near12.length;
  const shift = oldest12k[1] - edc12;
  const bins = new Map();
  for (const [bp, t] of edc) {
    if (bp < 12000) continue;
    const b = Math.floor((bp - 12000) / 1000);
    if (!bins.has(b)) bins.set(b, [0, 0, 0]);
    const s = bins.get(b); s[0] += bp; s[1] += t; s[2]++;
  }
  const edcHalf = [...bins.values()].map(([bp, t, n]) => [Math.round(1950 - bp / n), r(t / n + shift, 2)]).sort((a, b) => a[0] - b[0]);
  if (edcHalf.length > 800) throw new Error(`EDC: ${edcHalf.length} points`);
  const temp = [...edcHalf, ...temp12k, ...hadcrut];
  ascending('temp', temp);
  const tempNote = [[edcHalf[0][0], edcHalf.at(-1)[0], 'edc-half'], [temp12k[0][0], temp12k.at(-1)[0], 'temp12k'], [hadcrut[0][0], hadcrut.at(-1)[0], 'hadcrut5']];

  // Sea level against today (Spratt & Lisiecki 2016, the 0-798 ka stack): 1 ka steps; today is 0 at 1950, and the
  // ~0.2 m the sea has risen since 1900 is put at 2026.
  const sl = (await get('https://www.ncei.noaa.gov/pub/data/paleo/contributions_by_author/spratt2016/spratt2016.txt', 'spratt2016.txt'))
    .split('\n').filter((l) => !l.startsWith('#') && l.trim());
  const sh = sl[0].split('\t').map((s) => s.trim());
  const [sAge, sLong] = [sh.indexOf('age_calkaBP'), sh.indexOf('SeaLev_longPC1')];
  if (sAge < 0 || sLong < 0) throw new Error(`Spratt 2016: unexpected columns ${sh}`);
  const sea = sl.slice(1).map((l) => l.split('\t').map(Number)).filter((v) => Number.isFinite(v[sAge]) && Number.isFinite(v[sLong]))
    .map((v) => [Math.round(1950 - v[sAge] * 1000), v[sAge] === 0 ? 0 : r(v[sLong], 1)]).sort((a, b) => a[0] - b[0])
    // The stack's last 5,000 years (+1.9 to +7.7 m) are noise: the sea has been within a couple of metres of today since
    // about 6 ka (Lambeck et al. 2014, PNAS 111:15296). From its 6 ka value the line runs straight to today's 0.
    .filter((p) => p[0] <= 1950 - 6000 || p[0] === 1950);
  sea.push([2026, 0.2]);
  ascending('sea', sea);

  const about = 'The whole planet through time; x is the astronomical year (0 = 1 BCE, -9999 = 10,000 BCE), dates in years before present (BP) are x = 1950 - BP. '
    + 'pop: people in the world, Our World in Data "Population" (population_historical; CC BY 4.0), from HYDE 3.3 (to 1799), Gapminder (1800-1949) and UN World Population Prospects 2024 (1950-), 3 significant figures; OWID\'s years are used as x. '
    + `co2: carbon dioxide in ppm, the Antarctic ice-core composite of Bereiter et al. 2015 (NOAA NCEI, public domain; gas ages), every sample of the last 2,000 years and the older ones thinned to ${iceThin.length} in all by largest-triangle-three-buckets, to 1958; then the Mauna Loa annual means from 1959 (NOAA GML, Lan, Tans & Thoning; public domain). `
    + `temp: global mean surface temperature in degrees C against 1850-1900. From 1850, HadCRUT5.0.2.0 annual global means (Met Office Hadley Centre and Climatic Research Unit, Open Government Licence v3), moved from their 1961-1990 baseline by ${r(-baseMean, 3)} C. `
    + 'From 12,000 BP to 1750, Temp12k (Kaufman et al. 2020, Scientific Data 7:201; NOAA NCEI) global median of all five methods in 100-year steps, which is against 1800-1900, taken here as pre-industrial. '
    + `Before 12,000 BP, an approximation: EPICA Dome C temperature (Jouzel et al. 2007, Science 317:793; EDC3 ages; Antarctic, against the last 1,000 years) divided by two for a rough global value, as 1,000-year means, all moved by ${r(shift, 2)} C so that its value at 12 ka (${r(edc12, 2)} C, the mean of 11.75-12.25 ka) meets Temp12k's oldest (${oldest12k[1]} C at 12 ka); tempNote says which source covers which years. `
    + 'sea: global mean sea level in metres against today, Spratt & Lisiecki 2016 (Climate of the Past 12:1079; NOAA NCEI), the 0-798 ka stack (SeaLev_longPC1) in 1,000-year steps on the LR04 age model; its youngest point (+9.0 m in the stack) is set to 0 at 1950, and [2026, 0.2] adds the ~0.2 m the sea has risen since 1900 (IPCC AR6, 1901-2018). The stack\'s error is about 10 m (1 sigma) and it smooths short peaks: its 1-5 ka values (0 to +7.7 m) are noise and are left out, so the line runs straight from its 6 ka value (-2 m) to today (the sea has been within a couple of metres of today since then, Lambeck et al. 2014); the last interglacial peaks at only +0.4 m (121 ka), where corals give +6 to +9 m.';
  write(path.join(OUT, 'world.json'), { about, pop, co2, temp, tempNote, sea });

  // Checks.
  const say = (name, pts, xs) => console.log(`  ${name}: ${pts.length} points, ${pts[0][0]}..${pts.at(-1)[0]}; ${xs.map((x) => `${x}: ${r(at(pts, x), 2)}`).join(', ')}`);
  console.log(`world.json: ${kb(path.join(OUT, 'world.json'))}`);
  say('pop', pop, [-10000, 0, 1500, 1900, 2023]);
  say('co2', co2, [-798000, -19000, 0, 1800, 1958, 2024]);
  say('temp', temp, [-120000, -19000, -10050, -10000, -4000, 1750, 1850, 2024]);
  say('sea', sea, [-123000, -18000, 0, 1950, 2026]);
  console.log(`  temp: HadCRUT5 1850-1900 mean ${r(baseMean, 3)} C (1961-1990); EDC/2 at 12 ka ${r(edc12, 2)}, shift ${r(shift, 2)}; ice-core CO2 ${iceThin.length} points (${recent.length} of the last 2,000 years)`);
  const lgm = temp.filter(([x]) => x >= -24000 && x <= -17000);
  console.log(`  temp at the Last Glacial Maximum (26-19 ka BP): ${r(Math.min(...lgm.map((p) => p[1])), 2)}..${r(Math.max(...lgm.map((p) => p[1])), 2)} C; sea: lowest ${Math.min(...sea.map((p) => p[1]))} m, highest ${Math.max(...sea.map((p) => p[1]))} m`);
}

// ---- population.json ----------------------------------------------------------------------------------------------
/** OWID codes for entities the app has under another id. */
const OWID_TO_APP = { OWID_KOS: 'XKX' };
/** Places OWID counts on their own that are part of a bigger country in the app's map (Natural Earth): added to it. */
const OWID_ADD_TO = { GUF: 'FRA', GLP: 'FRA', MTQ: 'FRA', MYT: 'FRA', REU: 'FRA', SJM: 'NOR', BES: 'NLD', TKL: 'NZL' };

/** A number as short as JSON allows: 1440000000 is written 144e7 (JSON.parse reads it back the same). */
function shortNum(v) {
  if (v == null) return 'null';
  const s = String(v), m = s.match(/^(-?\d*?[1-9])(0+)$/);
  const e = m ? `${m[1]}e${m[2].length}` : s;
  return e.length < s.length ? e : s;
}

async function population() {
  const rows = await owid();
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-meta.json'), 'utf8'));
  const appIds = new Set(Object.keys(meta));
  const byId = new Map(), unmapped = new Map();
  for (const w of rows) {
    if (w.pop == null) continue;
    const id = OWID_TO_APP[w.code] ?? w.code;
    if (!appIds.has(id)) { if (!OWID_ADD_TO[w.code]) unmapped.set(w.code || `(${w.entity})`, w.entity); continue; }
    if (!byId.has(id)) byId.set(id, new Map());
    byId.get(id).set(w.year, w.pop);
  }
  // Overseas departments and the like, added to the country that holds them, in the years that country has a value.
  for (const w of rows) {
    const to = OWID_ADD_TO[w.code];
    if (w.pop == null || !to || appIds.has(w.code)) continue;
    const m = byId.get(to);
    if (m?.has(w.year)) m.set(w.year, m.get(w.year) + w.pop);
  }
  const perYear = new Map();
  for (const m of byId.values()) for (const y of m.keys()) perYear.set(y, (perYear.get(y) ?? 0) + 1);
  const last = Math.max(...perYear.keys());
  const years = [...perYear].filter(([y, n]) => y >= -10000 && y < 1950 && n >= 100).map(([y]) => y);
  for (let y = 1950; y <= 2020; y += 10) years.push(y);
  if (last > 2020) years.push(last);
  years.sort((a, b) => a - b);
  const c = {};
  for (const id of [...byId.keys()].sort()) c[id] = years.map((y) => (byId.get(id).has(y) ? sig3(byId.get(id).get(y)) : null));
  const about = 'People per country through history, on today\'s borders: Our World in Data "Population" (population_historical; CC BY 4.0), which joins HYDE 3.3 (to 1799), Gapminder (1800-1949) and UN World Population Prospects 2024 (1950-). '
    + 'years: x, the astronomical year (OWID\'s years as given); every year before 1950 that OWID has for at least 100 of the app\'s countries, every tenth year 1950-2020, and the last year. '
    + 'c: for each country (the app\'s ids, as in base/countries-meta.json) the number of people in each of those years, to 3 significant figures, or null where OWID has no value; numbers are written short (144e7 is 1,440,000,000). '
    + 'Kosovo is OWID_KOS; French Guiana, Guadeloupe, Martinique, Mayotte and Reunion are added to France, Svalbard and Jan Mayen to Norway, Bonaire, Sint Eustatius and Saba to the Netherlands and Tokelau to New Zealand, as on the app\'s map. Long-ago values are model estimates (HYDE), not counts.';
  const f = path.join(OUT, 'population.json');
  const text = `{"about":${JSON.stringify(about)},"years":${JSON.stringify(years)},"c":{${Object.entries(c).map(([id, v]) => `${JSON.stringify(id)}:[${v.map(shortNum).join(',')}]`).join(',')}}}\n`;
  if (JSON.stringify(JSON.parse(text)) !== JSON.stringify({ about, years, c })) throw new Error('population: short numbers do not read back');
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(f, text);
  // Checks.
  const missing = [...appIds].filter((id) => !byId.has(id)).sort();
  const historic = [...unmapped].filter(([code]) => !code.startsWith('OWID_') && !code.startsWith('(')).map(([code, e]) => `${code} ${e}`);
  console.log(`population.json: ${Object.keys(c).length} countries, ${years.length} years (${years[0]}..${years.at(-1)}), ${kb(f)}`);
  console.log(`  OWID entities not mapped: ${[...unmapped].map(([code, e]) => `${code}=${e}`).join('; ')}`);
  if (historic.length) console.log(`  (ISO codes the app does not have: ${historic.join(', ')})`);
  console.log(`  app ids with no data: ${missing.map((id) => `${id} ${meta[id].n}`).join(', ')}`);
  for (const id of ['IND', 'CHN', 'USA', 'FRA']) console.log(`  ${id}: ${[-10000, 0, 1500, 1900, 2023].map((y) => `${y}: ${c[id][years.indexOf(y)]?.toLocaleString('en') ?? '?'}`).join(', ')}`);
}

// ---- eruptions.json -----------------------------------------------------------------------------------------------
/** A GVP date as x: negative years are BCE with no year zero (-6300 is 6300 BCE, x = -6299); with a month (and day)
 *  known, the fraction of the year it starts at, to 0.01. */
function gvpX(y, m, d) {
  if (y == null) return null;
  if (y < 0) return y + 1;
  if (!m) return y;
  const doy = Math.round((Date.UTC(y, m - 1, d || 1) - Date.UTC(y, 0, 1)) / 86400000);
  const len = (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 86400000;
  return r(y + doy / len, 2);
}

async function eruptions() {
  const json = JSON.parse(await get('https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows?service=WFS&version=2.0.0&request=GetFeature&typeName=GVP-VOTW:Smithsonian_VOTW_Holocene_Eruptions&outputFormat=application/json', 'gvp-holocene-eruptions.json'));
  if (json.numberMatched != null && json.features.length < json.numberMatched) throw new Error(`GVP: ${json.features.length} of ${json.numberMatched} features; page it`);
  const v = {}, e = [];
  let zero = 0;
  for (const f of json.features) {
    const p = f.properties;
    if (p.Activity_Type !== 'Confirmed Eruption') continue;
    const n = p.Volcano_Number;
    if (!v[n]) { const [lon, lat] = f.geometry.coordinates; v[n] = [p.Volcano_Name, r(lon, 3), r(lat, 3)]; }
    if (p.StartDateYear === 0) zero++;
    const s = gvpX(p.StartDateYear, p.StartDateMonth, p.StartDateDay), end = gvpX(p.EndDateYear, p.EndDateMonth, p.EndDateDay);
    e.push([n, s, end, Number.isFinite(p.ExplosivityIndexMax) ? p.ExplosivityIndexMax : null, p.Eruption_Number]);
  }
  e.sort((a, b) => a[1] - b[1] || a[0] - b[0] || a[4] - b[4]);
  const about = 'Confirmed eruptions of the Holocene (the last ~12,000 years), from the Smithsonian Institution\'s Global Volcanism Program, Volcanoes of the World (v5, the GVP-VOTW web service; cite as Global Volcanism Program, Volcanoes of the World, Smithsonian Institution). '
    + 'v: volcano number (as in earth/volcanoes.json and on volcano.si.edu) -> [name, lon, lat]. e: [volcano number, start x, end x or null, VEI or null], sorted by start. '
    + 'x is the astronomical year: GVP\'s negative years are read as BCE with no year zero (-6300 is 6300 BCE, x = -6299; the one eruption dated year 0, an uncalibrated radiocarbon date +-150 years, is kept at x = 0); most BCE dates are rounded radiocarbon or other ages with uncertainties of decades to centuries. '
    + 'Where GVP gives a month (and day), x carries the fraction of the year, to 0.01. Date modifiers (?, <, >) and uncertainties are left out; uncertain eruptions are left out.';
  write(path.join(OUT, 'eruptions.json'), { about, v, e: e.map((x) => x.slice(0, 4)) });
  // Checks.
  const vol = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/earth/volcanoes.json'), 'utf8')).volcanoes;
  const ids = new Set(vol.map((x) => x.id));
  const missing = Object.keys(v).filter((n) => !ids.has(Number(n)));
  console.log(`eruptions.json: ${e.length} confirmed eruptions of ${Object.keys(v).length} volcanoes, ${e[0][1]}..${e.at(-1)[1]}, ${e.filter((x) => x[3] != null).length} with a VEI, ${e.filter((x) => x[3] >= 6).length} of VEI 6+, ${kb(path.join(OUT, 'eruptions.json'))}`);
  console.log(`  ${zero} dated year 0; volcanoes not in earth/volcanoes.json: ${missing.map((n) => `${n} ${v[n][0]}`).join(', ') || 'none'}`);
}

// ---- ice.json -----------------------------------------------------------------------------------------------------
const NRCAN_URL = 'https://ftp.geogratis.gc.ca/pub/nrcan_rncan/vector/geology/veg-history/Vegetation_History_NorthAm.zip';
/** Dyke's radiocarbon slices (14C ka BP) in calendar ka BP (IntCal20, rounded). */
const NA_CAL = { 18: 21.8, 14: 17.0, 13: 15.6, 12: 13.9, 11: 12.9, 10: 11.5, 9: 10.2, 8: 8.9, 7: 7.8, 6: 6.85, 5: 5.7, 4: 4.5, 3: 3.2, 2: 1.95, 1: 0.93 };
const DATED1_URL = 'https://store.pangaea.de/Publications/HughesA-etal_2015/DATED-1_TimeSlices_shp.zip';
/** DATED-1's slices (calendar ka BP): the most-credible margins every 1,000 years from 25 to 10 ka, and the single
 *  reconstructions of 27, 28-29 and 32-30 ka (their middle). 38-35 ka has only a maximum and a minimum: left out. */
const EU_FILES = [
  ...Array.from({ length: 16 }, (_, i) => [`TS${10 + i}_mc`, 10 + i]),
  ['TS_27_poly', 27], ['TS_2829_poly', 28.5], ['TS_3230_poly', 31],
];

/** One time slice: its polygons (filtered with `where`, if given) in their own projection, as one shape, simplified
 *  to ~10 km, without rings under 100 km2, then in longitude and latitude, one feature per polygon. */
async function slice(read, base, id, where) {
  const inputs = {};
  for (const ext of ['shp', 'shx', 'dbf', 'prj']) inputs[`${base}.${ext}`] = read(`${base}.${ext}`);
  const out = await mapshaper.applyCommands(`-i ${base}.shp ${where ? `-filter "${where}"` : ''} -dissolve -simplify interval=10000 keep-shapes -filter-slivers min-area=100km2 -proj wgs84 -explode -drop fields=* -o ${id}.json format=geojson`, inputs);
  return out[`${id}.json`];
}

async function ice() {
  const slices = [], layers = {};
  const unzip = (zip, dir) => (name) => execFileSync('unzip', ['-p', zip, `${dir}/${name}`], { maxBuffer: 1 << 28 });
  // North America.
  await get(NRCAN_URL, 'Vegetation_History_NorthAm.zip', true);
  const na = unzip(path.join(CACHE, 'Vegetation_History_NorthAm.zip'), 'biomes');
  for (const c14 of Object.keys(NA_CAL).map(Number)) {
    const ka = NA_CAL[c14], id = `na${ka}`;
    layers[`${id}.json`] = await slice(na, `icebio${c14}k`, id, "SYMB=='ice'");
    slices.push({ id, region: 'na', ka, x: Math.round(1950 - ka * 1000) });
  }
  // Eurasia.
  await get(DATED1_URL, 'DATED-1_TimeSlices_shp.zip', true);
  const eu = unzip(path.join(CACHE, 'DATED-1_TimeSlices_shp.zip'), 'DATED1 TimeSlices shp');
  for (const [base, ka] of EU_FILES) {
    const id = `eu${ka}`;
    layers[`${id}.json`] = await slice(eu, base, id);
    slices.push({ id, region: 'eu', ka, x: Math.round(1950 - ka * 1000) });
  }
  slices.sort((a, b) => a.x - b.x || a.region.localeCompare(b.region));
  const names = Object.keys(layers).map((f) => f.replace(/\.json$/, ''));
  const out = await mapshaper.applyCommands(`-i combine-files ${Object.keys(layers).join(' ')} -rename-layers ${names.join(',')} -o ice.topojson format=topojson quantization=10000 target=*`, layers);
  const topo = JSON.parse(out['ice.topojson']);
  delete topo.bbox;
  const fixed = rewindTopology(topo);
  if (fixed.length) console.log(`  rewound ${fixed.join(', ')}`);
  const about = 'The ice sheets of the last Ice Age as TopoJSON (longitude/latitude, WGS84), one GeometryCollection of ice polygons per time slice; slices list them, oldest first, with their region (na, eu), age in calendar ka BP and x (the astronomical year, 1950 - ka x 1000). '
    + 'North America (na): the ice margins of Dyke (2004) and Dyke et al. (2003), from Natural Resources Canada, "Paleo-environmental records of climate change across Canada - Vegetation History, Glaciated North America" (Open Government Licence - Canada), the polygons with SYMB = ice, which include Greenland, Iceland and the mountain glaciers; '
    + 'its slices are radiocarbon ages (18 to 1 14C ka BP), put on calendar years with IntCal20 (rounded: 18 -> 21.8, 14 -> 17.0, 13 -> 15.6, 12 -> 13.9, 11 -> 12.9, 10 -> 11.5, 9 -> 10.2, 8 -> 8.9, 7 -> 7.8, 6 -> 6.85, 5 -> 5.7, 4 -> 4.5, 3 -> 3.2, 2 -> 1.95, 1 -> 0.93). '
    + 'Eurasia (eu): DATED-1 (Hughes et al. 2016, Boreas 45:1-45; PANGAEA doi:10.1594/PANGAEA.848117, CC BY 3.0), the British-Irish, Scandinavian and Svalbard-Barents-Kara ice sheets in calendar ka: the most-credible margins every 1,000 years from 25 to 10 ka, and the single reconstructions for 27, 28-29 (as 28.5) and 32-30 ka (as 31); 38-35 ka, which has only a maximum and a minimum, is left out. '
    + 'Each slice dissolved, simplified to about 10 km detail in the source\'s own projection, rings under 100 km2 dropped, quantized to 1e4.';
  write(path.join(OUT, 'ice.json'), { about, slices, topo });
  // Checks: it reads back, and the ice shrinks.
  const back = JSON.parse(fs.readFileSync(path.join(OUT, 'ice.json'), 'utf8'));
  const areas = back.slices.map((s) => {
    const fc = feature(back.topo, back.topo.objects[s.id]);
    const sr = fc.features.reduce((a, f) => a + geoArea(f), 0);
    return [s.id, s.region, Math.round((sr * 6371 ** 2) / 1e4) / 100, fc.features.length];
  });
  console.log(`ice.json: ${back.slices.length} slices, ${kb(path.join(OUT, 'ice.json'))}`);
  for (const reg of ['na', 'eu']) {
    const a = areas.filter((s) => s[1] === reg);
    console.log(`  ${reg} area (million km2, polygons): ${a.map(([id, , km, n]) => `${id} ${km} (${n})`).join(', ')}`);
    // Oldest first: from the largest slice on, each should have no more ice than the one before it.
    const big = a.reduce((m, s, i) => (s[2] > a[m][2] ? i : m), 0);
    for (let i = big + 1; i < a.length; i++) if (a[i][2] > a[i - 1][2]) console.warn(`  warn: ${a[i][0]} has more ice than ${a[i - 1][0]}`);
  }
}

const steps = { world, population, eruptions, ice };
const step = process.argv[2];
if (step && !steps[step]) { console.error(`usage: build-then.mjs [${Object.keys(steps).join(' | ')}]`); process.exit(1); }
for (const [name, fn] of Object.entries(steps)) if (!step || step === name) await fn();
