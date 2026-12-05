// The rocks below (v0.72.0): builds public/data/geology/ from three open datasets, each downloaded once into
// .cache/geology:
//   - CRUST1.0 (Laske, Masters, Ma & Pasyanos 2013; https://igppweb.ucsd.edu/~gabi/crust1.html): the Earth's skin in
//     layers on a 1° grid (water, ice, sediments, the upper, middle and lower crystalline crust, the Moho), as
//     layers.png: 360 × 540, three bands of 180 rows (89.5°N to 89.5°S, 179.5°W to 179.5°E), red, green and blue each
//     a layer (see LAYERS below for what each byte holds);
//   - GLiM, the Global Lithological Map (Hartmann & Moosdorf 2012, CC BY 3.0, doi:10.1594/PANGAEA.788537), its 0.5°
//     grid of the rock type most of each cell is made of, as rocks.png: 720 × 360, grey, the class number (0: sea or
//     no data);
//   - Major Mineral Deposits of the World (USGS Open-File Report 2005-1294, public domain): 3,168 deposits with their
//     commodities and kind, as deposits.json.
//
//   NODE_USE_ENV_PROXY=1 node scripts/data/geology/build-geology.mjs     download (once) and build
//   node scripts/data/geology/build-geology.mjs --check                  check the built files (no download)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'public/data/geology');
const CACHE = path.join(ROOT, '.cache/geology');
const UA = 'AtlasGlobe-research/1.0 (https://example.org)';
const kb = (f) => `${Math.round(fs.statSync(f).size / 1024)} KB`;

/** What each byte of layers.png holds: [band, channel, what, km per step]. */
export const LAYERS = [
  [0, 0, 'water', 0.05], [0, 1, 'ice', 0.05], [0, 2, 'sediments', 0.1],
  [1, 0, 'upper crust', 0.2], [1, 1, 'middle crust', 0.2], [1, 2, 'lower crust', 0.2],
  [2, 0, 'Moho depth below sea level', 0.5], [2, 1, 'surface height + 0.1 km', 0.025],
];
/** GLiM's classes, in its numbering (1–16). */
export const GLIM = ['', 'su', 'vb', 'ss', 'pb', 'sm', 'sc', 'va', 'mt', 'pa', 'vi', 'wb', 'py', 'pi', 'ev', 'nd', 'ig'];
/** The deposits' kinds, as USGS names them. */
export const KINDS = ['Hydrothermal', 'Sedimentary', 'Igneous', 'Surficial', 'Metamorphic', 'Unclassified', 'Gemstone'];

async function get(url, name) {
  const f = path.join(CACHE, name);
  if (fs.existsSync(f)) return f;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA } });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      fs.mkdirSync(CACHE, { recursive: true });
      fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
      return f;
    } catch (e) {
      if (i === 3) throw e;
      await new Promise((r) => setTimeout(r, 3000 * (i + 1)));
    }
  }
}
const unzip = (zip, name) => execFileSync('unzip', ['-p', zip, name], { maxBuffer: 1 << 28 }).toString('latin1');
const untar = (tgz, name) => execFileSync('tar', ['-xzOf', tgz, name], { maxBuffer: 1 << 28 }).toString('utf8');

// ---- CRUST1.0 ----------------------------------------------------------------------------------------------------
async function layers() {
  const tgz = await get('https://igppweb.ucsd.edu/~gabi/crust1/crust1.0.tar.gz', 'crust1.0.tar.gz');
  const rows = untar(tgz, 'crust1.bnds').trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number));
  if (rows.length !== 64800 || rows.some((r) => r.length !== 9 || !r.every(Number.isFinite))) throw new Error('crust1.bnds: not 64,800 rows of 9 numbers');
  const W = 360, H = 180, px = Buffer.alloc(W * H * 3 * 3);
  const put = (band, ch, i, km, step) => {
    const v = Math.round(km / step);
    if (v < 0 || v > 255) throw new Error(`layer ${band}.${ch} at cell ${i}: ${km} km does not fit`);
    px[(band * W * H + i) * 3 + ch] = v;
  };
  rows.forEach((b, i) => {
    // The tops of the nine layers, km above sea level: water, ice, three sediments, three crusts, the mantle.
    const sed = b[2] - b[5];
    put(0, 0, i, b[0] - b[1], 0.05); put(0, 1, i, b[1] - b[2], 0.05); put(0, 2, i, sed, 0.1);
    put(1, 0, i, b[5] - b[6], 0.2); put(1, 1, i, b[6] - b[7], 0.2); put(1, 2, i, b[7] - b[8], 0.2);
    put(2, 0, i, -b[8], 0.5); put(2, 1, i, b[0] + 0.1, 0.025);
  });
  const f = path.join(OUT, 'layers.png');
  await sharp(px, { raw: { width: W, height: H * 3, channels: 3 } }).png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(f);
  const thick = rows.reduce((m, b, i) => (b[2] - b[5] > m.v ? { v: b[2] - b[5], i } : m), { v: 0, i: 0 });
  console.log(`layers.png: ${kb(f)}; thickest sediments ${thick.v.toFixed(1)} km at ${89.5 - Math.floor(thick.i / 360)}°, ${-179.5 + (thick.i % 360)}°`);
}

// ---- GLiM --------------------------------------------------------------------------------------------------------
async function rocks() {
  const zip = await get('https://epic.awi.de/id/eprint/31092/1/hartmann-moosdorf_2012.zip', 'glim-0.5deg.zip');
  const lines = unzip(zip, 'glim_wgs84_0point5deg.txt.asc').trim().split(/\r?\n/);
  const head = Object.fromEntries(lines.slice(0, 6).map((l) => l.trim().split(/\s+/)).map(([k, v]) => [k.toLowerCase(), Number(v)]));
  if (head.ncols !== 720 || head.nrows !== 360 || head.cellsize !== 0.5 || head.xllcorner !== -180 || head.yllcorner !== -90) throw new Error(`GLiM: an unexpected grid ${JSON.stringify(head)}`);
  const px = Buffer.alloc(720 * 360);
  const count = new Array(17).fill(0);
  lines.slice(6).forEach((l, y) => l.trim().split(/\s+/).forEach((v, x) => {
    const c = Number(v);
    const k = c >= 1 && c <= 16 ? c : 0;
    px[y * 720 + x] = k;
    count[k]++;
  }));
  const f = path.join(OUT, 'rocks.png');
  await sharp(px, { raw: { width: 720, height: 360, channels: 1 } }).png({ compressionLevel: 9 }).toFile(f);
  console.log(`rocks.png: ${kb(f)}; cells by class: ${GLIM.map((g, i) => (i ? `${g} ${count[i]}` : '')).filter(Boolean).join(', ')}`);
}

// ---- USGS major mineral deposits ---------------------------------------------------------------------------------
function csv(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const cells = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ',') { cells.push(cur); cur = ''; } else cur += ch;
    }
    cells.push(cur);
    out.push(cells);
  }
  const [head, ...rows] = out;
  return rows.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i] ?? ''])));
}
async function deposits() {
  const zip = await get('https://mrdata.usgs.gov/major-deposits/ofr20051294-csv.zip', 'ofr20051294-csv.zip');
  const deps = csv(unzip(zip, 'ofr20051294/deposit.csv'));
  const coms = csv(unzip(zip, 'ofr20051294/commodity.csv'));
  const byGid = new Map();
  for (const c of coms) { const l = byGid.get(c.gid) ?? []; if (!l.includes(c.value)) l.push(c.value); byGid.set(c.gid, l); }
  const codes = [...new Set(coms.map((c) => c.value))].sort((a, b) => coms.filter((c) => c.value === b).length - coms.filter((c) => c.value === a).length);
  const d = [];
  for (const r of deps) {
    const lon = Number(r.longitude), lat = Number(r.latitude);
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const kind = KINDS.indexOf(r.dep_type);
    if (kind < 0) throw new Error(`deposit ${r.gid}: an unknown kind "${r.dep_type}"`);
    const c = (byGid.get(r.gid) ?? []).map((x) => codes.indexOf(x));
    if (!c.length) continue;
    d.push([r.dep_name.trim(), Math.round(lon * 1000) / 1000, Math.round(lat * 1000) / 1000, c, kind]);
  }
  const f = path.join(OUT, 'deposits.json');
  fs.writeFileSync(f, JSON.stringify({ src: 'USGS Open-File Report 2005-1294: Major Mineral Deposits of the World (public domain)', codes, kinds: KINDS, d }) + '\n');
  console.log(`deposits.json: ${d.length} deposits, ${codes.length} commodities, ${kb(f)}`);
}

// ---- The check (CI: the built files only) ------------------------------------------------------------------------
async function check() {
  let bad = 0;
  const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++; };
  const meta = async (f) => sharp(path.join(OUT, f)).metadata();
  const l = await meta('layers.png');
  ok(l.width === 360 && l.height === 540 && l.channels === 3, `layers.png is 360 × 540 RGB (${l.width} × ${l.height}, ${l.channels} channels)`);
  const lpx = await sharp(path.join(OUT, 'layers.png')).raw().toBuffer();
  const at = (band, ch, lon, lat) => lpx[(band * 64800 + Math.floor(89.99 - lat) * 360 + Math.floor(lon + 180)) * 3 + ch];
  // The Mariana Trench's cell is deep sea; Antarctica's middle is under ice; the Caspian basin has thick sediments;
  // Tibet's Moho is deep.
  ok(at(0, 0, 142.5, 11.5) * 0.05 > 5, `deep water over the Mariana Trench (${(at(0, 0, 142.5, 11.5) * 0.05).toFixed(1)} km)`);
  ok(at(0, 1, 100, -80) * 0.05 > 2, `thick ice in Antarctica (${(at(0, 1, 100, -80) * 0.05).toFixed(1)} km)`);
  ok(at(0, 2, 48.5, 49.5) * 0.1 > 15, `thick sediments in the Caspian basin (${(at(0, 2, 48.5, 49.5) * 0.1).toFixed(1)} km)`);
  ok(at(2, 0, 85, 33) * 0.5 > 60, `a deep Moho under Tibet (${at(2, 0, 85, 33) * 0.5} km)`);
  const r = await meta('rocks.png');
  ok(r.width === 720 && r.height === 360, `rocks.png is 720 × 360 (${r.width} × ${r.height})`);
  const rpx = await sharp(path.join(OUT, 'rocks.png')).extractChannel(0).raw().toBuffer();
  const counts = new Array(17).fill(0);
  for (const v of rpx) counts[v < 17 ? v : 0]++;
  ok(rpx.every((v) => v <= 16) && counts.slice(1).every((n, i) => n > 0 || i === 14), `rocks.png holds GLiM's classes 1–16 (${counts.slice(1).join(', ')})`);
  ok(rpx[Math.floor(90 - -80) * 2 * 720 + Math.floor(180 + 100) * 2] === 16, 'Antarctica is ice and glaciers');
  const j = JSON.parse(fs.readFileSync(path.join(OUT, 'deposits.json'), 'utf8'));
  const good = j.d.every(([n, lon, lat, c, k]) => typeof n === 'string' && n && Math.abs(lon) <= 180 && Math.abs(lat) <= 90 && c.length && c.every((x) => x >= 0 && x < j.codes.length) && k >= 0 && k < j.kinds.length);
  ok(j.d.length > 3000 && good && ['Au', 'Cu', 'Li', 'REE', 'diamond'].every((c) => j.codes.includes(c)), `deposits.json: ${j.d.length} deposits, well formed, with gold, copper, lithium, rare earths and diamonds`);
  if (bad) { console.log(`\n${bad} geology check(s) failed`); process.exit(1); }
  console.log('geology: all good');
}

if (process.argv.includes('--check')) await check();
else { fs.mkdirSync(OUT, { recursive: true }); await layers(); await rocks(); await deposits(); await check(); }
