#!/usr/bin/env node
// Close approaches (v0.61.0): the asteroids passing close to the Earth from November 2026 to the end of 2032, from NASA
// JPL (public domain), for Tonight's sky (a list, coming events), the space view (each flyby round the Earth, animated)
// and the sky view (its path across the sky).
//
// Which: every asteroid passing inside the Moon's distance; those of 25 or brighter (about 30 m and up) within 0.02 au
// (7.8 times the Moon's distance); 22 or brighter (about 140 m) within 0.05 au; 17.5 or brighter (about 1.5 km) within
// 0.2 au. From the SBDB Close-Approach Data API (ssd-api.jpl.nasa.gov/cad.api): the moment, the distance (nominal and its
// 3-sigma range), the speeds, H and the size where known. Then from JPL Horizons (ssd.jpl.nasa.gov/api/horizons.api)
// each one's place and velocity seen from the Earth's centre at that moment (ICRF, km, km/s): the app draws the flyby
// from them (a hyperbola round the Earth, scope-neo.ts). For a few, Horizons' places 1 and 3 days either side go to
// _neo_check.json for scripts/test/scope.mjs to check the app's flybys against.
//
// Their other passes (v0.62.0): for each asteroid, every pass within 0.05 au (19.5 times the Moon's distance) from 1900
// to 2200, again from the Close-Approach Data API, so the app can say when it last came this close and when it comes
// back (`passes`: per asteroid, [JD (TDB), au, 1 when the moment or the distance is uncertain]).
//
// The browsers can't ask JPL themselves (no CORS), so this runs before each release to keep the list fresh; small
// rocks found days before they pass are missed until then.
//   NODE_USE_ENV_PROXY=1 node scripts/data/sky/build-neo.mjs          fetch and write public/data/sky/neo.json
//   node scripts/data/sky/build-neo.mjs --check                       check the file's shape
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'public/data/sky/neo.json');
const CHECK = path.join(ROOT, 'scripts/data/sky/_neo_check.json');
const CACHE = path.join(ROOT, '.cache/neo/horizons');
const CAD_CACHE = path.join(ROOT, '.cache/neo/cad');
/** Other passes: closer than this (au), between these years. */
const PASS_AU = '0.05', PASS_FROM = '1900-01-01', PASS_TO = '2200-12-31';
const UA = 'AtlasGlobe-research/1.0 (https://example.org)';
const FROM = '2026-11-01', TO = '2032-12-31';
const RULES = [['0.00257', '40'], ['0.02', '25'], ['0.05', '22'], ['0.2', '17.5']];
const CHECK_IDS = ['99942', '153814', '35396']; // Apophis, 2001 WN5, 1997 XF11
const fail = (m) => { console.error(`build-neo: ${m}`); process.exit(1); };

function checkFile() {
  const d = JSON.parse(fs.readFileSync(OUT, 'utf8'));
  const a = d.approaches;
  if (!Array.isArray(a) || a.length < 100) fail(`only ${a?.length} approaches`);
  for (const x of a) {
    if (!x.id || !x.name || !(x.jd > 2460000) || !(x.au > 0) || !(x.v > 0) || !(x.h > 0) || x.r?.length !== 3 || x.vel?.length !== 3) fail(`bad approach ${JSON.stringify(x).slice(0, 120)}`);
    const km = Math.hypot(...x.r), ca = x.au * 149597870.7;
    if (Math.abs(km - ca) > Math.max(200, ca * 0.002)) fail(`${x.id}: Horizons ${km.toFixed(0)} km against ${ca.toFixed(0)} km`);
  }
  if (!a.some((x) => x.id === '99942' && x.name.includes('Apophis'))) fail('Apophis is missing');
  const P = d.passes ?? {};
  for (const id of new Set(a.map((x) => x.id))) {
    const ps = P[id];
    if (!Array.isArray(ps)) fail(`${id}: no passes`);
    if (ps.some((p, i) => p.length !== 3 || !(p[0] > 2415000 && p[0] < 2525000) || !(p[1] > 0 && p[1] <= Number(PASS_AU)) || (i && p[0] <= ps[i - 1][0]))) fail(`${id}: bad passes`);
  }
  // Apophis: its 1998 pass, its 2029 one and its return in 2051 are among them (not 2036, which it misses by 0.3 au).
  const ap = P['99942'] ?? [];
  const near = (y) => ap.some((p) => Math.abs(p[0] - (2451545 + (y - 2000 + 0.29) * 365.25)) < 60);
  if (![1998, 2029, 2051].every(near) || near(2036)) fail('Apophis: its 1998, 2029 and 2051 passes are not as JPL has them');
  if (a.some((x, i) => i && x.jd < a[i - 1].jd)) fail('not in order');
  console.log(`neo.json: ${a.length} close approaches by ${new Set(a.map((x) => x.id)).size} asteroids, ${d.from} to ${d.to} (built ${d.built})`);
}
if (process.argv.includes('--check')) { checkFile(); process.exit(0); }

const get = async (url) => {
  for (let k = 0; k < 4; k++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA } });
      if (r.ok) return await r.text();
      if (r.status < 500 && r.status !== 429) throw new Error(`HTTP ${r.status}`);
    } catch (e) { if (k === 3) throw e; }
    await new Promise((res) => setTimeout(res, 2000 * (k + 1)));
  }
  throw new Error(`no answer from ${url}`);
};

// ---- the approaches
const rows = new Map();
for (const [dist, h] of RULES) {
  const q = new URLSearchParams({ 'dist-max': dist, 'h-max': h, 'date-min': FROM, 'date-max': TO, fullname: 'true', diameter: 'true' });
  const d = JSON.parse(await get(`https://ssd-api.jpl.nasa.gov/cad.api?${q}`));
  for (const r of d.data ?? []) { const o = Object.fromEntries(d.fields.map((f, i) => [f, r[i]])); rows.set(`${o.des}|${o.jd}`, o); }
  console.log(`within ${dist} au, H ≤ ${h}: ${d.count}`);
}
const list = [...rows.values()].sort((a, b) => Number(a.jd) - Number(b.jd));

// ---- their states at closest approach (and a few more for the check), from Horizons, kept in .cache
fs.mkdirSync(CACHE, { recursive: true });
async function states(des, jds) {
  const file = path.join(CACHE, `${des.replace(/[^\w]+/g, '_')}_${jds.map((j) => j.toFixed(6)).join('_')}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const command = /^\d+$/.test(des) ? `'${des};'` : `'DES=${des};'`;
  const q = new URLSearchParams({ format: 'json', COMMAND: command, OBJ_DATA: 'NO', MAKE_EPHEM: 'YES', EPHEM_TYPE: 'VECTORS', CENTER: "'500@399'", REF_PLANE: 'FRAME', REF_SYSTEM: 'ICRF', VEC_TABLE: '2', OUT_UNITS: 'KM-S', CSV_FORMAT: 'YES', VEC_LABELS: 'NO', TIME_TYPE: 'TDB' });
  const tl = jds.map((j) => `'${j.toFixed(6)}'`).join(' ');
  const text = JSON.parse(await get(`https://ssd.jpl.nasa.gov/api/horizons.api?${q}&TLIST=${encodeURIComponent(tl)}`)).result;
  const block = text.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!block) throw new Error(`${des}: no vectors\n${text.slice(0, 600)}`);
  const out = block.trim().split('\n').map((l) => l.split(',').map((s) => s.trim())).map((c) => ({ jd: Number(c[0]), r: c.slice(2, 5).map(Number), v: c.slice(5, 8).map(Number) }));
  fs.writeFileSync(file, JSON.stringify(out));
  await new Promise((res) => setTimeout(res, 400));
  return out;
}
const approaches = [], check = [];
let n = 0;
for (const o of list) {
  // CAD's moment is TDB; Horizons is asked in TDB too.
  const jd = Number(o.jd);
  const extra = CHECK_IDS.includes(o.des) && !check.some((c) => c.id === o.des);
  const s = await states(o.des, extra ? [jd - 3, jd - 1, jd, jd + 1, jd + 3] : [jd]);
  const at = s.find((x) => Math.abs(x.jd - jd) < 1e-5) ?? s[0];
  const name = o.fullname.trim().replace(/^\((.*)\)$/, '$1');
  approaches.push({
    id: o.des, name, jd: Math.round(jd * 1e6) / 1e6, au: Number(Number(o.dist).toPrecision(6)), auMin: Number(Number(o.dist_min).toPrecision(6)), auMax: Number(Number(o.dist_max).toPrecision(6)),
    v: Math.round(Number(o.v_rel) * 1000) / 1000, h: Number(o.h), ...(o.diameter ? { km: Number(o.diameter) } : {}), sig: o.t_sigma_f,
    r: at.r.map((x) => Math.round(x * 10) / 10), vel: at.v.map((x) => Math.round(x * 1e6) / 1e6),
  });
  if (extra) check.push({ id: o.des, states: s });
  if (++n % 25 === 0) console.log(`  ${n} / ${list.length}`);
}
// ---- every asteroid's passes within 0.05 au, 1900 to 2200 (kept in .cache)
fs.mkdirSync(CAD_CACHE, { recursive: true });
/** The 1-sigma uncertainty of the moment in days, from CAD's "D_HH:MM" or "HH:MM" (or "< 00:01"). */
const sigmaDays = (t) => {
  const m = /(?:(\d+)_)?(\d+):(\d+)/.exec(String(t ?? ''));
  return m ? Number(m[1] ?? 0) + Number(m[2]) / 24 + Number(m[3]) / 1440 : Infinity;
};
async function passesOf(des) {
  const file = path.join(CAD_CACHE, `${des.replace(/[^\w]+/g, '_')}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const q = new URLSearchParams({ des, 'date-min': PASS_FROM, 'date-max': PASS_TO, 'dist-max': PASS_AU });
  const d = JSON.parse(await get(`https://ssd-api.jpl.nasa.gov/cad.api?${q}`));
  const out = (d.data ?? []).map((r) => Object.fromEntries(d.fields.map((f, i) => [f, r[i]])))
    .map((o) => [Math.round(Number(o.jd) * 1e4) / 1e4, Number(Number(o.dist).toPrecision(4)), sigmaDays(o.t_sigma_f) >= 1 || Number(o.dist_max) > 1.5 * Number(o.dist_min) ? 1 : 0])
    .sort((x, y) => x[0] - y[0]);
  fs.writeFileSync(file, JSON.stringify(out));
  await new Promise((res) => setTimeout(res, 300));
  return out;
}
const passes = {};
n = 0;
for (const id of new Set(approaches.map((a) => a.id))) {
  passes[id] = await passesOf(id);
  if (++n % 25 === 0) console.log(`  passes: ${n}`);
}

const built = new Date().toISOString().slice(0, 10);
fs.writeFileSync(OUT, JSON.stringify({ source: 'NASA/JPL SBDB Close-Approach Data API and Horizons (public domain), https://ssd.jpl.nasa.gov', note: 'r, vel: the asteroid seen from the Earth\'s centre at closest approach (ICRF, km, km/s); jd in TDB; au: nominal distance, auMin/auMax its 3-sigma range; h: absolute magnitude; km: diameter where measured; passes: every pass within 0.05 au from 1900 to 2200 per asteroid, [jd (TDB), au, 1 when uncertain]', built, from: FROM, to: TO, approaches, passes }) + '\n');
fs.writeFileSync(CHECK, JSON.stringify({ note: 'JPL Horizons, geocentric ICRF km and km/s, TDB: for scripts/test/scope.mjs', built, objects: check }, null, 1) + '\n');
checkFile();
