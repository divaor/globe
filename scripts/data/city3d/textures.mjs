// The scanned surfaces of the 3D cities (Look 2, docs/pompeii-3d-plan.md): makes the app's texture arrays out of CC0
// scans from Poly Haven (lookdev/polyhaven.mjs downloads them to .cache/lookdev/polyhaven, outside the repository).
//   node scripts/data/city3d/lookdev/polyhaven.mjs && node scripts/data/city3d/textures.mjs [--sheet sheet.jpg]
// Two arrays, each a strip of square layers in the order of src/city3d/scans.json, at 512 and 1024 pixels a side:
//   colour-*.jpg  each scan's own light and dark around 1 (over `range`, in sRGB): the big differences taken out, so
//                 that a tile's repeats don't show, and most of its hue, so that Pompeii's colours stay the app's.
//   relief-*.jpg  red and green the surface's slope (its normal), blue how rough it is.
// Five layers are composed here, at Pompeii's own measures, from the scans' grain: rubble of lava, tuff and limestone in
// mortar (opus incertum), the streets' polygonal basalt, blocks of squared stone, roofs of flat and round tiles, and `weather`, the patterns
// that dirt, rain, cracks and scratched walls follow. Ordinary pictures and no KTX2: the scans are 1 to 2 mm a pixel at
// 1024, as fine as the screen at arm's length from a wall, and 16 layers fit a graphics card without compression.
import sharp from 'sharp';
import { mkdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const PH = join(ROOT, '.cache/lookdev/polyhaven'), OUT = join(ROOT, 'public/data/city3d/scans');
const { layers: LAYERS, range: RANGE } = JSON.parse(readFileSync(join(ROOT, 'src/city3d/scans.json'), 'utf8'));
const N = 1024, NN = N * N, W = N - 1;

// ---- helpers: planes of N by N floats that wrap round at their edges; row 0 is the bottom (v up), as the app reads them
const plane = (f) => { const a = new Float32Array(NN); if (f) for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) a[i] = f(x, y, i); return a; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const toLin = (c) => Math.pow(c, 2.2);
const srgbEnc = (l) => (l <= 0.0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - 0.055);
const srgbDec = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const mean = (a) => { let s = 0; for (const x of a) s += x; return s / a.length; };
/** A random number for a cell, the same on every run. */
const rnd = (x, y, k = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k | 0, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
/** Blurred about r pixels (three box blurs, wrapping). */
function blur(a, r) {
  r = Math.max(1, Math.round(r));
  let src = a;
  for (let pass = 0; pass < 3; pass++) for (const horizontal of [true, false]) {
    const out = new Float32Array(NN), k = 1 / (2 * r + 1);
    for (let j = 0; j < N; j++) {
      const at = horizontal ? (i) => src[j * N + (i & W)] : (i) => src[(i & W) * N + j];
      let s = 0;
      for (let i = -r; i <= r; i++) s += at(i);
      for (let i = 0; i < N; i++) { out[horizontal ? j * N + i : i * N + j] = s * k; s += at(i + r + 1) - at(i - r); }
    }
    src = out;
  }
  return src;
}
/** Smooth noise of nx by ny cells to the tile (it wraps), with octaves. */
function noise(nx, ny, seed, octaves = 5, gain = 0.5) {
  return plane((x, y) => {
    let s = 0, a = 1, t = 0;
    for (let o = 0; o < octaves; o++) {
      const cx = nx << o, cy = ny << o, fx = ((x + 0.5) / N) * cx, fy = ((y + 0.5) / N) * cy, ix = Math.floor(fx), iy = Math.floor(fy);
      const u = fx - ix, v = fy - iy, uu = u * u * (3 - 2 * u), vv = v * v * (3 - 2 * v);
      const h = (i, j) => rnd((ix + i) % cx, (iy + j) % cy, seed + o * 17);
      s += a * mix(mix(h(0, 0), h(1, 0), uu), mix(h(0, 1), h(1, 1), uu), vv); t += a; a *= gain;
    }
    return s / t;
  });
}
/** The same pattern with every value from 0 to 1 equally common: a threshold is then a share of the surface. */
function even(a) {
  const order = Uint32Array.from(a.keys()).sort((i, j) => a[i] - a[j]), out = new Float32Array(NN);
  for (let k = 0; k < NN; k++) out[order[k]] = k / (NN - 1);
  return out;
}
/** Cells round random points, nx by ny to the tile (it wraps): for each pixel the distance in metres to the nearest
 * edge between two cells, and its cell. warp: two planes that move the pixel, in metres, for ragged edges. missing: the
 * share of the points left out, so that their neighbours are bigger. */
function cells(nx, ny, seed, size, jitter, warp, missing = 0) {
  const none = (i, j) => rnd(((i % nx) + nx) % nx, ((j % ny) + ny) % ny, seed + 2) < missing;
  const pt = (i, j) => { const a = ((i % nx) + nx) % nx, b = ((j % ny) + ny) % ny; return [(i + 0.5 + (rnd(a, b, seed) - 0.5) * jitter) * (size[0] / nx), (j + 0.5 + (rnd(a, b, seed + 1) - 0.5) * jitter) * (size[1] / ny)]; };
  const ed = new Float32Array(NN), id = new Int32Array(NN);
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k++) {
    const px = ((x + 0.5) / N) * size[0] + (warp ? warp[0][k] : 0), py = ((y + 0.5) / N) * size[1] + (warp ? warp[1][k] : 0);
    const ci = Math.floor(px / (size[0] / nx)), cj = Math.floor(py / (size[1] / ny));
    let best = 1e9, bi = 0, bj = 0, bp = null;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      if (none(ci + i, cj + j)) continue;
      const p = pt(ci + i, cj + j), d = (p[0] - px) ** 2 + (p[1] - py) ** 2;
      if (d < best) { best = d; bi = ci + i; bj = cj + j; bp = p; }
    }
    let e = 1e9;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      if ((!i && !j) || none(bi + i, bj + j)) continue;
      const p = pt(bi + i, bj + j), dx = p[0] - bp[0], dy = p[1] - bp[1], l = Math.hypot(dx, dy);
      e = Math.min(e, ((bp[0] + p[0]) / 2 - px) * (dx / l) + ((bp[1] + p[1]) / 2 - py) * (dy / l));
    }
    ed[k] = e; id[k] = (((bj % ny) + ny) % ny) * nx + (((bi % nx) + nx) % nx);
  }
  return { ed, id };
}
/** The slope of a height map in metres, as a normal's x and y. */
function slopes(h, size) {
  const kx = N / (2 * size[0]), ky = N / (2 * size[1]), nx = new Float32Array(NN), ny = new Float32Array(NN);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const dx = (h[y * N + ((x + 1) & W)] - h[y * N + ((x - 1) & W)]) * kx, dy = (h[((y + 1) & W) * N + x] - h[((y - 1) & W) * N + x]) * ky;
    const l = 1 / Math.hypot(dx, dy, 1);
    nx[i] = -dx * l; ny[i] = -dy * l;
  }
  return [nx, ny];
}
/** How open a height map's points are: darker the deeper they lie below what is within r metres of them. */
const open = (h, size, r, depth) => { const b = blur(h, (r / size[0]) * N / 2); return plane((x, y, i) => 1 - 0.75 * smooth(0, depth, b[i] - h[i])); };
/** Two slopes put together. */
const addSlopes = (a, b, k = 1) => [plane((x, y, i) => clamp(a[0][i] + b[0][i] * k, -0.95, 0.95)), plane((x, y, i) => clamp(a[1][i] + b[1][i] * k, -0.95, 0.95))];

// ---- a scan, read and flattened
const file = (scan, map) => { const f = ['2k', '1k', '4k'].map((r) => join(PH, scan, `${map}_${r}.jpg`)).find((p) => existsSync(p)); if (!f) throw new Error(`${scan}/${map}: run scripts/data/city3d/lookdev/polyhaven.mjs`); return f; };
async function read(scan, map) {
  const d = await sharp(file(scan, map)).resize(N, N, { kernel: 'lanczos3' }).flip().removeAlpha().toColourspace('srgb').raw().toBuffer();
  const ch = d.length / NN, out = [];
  for (let c = 0; c < 3; c++) out.push(plane((x, y, i) => d[i * ch + Math.min(c, ch - 1)] / 255));
  return out;
}
const cache = new Map();
/** A scan's grain around 1 (three planes), its slopes and its roughness. */
function scanOf(scan, { ao = 0.7, chroma = 0.25, even: ev = 0.85 } = {}) {
  const key = `${scan}|${ao}|${chroma}|${ev}`;
  if (!cache.has(key)) cache.set(key, (async () => {
    const [d, n, r, o] = await Promise.all(['Diffuse', 'nor_gl', 'Rough', 'AO'].map((m) => read(scan, m)));
    const lin = d.map((p) => p.map(srgbDec)), L = plane((x, y, i) => lum(lin[0][i], lin[1][i], lin[2][i]));
    const mL = mean(L), low = blur(L, N * 0.12), mc = lin.map(mean);
    const colour = lin.map((p, c) => plane((x, y, i) => {
      const flat = L[i] / mix(mL, low[i], ev), hue = (p[i] / mc[c]) / Math.max(1e-4, L[i] / mL);
      return clamp(flat * mix(1, clamp(hue, 0.5, 2), chroma), 0.25, 1.95) * mix(1, o[0][i], ao);
    }));
    // The occlusion darkens it a little as a whole: back to 1 on average.
    const m = mean(plane((x, y, i) => lum(colour[0][i], colour[1][i], colour[2][i])));
    // Some scans' slopes lean one way as a whole, which would turn every wall towards or away from the Sun: centred.
    const level = (p) => { const k = mean(p); return p.map((v) => (v - k) * 2); };
    return { colour: colour.map((p) => p.map((v) => v / m)), slope: [level(n[0]), level(n[1])], rough: r[0] };
  })());
  return cache.get(key);
}

// ---- the layers composed here
const COMPOSED = {
  /** Patterns for the weather. Colour: two of blotches and one of speckles. Relief: rain's streaks, cracks, scratches. */
  async weather() {
    const a = even(noise(6, 6, 3, 6, 0.55)), b = even(noise(7, 7, 91, 6, 0.55)), c = even(noise(40, 40, 57, 4, 0.6));
    const streak = even(noise(56, 3, 23, 4, 0.6));
    const wx = noise(8, 8, 41, 5), wy = noise(8, 8, 43, 5);
    const size = [3, 3], net = cells(7, 7, 11, size, 0.95, [wx.map((v) => (v - 0.5) * 0.5), wy.map((v) => (v - 0.5) * 0.5)]);
    const crack = plane((x, y, i) => 1 - smooth(0.0015, 0.0055, net.ed[i]));
    // Scratched words (Pompeii's walls hold thousands): rows of made-up letters 5 cm high on a tile of 3 m, a few
    // words and long gaps between them.
    const mm = 3000 / N, scratch = new Float32Array(NN);
    const stroke = (x0, y0, x1, y1, w) => { // in mm
      const lx = x1 - x0, ly = y1 - y0, l2 = lx * lx + ly * ly;
      for (let py = Math.floor((Math.min(y0, y1) - 8) / mm); py <= (Math.max(y0, y1) + 8) / mm; py++) for (let px = Math.floor((Math.min(x0, x1) - 8) / mm); px <= (Math.max(x0, x1) + 8) / mm; px++) {
        const X = (px + 0.5) * mm, Y = (py + 0.5) * mm, t = clamp(((X - x0) * lx + (Y - y0) * ly) / l2);
        const d = Math.hypot(X - x0 - lx * t, Y - y0 - ly * t), i = ((py + 4 * N) & W) * N + ((px + 4 * N) & W);
        scratch[i] = Math.max(scratch[i], 1 - smooth(w * 0.5, w * 0.5 + 2.5, d));
      }
    };
    for (let row = 0; row < 24; row++) for (let word = 0; word < 5; word++) {
      if (rnd(row, word, 5) > 0.42) continue;
      const n = 3 + Math.floor(rnd(row, word, 6) * 7), size_ = 26 + rnd(row, word, 7) * 30, tilt = (rnd(row, word, 8) - 0.5) * 0.12;
      let x = word * 600 + rnd(row, word, 9) * 260; const y0 = row * 125 + 25;
      for (let l = 0; l < n; l++, x += size_ * 0.78) {
        const r = (k) => rnd(row * 31 + l, word, 20 + k), y = y0 + (x - word * 600) * tilt, w = 2.6;
        const at = (u, v) => [x + (u + v * 0.12) * size_ * 0.55, y + v * size_];
        const S = (a_, b_) => stroke(...at(...a_), ...at(...b_), w);
        if (r(0) < 0.7) S([0.1, 0], [0.1, 1]);
        if (r(1) < 0.4) S([0.9, 0], [0.9, 1]);
        if (r(2) < 0.45) S([0.1, 1], [0.9, r(6) < 0.5 ? 1 : 0]);
        if (r(3) < 0.35) S([0.1, 0.5], [0.9, 0.5]);
        if (r(4) < 0.3) S([0.1, 0], [0.9, 0]);
        if (r(5) < 0.25) S([0.5, 0], [0.9, 1]);
      }
    }
    return { colour: [a, b, c].map((p) => p.map((v) => v)), slope: [streak.map((v) => v * 2 - 1), crack.map((v) => v * 2 - 1)], rough: scratch, raw: true };
  },
  /** Walls of rubble (opus incertum), what stands behind the plaster and what is left today: stones of the size of a
   * fist to a head, mostly lava, some tuff and limestone, the odd piece of tile, their faces dressed flat and set
   * nearly flush in plenty of lime mortar. Its colours are its own. */
  async rubble({ size }) {
    const [rock, mortar] = await Promise.all([scanOf('rock_08', { chroma: 0.15 }), scanOf('gravel_concrete_02', { chroma: 0.2 })]);
    const wx = noise(24, 24, 61, 4), wy = noise(24, 24, 67, 4), warp = [wx.map((v) => (v - 0.5) * 0.06), wy.map((v) => (v - 0.5) * 0.06)];
    const { ed, id } = cells(17, 20, 7, size, 0.95, warp, 0.24), lumps = noise(20, 20, 73, 4), dirt = noise(5, 5, 79, 5);
    const kind = (c) => rnd(c, 1, 100), tone = (c) => 0.8 + 0.4 * rnd(c, 2, 100);
    const STONES = [[0.52, [0.42, 0.4, 0.385]], [0.72, [0.6, 0.53, 0.42]], [0.975, [0.66, 0.62, 0.54]], [2, [0.5, 0.38, 0.32]]].map(([t, c]) => [t, c.map(toLin)]);
    const M = [0.62, 0.585, 0.52].map(toLin);
    // The mortar 1 to 3 cm wide, smeared over some of the stones' edges.
    const joint = plane((x, y, i) => 1 - smooth(0.004, 0.013, ed[i] - 0.004 - (lumps[i] - 0.4) * 0.02));
    const h = plane((x, y, i) => (1 - joint[i]) * (0.004 + 0.005 * rnd(id[i], 3, 100)) + (lumps[i] - 0.5) * 0.01);
    // Each stone's grain from its own place in the scan of the rock.
    const shift = (i, x, y) => { const c = id[i]; return ((y + Math.floor(rnd(c, 5, 100) * N)) & W) * N + ((x + Math.floor(rnd(c, 4, 100) * N)) & W); };
    const occl = open(h, size, 0.03, 0.006);
    const colour = [0, 1, 2].map((c) => plane((x, y, i) => {
      const st = STONES.find(([t]) => kind(id[i]) < t)[1], g = rock.colour[c][shift(i, x, y)];
      return mix(st[c] * tone(id[i]) * mix(1, g, 0.8), M[c] * mortar.colour[c][i], joint[i] * 0.94) * occl[i] * mix(0.86, 1.1, dirt[i]);
    }));
    const grain = [plane((x, y, i) => mix(rock.slope[0][shift(i, x, y)] * 0.7, mortar.slope[0][i] * 0.4, joint[i])), plane((x, y, i) => mix(rock.slope[1][shift(i, x, y)] * 0.7, mortar.slope[1][i] * 0.4, joint[i]))];
    return { colour, slope: addSlopes(slopes(blur(h, 1), size), grain), rough: plane((x, y, i) => mix(0.82 + 0.1 * rnd(id[i], 6, 100), 0.96, joint[i])), own: true };
  },
  /** The streets: polygonal blocks of lava, 40 to 90 cm, their edges rounded, grit packed into the joints. */
  async basalt({ size }) {
    const [rock, grit] = await Promise.all([scanOf('rock_08', { chroma: 0.1 }), scanOf('gravel_concrete_02', { chroma: 0.3 })]);
    const wx = noise(16, 16, 81, 4), wy = noise(16, 16, 83, 4), warp = [wx.map((v) => (v - 0.5) * 0.06), wy.map((v) => (v - 0.5) * 0.06)];
    const { ed, id } = cells(8, 8, 29, size, 0.86, warp), lumps = noise(14, 14, 87, 4);
    const joint = plane((x, y, i) => 1 - smooth(0.008, 0.024, ed[i]));
    const h = plane((x, y, i) => smooth(0, 0.09, ed[i]) * 0.02 + (lumps[i] - 0.5) * 0.02);
    const occl = open(h, size, 0.08, 0.014);
    // Two and a bit tiles of the rock's scan to one of these, each block's grain from its own place in it.
    const k = 3, shift = (i, x, y) => { const c = id[i]; return ((y * k + Math.floor(rnd(c, 5, 200) * N)) & W) * N + ((x * k + Math.floor(rnd(c, 4, 200) * N)) & W); };
    const G = [0.62, 0.52, 0.42]; // the grit, against the stones' own colour
    const colour = [0, 1, 2].map((c) => plane((x, y, i) => mix((0.8 + 0.4 * rnd(id[i], 1, 200)) * mix(1, rock.colour[c][shift(i, x, y)], 0.6), G[c] * grit.colour[c][i], joint[i]) * occl[i]));
    const grain = [plane((x, y, i) => rock.slope[0][shift(i, x, y)] * 0.55), plane((x, y, i) => rock.slope[1][shift(i, x, y)] * 0.55)];
    return { colour, slope: addSlopes(slopes(h, size), grain), rough: plane((x, y, i) => mix(0.62 + 0.18 * rnd(id[i], 2, 200), 0.95, joint[i])) };
  },
  /** Squared blocks of tuff and limestone (the town's wall, temples' steps, theatres' seats): courses of 62 cm, blocks of
   * 125 cm, every other course moved along by 60 cm, as the colour rules had them; close joints, edges a little worn. */
  async ashlar({ size }) {
    const rock = await scanOf('rock_08', { chroma: 0.3 }), wear = noise(18, 18, 37, 5), rag = noise(40, 40, 39, 3);
    const cw = 1.25, ch = 0.62, ed = new Float32Array(NN), id = new Int32Array(NN);
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const Y = ((y + 0.5) / N) * size[1], row = Math.floor(Y / ch), X = (((x + 0.5) / N) * size[0] + (row % 2) * 0.6) % size[0], col = Math.floor(X / cw);
      const fx = X - col * cw, fy = Y - row * ch;
      ed[i] = Math.min(fx, cw - fx, fy, ch - fy) + (rag[i] - 0.5) * 0.014; id[i] = row * 2 + col;
    }
    const joint = plane((x, y, i) => 1 - smooth(0.004, 0.012, ed[i]));
    const h = plane((x, y, i) => smooth(0, 0.035, ed[i]) * 0.012 + (wear[i] - 0.5) * 0.016);
    const occl = open(h, size, 0.05, 0.01), shift = (i, x, y) => { const c = id[i]; return ((y + Math.floor(rnd(c, 5, 400) * N)) & W) * N + ((x + Math.floor(rnd(c, 4, 400) * N)) & W); };
    const J = [0.6, 0.54, 0.46], WARM = [1.03, 1, 0.93], COOL = [0.97, 1, 1.04];
    const colour = [0, 1, 2].map((c) => plane((x, y, i) => mix((0.86 + 0.28 * rnd(id[i], 1, 400)) * mix(WARM[c], COOL[c], rnd(id[i], 2, 400)) * mix(1, rock.colour[c][shift(i, x, y)], 0.6), J[c], joint[i]) * occl[i]));
    const grain = [plane((x, y, i) => rock.slope[0][shift(i, x, y)] * 0.55), plane((x, y, i) => rock.slope[1][shift(i, x, y)] * 0.55)];
    return { colour, slope: addSlopes(slopes(h, size), grain), rough: plane((x, y, i) => mix(0.82 + 0.1 * rnd(id[i], 3, 400), 0.95, joint[i])) };
  },
  /** Roofs: flat tiles (tegulae) with raised sides, each row lapping the one below, round tiles (imbrices) over the joints
   * between them. v runs down the slope: 6 tiles across (42 cm) and 4 rows (62 cm), as the shader had them. */
  async rooftile({ size }) {
    const [skin, clay] = await Promise.all([scanOf('red_plaster_weathered', { chroma: 0.3 }), scanOf('clay_plaster')]);
    const A = 6, R = 4, tw = size[0] / A, tl = size[1] / R, wav = noise(12, 12, 47, 4);
    const h = new Float32Array(NN), tone = new Float32Array(NN), round = new Float32Array(NN);
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const X = ((x + 0.5) / N) * size[0], Y = ((y + 0.5) / N) * size[1], col = Math.floor(X / tw), t = X - (col + 0.5) * tw; // the joint, under a round tile, in the middle
      // Each round tile and each flat one a little out of line with the next.
      const rowI = Math.floor(((Y + (rnd(col, 0, 300) - 0.5) * 0.05 + size[1]) % size[1]) / tl), fI = (((Y + (rnd(col, 0, 300) - 0.5) * 0.05 + size[1]) % size[1]) / tl) % 1;
      const side = t < 0 ? col : (col + 1) % A, off = (rnd(side, 3, 300) - 0.5) * 0.02, rowT = Math.floor(((Y + off + size[1]) % size[1]) / tl), fT = (((Y + off + size[1]) % size[1]) / tl) % 1;
      const rI = 0.062 + 0.012 * fI, tI = t - (rnd(col, rowI, 301) - 0.5) * 0.012 - (rnd(col, rowI, 302) - 0.5) * 0.02 * (fI - 0.5);
      const hI = Math.abs(tI) < rI ? 0.018 + 0.016 * fI + Math.sqrt(rI * rI - tI * tI) * 1.05 : 0;
      const d = Math.abs(t), hT = 0.028 * fT + 0.028 * smooth(0.085, 0.075, d) + (rnd(side, rowT, 303) - 0.5) * 0.004;
      round[i] = hI > hT ? 1 : 0;
      h[i] = Math.max(hI, hT) + (wav[i] - 0.5) * 0.008;
      tone[i] = 0.88 + 0.24 * (round[i] ? rnd(col, rowI, 304) : rnd(side + 50, rowT, 304));
    }
    const occl = open(h, size, 0.12, 0.05);
    const colour = [0, 1, 2].map((c) => plane((x, y, i) => tone[i] * mix(1, skin.colour[c][i], 0.7) * (0.35 + 0.65 * occl[i]) * (round[i] ? 1.05 : 0.97)));
    // Laid over a pixel or two, so that the steps between tiles are lit like edges and not like cliffs.
    return { colour, slope: addSlopes(slopes(blur(h, 1), size), clay.slope, 0.8), rough: plane((x, y, i) => 0.72 + 0.2 * (skin.rough[i] - 0.5) + 0.06 * (1 - round[i])) };
  },
};

// ---- all of them, into strips
async function build(l) {
  if (!l.scan) return COMPOSED[l.name](l);
  return scanOf(l.scan, l);
}
const colour = Buffer.alloc(NN * 3 * LAYERS.length), relief = Buffer.alloc(NN * 3 * LAYERS.length);
const report = [];
const built = await Promise.all(LAYERS.map((l) => build(l)));
for (const [k, l] of LAYERS.entries()) {
  const r = built[k], at = k * NN * 3;
  // Neutral layers average 1; `weather` holds plain numbers and rubble its own colours.
  const m = r.raw || r.own ? 1 : mean(plane((x, y, i) => lum(r.colour[0][i], r.colour[1][i], r.colour[2][i])));
  let clipped = 0;
  for (let i = 0; i < NN; i++) {
    for (let c = 0; c < 3; c++) { const v = r.colour[c][i] / m / RANGE; if (v > 1) clipped++; colour[at + i * 3 + c] = Math.round(clamp(srgbEnc(clamp(v))) * 255); }
    relief[at + i * 3] = Math.round(clamp(r.slope[0][i] * 0.5 + 0.5) * 255);
    relief[at + i * 3 + 1] = Math.round(clamp(r.slope[1][i] * 0.5 + 0.5) * 255);
    relief[at + i * 3 + 2] = Math.round(clamp(r.rough[i]) * 255);
  }
  // Does it tile? The step across the edge against the usual step between neighbours.
  const g = r.colour[1], step = (a, b) => { let s = 0; for (let j = 0; j < N; j++) s += Math.abs(g[a(j)] - g[b(j)]); return s / N; };
  const seam = Math.max(step((j) => j * N, (j) => j * N + W) / step((j) => j * N + 500, (j) => j * N + 501), step((j) => j, (j) => W * N + j) / step((j) => 500 * N + j, (j) => 501 * N + j));
  report.push(`${l.name.padEnd(9)} seam ${seam.toFixed(2)}×  clipped ${((clipped / NN / 3) * 100).toFixed(1)}%  slope ${mean(r.slope[0]).toFixed(3)} ${mean(r.slope[1]).toFixed(3)}  rough ${mean(r.rough).toFixed(2)}`);
}
console.log(report.join('\n'));
mkdirSync(OUT, { recursive: true });
const raw = (b) => sharp(b, { raw: { width: N, height: N * LAYERS.length, channels: 3 }, limitInputPixels: false });
for (const [name, b] of [['colour', colour], ['relief', relief]]) for (const s of [512, 1024]) {
  // Each layer made smaller by itself, so that its edges don't take in its neighbours'.
  let strip = raw(b);
  if (s !== N) {
    const parts = await Promise.all(LAYERS.map((_, k) => sharp(b.subarray(k * NN * 3, (k + 1) * NN * 3), { raw: { width: N, height: N, channels: 3 } }).resize(s, s, { kernel: 'lanczos3' }).raw().toBuffer()));
    strip = sharp(Buffer.concat(parts), { raw: { width: s, height: s * LAYERS.length, channels: 3 } });
  }
  const f = join(OUT, `${name}-${s}.jpg`);
  await strip.jpeg({ quality: name === 'relief' ? 84 : 82, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(f);
  console.log(`${name}-${s}.jpg ${(statSync(f).size / 1e6).toFixed(2)} MB`);
}
const sheet = process.argv.indexOf('--sheet');
if (sheet > 0) {
  const S = 380, comps = [];
  for (const [k, l] of LAYERS.entries()) for (const [j, b] of [colour, relief].entries()) {
    comps.push({ input: await sharp(b.subarray(k * NN * 3, (k + 1) * NN * 3), { raw: { width: N, height: N, channels: 3 } }).flip().resize(S - 4, S - 4).png().toBuffer(), left: (k % 4) * S * 2 + j * S, top: Math.floor(k / 4) * (S + 18) + 18 });
    if (!j) comps.push({ input: Buffer.from(`<svg width="${S}" height="18"><text x="2" y="14" font-size="14" fill="#fff" font-family="Arial">${l.name} ${l.size.join(' x ')} m</text></svg>`), left: (k % 4) * S * 2, top: Math.floor(k / 4) * (S + 18) });
  }
  await sharp({ create: { width: S * 8, height: (S + 18) * Math.ceil(LAYERS.length / 4), channels: 3, background: '#222' } }).composite(comps).jpeg({ quality: 88 }).toFile(process.argv[sheet + 1]);
}
