#!/usr/bin/env node
// The mountains round the valley for Tenochtitlan in 3D (Phase 7, docs/pompeii-3d-plan.md): 120 by 107 km at 600 m, with the lakes of
// 1519 beyond the edge of Prem's plan.
//   node scripts/data/city3d/tenochtitlan/relief.mjs     (some seconds; fetches 1.8 MB the first time, into .cache)
// Writes relief.json: a byte to each square, row by row from the north-west. 32 and more: (b - 32)² / 223² × 3300 m over the lake's level
// (2240 m above the sea); less: 0.1 m under it for each step. The app reads it with the town's list (src/city3d/site-tenochtitlan.ts).
// Heights: Terrain Tiles on AWS (Mapzen; INEGI's Continental Relief and SRTM for Mexico; https://registry.opendata.aws/terrain-tiles/).
// The lakes: where the ground today lies lower than 2240 to 2243 m and hangs together with the middle of the old lake. An estimate: the lakes rose
// and fell with the seasons, and much of their bed has sunk since.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const LAT = 19.435, LON = -99.1314, LEVEL = 2240, Z = 10, N = 2 ** Z, DIR = '.cache/city3d/tenochtitlan/heights', OUT = 'scripts/data/city3d/tenochtitlan/relief.json';
const KX = 111320 * Math.cos((LAT * Math.PI) / 180), KY = 110700; // metres to a degree, as in extract.mjs
const X0 = -45000, Z0 = -45000, CELL = 600, W = 201, H = 179;
const tx = (lon) => ((lon + 180) / 360) * N, ty = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N;
const lonOf = (x) => LON + x / KX, latOf = (z) => LAT - z / KY;
const tiles = new Map();
async function tile(x, y) {
  const k = `${Z}-${x}-${y}`;
  if (tiles.has(k)) return tiles.get(k);
  const f = `${DIR}/${k}.png`;
  if (!existsSync(f)) {
    mkdirSync(DIR, { recursive: true });
    const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`, { headers: { 'User-Agent': 'city3d-research/1.0' } });
    if (!r.ok) throw new Error(`${k}: ${r.status}`);
    writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
  const d = await sharp(readFileSync(f)).removeAlpha().raw().toBuffer();
  tiles.set(k, d);
  return d;
}
/** The height above the sea at a place (m). */
async function dem(x, z) {
  const u = tx(lonOf(x)) * 256 - 0.5, v = ty(latOf(z)) * 256 - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  const at = async (p, q) => { const d = await tile(p >> 8, q >> 8), k = ((q & 255) * 256 + (p & 255)) * 3; return d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768; };
  const [p, q, r, s] = [await at(i, j), await at(i + 1, j), await at(i, j + 1), await at(i + 1, j + 1)];
  return (p * (1 - a) + q * a) * (1 - b) + (r * (1 - a) + s * a) * b;
}
const mean = new Float32Array(W * H), low = new Float32Array(W * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  let s = 0, top = -1e9, l = [];
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const h = await dem(X0 + i * CELL + a * 130, Z0 + j * CELL + b * 130); s += h; top = Math.max(top, h); l.push(h); }
  // (A summit or a ridge keeps most of its height.)
  mean[j * W + i] = s / 25 + 0.6 * (top - s / 25) * Math.min(1, Math.max(0, (top - s / 25 - 20) / 60));
  low[j * W + i] = l.sort((p, q) => p - q)[12];
}
// The lakes, from the middle of the old one outwards. (Towards Chalco and Xaltocan the ground is a little higher.)
const level = (x, z) => (z < -14000 ? 2243 : z > 13000 && x > 3000 ? 2242 : 2240);
const lake = new Uint8Array(W * H), todo = [];
for (const [x, z] of [[9000, 0], [9000, 17500], [22000, 20500], [2000, -24000], [0, 9000]]) todo.push([Math.round((x - X0) / CELL), Math.round((z - Z0) / CELL)]);
while (todo.length) {
  const [i, j] = todo.pop();
  if (i < 0 || j < 0 || i >= W || j >= H || lake[j * W + i] || low[j * W + i] > level(X0 + i * CELL, Z0 + j * CELL)) continue;
  lake[j * W + i] = 1; todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
}
const out = Buffer.alloc(W * H);
let wet = 0;
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const k = j * W + i;
  if (lake[k]) { let n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) n += lake[(j + b) * W + i + a] ?? 0; out[k] = n === 9 ? 8 : 22; wet++; } else out[k] = Math.min(255, 32 + Math.round(Math.sqrt(Math.max(1.2, mean[k] - LEVEL) / 3300) * 223));
}
writeFileSync(OUT, JSON.stringify({ about: 'Terrain Tiles on AWS (Mapzen; INEGI, SRTM); made by relief.mjs, which says how to read it', x0: X0, z0: Z0, cell: CELL, w: W, h: H, data: out.toString('base64') }) + '\n');
const at = (x, z) => { const b = out[Math.round((z - Z0) / CELL) * W + Math.round((x - X0) / CELL)]; return b < 32 ? -1 : Math.round(((b - 32) / 223) ** 2 * 3300 + LEVEL); };
console.log(`lakes ${(wet * CELL * CELL / 1e6).toFixed(0)} km2; Popocatépetl ${at(53300, 45600)}, Iztaccíhuatl ${at(51400, 28300)}, Ajusco ${at(-13300, 25100)}, Tláloc ${at(44400, 2500)} m`);
if (process.argv[2]) await sharp(Buffer.from(Array.from(out).flatMap((b) => (b < 32 ? [90, 150, 190] : [40 + b * 0.8, 60 + b * 0.75, 40 + b * 0.7]))), { raw: { width: W, height: H, channels: 3 } }).resize(W * 5, H * 5, { kernel: 'nearest' }).jpeg().toFile(process.argv[2]);
