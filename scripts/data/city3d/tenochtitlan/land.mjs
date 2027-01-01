#!/usr/bin/env node
// The ground round Tenochtitlan in 3D as seen from above (Phase 7, docs/pompeii-3d-plan.md): land-then.jpg (1519) and land-now.jpg,
// 9.6 km a side, north up, 3.1 m a pixel; src/city3d/scenery.ts lays them on the land.
//   node scripts/data/city3d/tenochtitlan/land.mjs     (after extract.mjs and relief.mjs; about half a minute; needs Node 24)
// 1519: the shore is that of Hanns J. Prem's plan (prem.ts), and so this picture is under its licence, CC BY-SA
// 3.0; the fields, gardens, reeds and woods are laid out by rule, imagined. Today: OpenStreetMap's streets, parks and squares (ODbL);
// between the streets roofs by rule, and streets by rule too where the extract ends (4.5 km west, 4.4 km north and south).
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { blotches, chance, smooth } from '../../../../src/city3d/site.ts';
import { ISLAND, ISLETS, PENINSULA, SHORE } from './prem.ts';
import { MAP_TENOCHTITLAN, hill, setValley, tenochtitlan } from '../../../../src/city3d/site-tenochtitlan.ts';

const DIR = 'scripts/data/city3d/tenochtitlan', OUT = 'public/data/city3d/tenochtitlan', O = JSON.parse(readFileSync(`${DIR}/osm-tenochtitlan.json`, 'utf8'));
const RELIEF = JSON.parse(readFileSync(`${DIR}/relief.json`, 'utf8'));
setValley({ relief: RELIEF, shore: SHORE, peninsula: PENINSULA, springs: ISLETS.find((i) => i.id === 'lake-isle').ring, island: ISLAND });
const { mid: [MX, MZ], reach: R } = MAP_TENOCHTITLAN, N = 3072, PX = (2 * R) / N, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), at = (i) => (i + 0.5) * PX;
const pathOf = (l) => l.map(([x, y], i) => `${i ? 'L' : 'M'}${((x - MX + R) / PX).toFixed(1)} ${((-y - MZ + R) / PX).toFixed(1)}`).join('');
const drawn = (inner) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}">${inner}</svg>`)).ensureAlpha().raw().toBuffer();

/** Plots on a grid turned by `turn`, each cut into strips: the plot's own numbers, and how near its edge (m). */
function plot(x, z, turn, w, d, seed, strips = 1) {
  const c = Math.cos(turn), s = Math.sin(turn), a = x * c + z * s, b = -x * s + z * c, j = Math.floor(b / d), shift = chance(j, 1, seed) * w, i = Math.floor((a + shift) / w), v = b - j * d, parts = 1 + Math.floor(chance(i, j, seed + 1) * strips);
  let u = a + shift - i * w;
  const k = Math.floor((u / w) * parts);
  u -= (k * w) / parts;
  return { id: chance(i * 7 + k, j, seed + 2), tone: chance(i * 7 + k, j, seed + 3), edge: Math.min(u, w / parts - u, v, d - v), along: b };
}
const HILL = { wood: [66, 76, 44], scrub: [122, 118, 74] };

async function then() {
  const site = tenochtitlan('then'), out = Buffer.alloc(N * N * 3);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = MX - R + at(i), z = MZ - R + at(j), s = site.bank(x, z, 900), n = blotches(x / 60, z / 60, 3), big = blotches(x / 520, z / 520, 4), speck = chance(i, j, 9) - 0.5;
    let c;
    if (s < 0) c = mix([72, 82, 70], [84, 92, 72], n); // (under water)
    else {
      // Maize, ripe in autumn; beans, amaranth, agaves in rows; fallow.
      const p = plot(x, z, 0.28, 150, 84, 11, 4), v = p.id;
      c = v < 0.44 ? [170, 152, 92] : v < 0.6 ? [124, 128, 72] : v < 0.7 ? [132, 84, 66] : v < 0.84 ? [150, 128, 92] : [112, 122, 78];
      c = mix(c, [146, 132, 86], 0.3 * p.tone);
      if (v >= 0.44 && v < 0.6) c = mix(c, [96, 78, 56], 0.3 * (Math.sin(p.along * 0.9) > 0.2 ? 1 : 0));
      if (p.edge < 3.2) c = mix(c, [86, 98, 54], 0.7);
      // Gardens in the wet ground by the shore, with ditches between them; then reeds to the water's edge.
      const g = plot(x, z, 0.12, 16, 92, 31), wet = smooth(330, 190, s + 120 * (big - 0.5));
      if (wet > 0) c = mix(c, g.edge < 2.2 ? [72, 84, 70] : g.id < 0.45 ? [150, 138, 82] : g.id < 0.8 ? [98, 118, 62] : [92, 76, 56], wet);
      if (s < 46) c = mix([104, 112, 62], c, smooth(14, 46, s + 16 * (n - 0.5)));
      if (s < 9) c = mix([92, 86, 62], c, smooth(0, 9, s));
      // Woods here and there, and on the hills.
      const y = site.height(x, z), wood = Math.max(smooth(0.63, 0.7, big) * smooth(300, 500, s), smooth(9, 24, y));
      if (wood > 0) { const k = blotches(x / 12, z / 12, 21); c = mix(c, k > 0.5 ? HILL.wood : k > 0.4 ? [88, 94, 54] : HILL.scrub, wood); }
    }
    const g = 0.9 + 0.2 * n, q = (j * N + i) * 3;
    for (let m = 0; m < 3; m++) out[q + m] = Math.max(0, Math.min(255, c[m] * g + speck * 12));
  }
  return out;
}

async function now() {
  const out = Buffer.alloc(N * N * 3), WIDE = { motorway: 20, trunk: 20, primary: 17, secondary: 14, tertiary: 11, pedestrian: 9, residential: 8, unclassified: 8, living_street: 7 };
  const FILL = { park: '#5f7a45', garden: '#64804a', grass: '#748a50', pitch: '#7d8a5c', stadium: '#9a8f80', cemetery: '#77805c', water: '#48605e', square: '#a9a196', railway: '#857d74', industrial: '#a39e96' };
  const size = (l) => Math.abs(l.reduce((s, p, i) => (i ? s + l[i - 1][0] * p[1] - p[0] * l[i - 1][1] : 0), 0)), ORDER = ['residential', 'living_street', 'unclassified', 'pedestrian', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway'];
  const line = (l, colour, w) => `<path d="${pathOf(l)}" fill="none" stroke="${colour}" stroke-width="${(w / PX).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const [areas, streets] = await Promise.all([
    drawn(O.areas.filter((a) => FILL[a.kind]).sort((a, b) => size(b.pts) - size(a.pts)).map((a) => `<path d="${pathOf(a.pts)}Z" fill="${FILL[a.kind]}"/>`).join('')),
    drawn(ORDER.flatMap((k) => (O.streets[k] ?? []).map((l) => line(l, k === 'pedestrian' ? '#a59d92' : k === 'residential' || k === 'living_street' ? '#77757a' : '#67666b', WIDE[k]))).join('')),
  ]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = MX - R + at(i), z = MZ - R + at(j), q = (j * N + i) * 4, n = blotches(x / 60, z / 60, 3), speck = chance(i, j, 9) - 0.5, turn = 0.13;
    // Roofs: concrete, tiles of asphalt and tin, some brick red, yards with trees between them.
    const house = plot(x, z, turn, 23, 15, 71), block = plot(x, z, turn, 116, 72, 73), v = house.id;
    let c = v < 0.34 ? [176, 170, 160] : v < 0.58 ? [150, 146, 140] : v < 0.74 ? [168, 112, 90] : v < 0.86 ? [198, 194, 184] : [104, 110, 84];
    c = mix(c, [158, 150, 140], 0.35 * house.tone);
    if (house.edge < 1.7) c = mix(c, [104, 102, 98], 0.6);
    const a = areas[q + 3] / 255, green = areas[q + 1] > areas[q] + 12;
    if (a) { let k = [areas[q], areas[q + 1], areas[q + 2]]; if (green) { const t = blotches(x / 9, z / 9, 21); k = mix(k, t > 0.52 ? [58, 76, 42] : [108, 124, 74], 0.6); } c = mix(c, k, a); }
    // Beyond the extract: streets on a grid.
    const out2 = Math.max(smooth(-4480, -4580, x), smooth(3800, 3900, x), smooth(4300, 4400, z), smooth(-3780, -3870, z));
    if (out2 > 0 && block.edge < 4.5) c = mix(c, [110, 108, 110], out2);
    const s = streets[q + 3] / 255;
    if (s) c = mix(c, [streets[q], streets[q + 1], streets[q + 2]].map((k) => k / Math.max(s, 0.01) * (s < 1 ? s : 1)), s * 0.95);
    // The hills, still wooded parks for the most part.
    const y = hill(x, z);
    if (y > 4) { const k = blotches(x / 12, z / 12, 21); c = mix(c, k > 0.48 ? [64, 80, 46] : [104, 112, 70], smooth(4, 14, y)); }
    const g = 0.92 + 0.16 * n, o = (j * N + i) * 3;
    for (let m = 0; m < 3; m++) out[o + m] = Math.max(0, Math.min(255, c[m] * g + speck * 10));
  }
  return out;
}

await Promise.all([['then', then], ['now', now]].map(async ([name, make]) => {
  const jpg = await sharp(await make(), { raw: { width: N, height: N, channels: 3 } }).jpeg({ quality: 72, mozjpeg: true, chromaSubsampling: '4:2:0' }).withExif({ IFD0: { Copyright: name === 'then' ? 'Shore after Hanns J. Prem, CC BY-SA 3.0' : 'OpenStreetMap contributors, ODbL 1.0' } }).toBuffer();
  writeFileSync(`${OUT}/land-${name}.jpg`, jpg);
  console.log(`land-${name}.jpg ${(jpg.length / 1e6).toFixed(2)} MB`);
}));
