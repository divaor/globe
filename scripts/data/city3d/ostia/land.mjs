#!/usr/bin/env node
// The country round Ostia in 3D as seen from above (Phase 6, docs/pompeii-3d-plan.md): land-then.jpg (about AD 200) and
// land-now.jpg, 6.4 km a side, north up, 2.5 m a pixel; src/city3d/scenery.ts lays them on the land.
//   node scripts/data/city3d/ostia/land.mjs     (after extract.mjs; about half a minute; needs Node 24)
// About AD 200: the coast, the water and the roads are those of src/city3d/site-ostia.ts; the fields, woods, salt pans and Portus's
// paved ground are laid out by rule, imagined. Today: OpenStreetMap's woods, fields, built-up areas, roads and houses (ODbL).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { blotches, chance, edgeDist, inRing, smooth } from '../../../../src/city3d/site.ts';
import { GROUND, HEXAGON, MAP_OSTIA, NORTH_WALL, RIVER_BASIN, ROADS_OSTIA, WALLS, ostia } from '../../../../src/city3d/site-ostia.ts';

const O = JSON.parse(readFileSync('scripts/data/city3d/ostia/osm-ostia.json', 'utf8')), OUT = 'public/data/city3d/ostia';
const { mid: [MX, MZ], reach: R } = MAP_OSTIA, N = 2560, PX = (2 * R) / N;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), at = (i) => (i + 0.5) * PX;
const pathOf = (l) => l.map(([x, z], i) => `${i ? 'L' : 'M'}${((x - MX + R) / PX).toFixed(1)} ${((z - MZ + R) / PX).toFixed(1)}`).join('');
const svg = (inner) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}">${inner}</svg>`);
/** Drawn shapes as numbers: a picture of their colours, and how much each covers. */
const drawn = async (inner) => (await sharp(svg(inner)).ensureAlpha().raw().toBuffer());

/** Fields: plots a side of a road grid turned by `turn`, each cut into strips; the plot's own number, how near its edge (m). */
function plot(x, z, turn, w, d, seed) {
  const c = Math.cos(turn), s = Math.sin(turn), a = x * c + z * s, b = -x * s + z * c, j = Math.floor(b / d), shift = chance(j, 1, seed) * w, i = Math.floor((a + shift) / w);
  let u = a + shift - i * w, v = b - j * d;
  const parts = 1 + Math.floor(chance(i, j, seed + 1) * 3.4), k = Math.floor((u / w) * parts);
  u -= (k * w) / parts;
  return { id: chance(i * 7 + k, j, seed + 2), tone: chance(i * 7 + k, j, seed + 3), edge: Math.min(u, w / parts - u, v, d - v), along: b, across: a };
}
const wall = [...WALLS], ground = [...GROUND, GROUND[0]];
/** The town's own ground is grass where nothing is mapped: the land takes that up from its edge. */
const edge = (c, x, z, n, wide) => { const d = inRing([x, z], ground) ? 0 : edgeDist([x, z], ground); return d < wide + 30 ? mix([112, 128, 66], c, smooth(4, wide, d + 26 * (n - 0.5))) : c; };

async function then() {
  const site = ostia('then'), out = Buffer.alloc(N * N * 3), roads = await drawn(ROADS_OSTIA.map((r) => `<path d="${pathOf(r.line)}" fill="none" stroke="#fff" stroke-opacity="${r.sure === 1 ? 1 : 0.75}" stroke-width="${(r.half * 2 + 1.5) / PX}" stroke-linejoin="round"/>`).join(''));
  const paved = [[...HEXAGON, HEXAGON[0]]], north = [...NORTH_WALL, [-420, -225], [-640, -150], NORTH_WALL[0]];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = MX - R + at(i), z = MZ - R + at(j), s = site.shore(x, z), f = site.fresh(x, z), n = blotches(x / 60, z / 60, 3), big = blotches(x / 420, z / 420, 4), speck = chance(i, j, 9) - 0.5;
    let c;
    if (x < -2800 && s < 40 && site.height(x, z) > site.sea + 0.4) c = mix([158, 146, 124], [132, 122, 104], n); // the moles
    else if (s < 0 || f < 0) c = inRing([x, z], RIVER_BASIN) ? mix([78, 84, 54], [96, 92, 62], n) : [70, 84, 76]; // (under water)
    else {
      const p = plot(x, z, 0.5, 210, 118, 11), v = p.id;
      // Grain stubble, fallow, vegetables, meadow, vines: the delta fed the two ports.
      c = v < 0.3 ? [176, 158, 104] : v < 0.48 ? [141, 118, 82] : v < 0.68 ? [104, 120, 66] : v < 0.86 ? [128, 136, 80] : [116, 118, 72];
      c = mix(c, [150, 140, 92], 0.25 * p.tone);
      if (v >= 0.48 && v < 0.68) c = mix(c, [92, 74, 52], 0.35 * (Math.sin(p.along * 1.25) > 0.2 ? 1 : 0));
      if (p.edge < 3.4) c = mix(c, [70, 86, 44], 0.75);
      // Umbrella pines, holm oaks and scrub on the old beach ridges; open wood inland, here and there.
      const wood = Math.max(smooth(90, 170, s) * smooth(1050, 640, s) * smooth(0.3, 0.5, big + 0.12), smooth(0.6, 0.68, big) * smooth(300, 800, s));
      if (wood > 0) { const crown = blotches(x / 11, z / 11, 21); c = mix(c, crown > 0.52 ? [50, 66, 34] : crown > 0.42 ? [68, 84, 44] : [104, 106, 66], wood); }
      // Wet ground and the salt pans round the lagoon.
      const wet = site.marsh(x, z);
      if (wet > 0) {
        c = mix(c, mix([98, 108, 62], [84, 88, 58], n), smooth(0.05, 0.5, wet));
        const g = plot(x, z, 0.5, 64, 40, 31), pan = wet > 0.84 - 0.1 * n && x < 2100 && z < -480 && z > -1650 && g.id + 0.25 * n > 0.34;
        if (pan) c = g.edge < 2.6 ? [132, 116, 88] : mix([160, 160, 150], [116, 126, 118], g.id);
      }
      // The banks: reeds and trodden grass; the river's towpath.
      if (f < 26) c = mix([92, 104, 56], c, smooth(6, 26, f));
      // The beach and the first dunes.
      c = mix([198, 180, 144], c, smooth(34, 86, s + 14 * (n - 0.5)));
      if (s < 9) c = mix([146, 128, 98], c, smooth(0, 9, s));
      // Ground trodden by people: round the town, along the river's other bank, all over Portus.
      const ring = edgeDist([x, z], wall), port = Math.min(...paved.map((r) => (inRing([x, z], r) ? 0 : edgeDist([x, z], r)))), over = inRing([x, z], north);
      const quays = Math.max(smooth(420, 260, port + 60 * (n - 0.5)), x < -2380 && z < -2230 ? smooth(520, 380, port) : 0);
      if (quays > 0) { const g = plot(x, z, 0, 74, 46, 41); c = mix(c, g.edge < 3.5 ? [150, 138, 116] : mix([172, 152, 124], [150, 112, 84], g.id), quays * 0.9); }
      if (over) { const g = plot(x, z, 0.42, 68, 52, 51); c = mix(c, g.edge < 4 ? [156, 142, 112] : mix([164, 136, 106], [140, 128, 88], g.id), 0.75); }
      c = mix(c, [150, 134, 100], 0.55 * smooth(70, 10, ring) * smooth(20, 60, s));
      if (s > 40 && f > 8) c = edge(c, x, z, n, 80);
      const k = roads[(j * N + i) * 4 + 3] / 255;
      if (k) c = mix(c, [168, 158, 138], k * 0.92);
    }
    const g = 0.9 + 0.2 * n, q = (j * N + i) * 3;
    for (let m = 0; m < 3; m++) out[q + m] = Math.max(0, Math.min(255, c[m] * g + speck * 13));
  }
  return out;
}

async function now() {
  const site = ostia('now'), out = Buffer.alloc(N * N * 3), up = (l) => l.map(([x, y]) => [x, -y]);
  const FILL = { wood: '#4a5a33', forest: '#4a5a33', scrub: '#77794a', heath: '#77794a', beach: '#d6c39a', sand: '#d6c39a', wetland: '#6c7650', residential: '#a89a86', industrial: '#a5a19a', commercial: '#a8a097', retail: '#a8a097', farmyard: '#9b8d72', farmland: '#a49c66', meadow: '#8c9558', grass: '#82904f', grassland: '#8c9558', orchard: '#6f7a45', vineyard: '#87824f', greenhouse_horticulture: '#c9cbc6', cemetery: '#8a9070', park: '#6f8048', golf_course: '#78904a', marina: '#a09a8a', aerodrome: '#8d9560', apron: '#9b9a96', pitch: '#7d9250', nature_reserve: '' };
  // Large areas first, so that what lies in them shows.
  const size = (l) => Math.abs(l.reduce((s, p, i) => (i ? s + l[i - 1][0] * p[1] - p[0] * l[i - 1][1] : 0), 0));
  const areas = [...O.around.areas.filter((a) => !a.open && FILL[a.kind]), ...O.modern.areas.filter((a) => FILL[a.kind])].sort((a, b) => size(b.pts) - size(a.pts));
  const WIDE = { motorway: 26, trunk: 18, primary: 13, secondary: 11, tertiary: 9, runway: 60, unclassified: 6, residential: 6.5, service: 4, track: 3 };
  const line = (l, colour, w) => `<path d="${pathOf(up(l))}" fill="none" stroke="${colour}" stroke-width="${(w / PX).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const pic = await drawn(areas.map((a) => `<path d="${pathOf(up(a.pts))}Z" fill="${FILL[a.kind]}"/>`).join('')
    + [...O.around.roads, ...O.modern.roads].filter((r) => WIDE[r.cls]).map((r) => line(r.pts, r.cls === 'track' ? '#a8987a' : '#8b8882', WIDE[r.cls])).join('')
    + O.modern.buildings.map((b) => `<path d="${pathOf(up(b.pts))}Z" fill="#b08a70"/>`).join(''));
  const built = await drawn(areas.map((a) => `<path d="${pathOf(up(a.pts))}Z" fill="${/residential|industrial|commercial|retail/.test(a.kind) ? '#fff' : '#000'}"/>`).join('')), roads = await drawn([...O.around.roads, ...O.modern.roads].filter((r) => WIDE[r.cls]).map((r) => line(r.pts, '#fff', WIDE[r.cls])).join(''));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = MX - R + at(i), z = MZ - R + at(j), s = site.shore(x, z), f = site.fresh(x, z), q = (j * N + i) * 4, n = blotches(x / 60, z / 60, 3), speck = chance(i, j, 9) - 0.5;
    let c;
    if (s < 0 || f < 0) c = [70, 84, 76];
    else {
      // What OpenStreetMap leaves open is farmland here.
      const p = plot(x, z, 0.35, 260, 120, 61), open = mix(p.id < 0.4 ? [150, 142, 92] : p.id < 0.75 ? [122, 134, 78] : [138, 116, 84], [132, 128, 84], 0.4 * p.tone), a = pic[q + 3] / 255;
      c = mix(open, [pic[q], pic[q + 1], pic[q + 2]], a);
      const farm = a < 0.5 || (Math.abs(pic[q] - 164) < 8 && Math.abs(pic[q + 1] - 156) < 8);
      if (farm) { c = mix(c, open, 0.55); if (p.edge < 2.5) c = mix(c, [86, 100, 56], 0.6); }
      // Built-up areas: roofs and gardens in small squares, where the houses themselves aren't mapped here.
      if (built[q] > 128 && built[q + 3] > 128 && roads[q + 3] < 60) { const g = plot(x, z, 0.5, 44, 22, 71); if (g.edge < 3) c = [138, 138, 130]; else c = mix(g.id < 0.45 ? [176, 132, 106] : g.id < 0.7 ? [186, 176, 160] : [98, 112, 66], c, 0.25); }
      if (Math.abs(pic[q] - 74) < 8 && Math.abs(pic[q + 1] - 90) < 8 && a > 0.5) { const k = blotches(x / 11, z / 11, 21); c = k > 0.5 ? [52, 68, 36] : [78, 92, 50]; }
      if (f > 8 && roads[q + 3] < 60) c = edge(c, x, z, n, 50);
      if (f < 16) c = mix([96, 110, 62], c, smooth(5, 16, f));
      c = mix([208, 192, 156], c, smooth(24, 60, s));
    }
    const g = 0.92 + 0.16 * n, o = (j * N + i) * 3;
    for (let m = 0; m < 3; m++) out[o + m] = Math.max(0, Math.min(255, c[m] * g + speck * 12));
  }
  return out;
}

mkdirSync(OUT, { recursive: true });
await Promise.all([['then', then], ['now', now]].map(async ([name, make]) => {
  const jpg = await sharp(await make(), { raw: { width: N, height: N, channels: 3 } }).jpeg({ quality: 74, mozjpeg: true, chromaSubsampling: '4:2:0' }).toBuffer();
  writeFileSync(`${OUT}/land-${name}.jpg`, jpg);
  console.log(`land-${name}.jpg ${(jpg.length / 1e6).toFixed(2)} MB`);
}));
