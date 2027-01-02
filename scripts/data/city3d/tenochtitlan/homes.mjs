// The houses, the yards' walls and what grows in Tenochtitlan in 3D (Phase 7, step 2, docs/pompeii-3d-plan.md), set out by rule on the
// plots of build-plan.mjs: a list of pieces, each a place, a size and a kind, that src/city3d/homes.ts draws from a few shapes. All of
// it is imagined. What the rule follows is known: plots of 100 to 500 m² walled round, two to four houses of one room, 10 to 40 m² each,
// that face the yard and seldom the street; flat roofs in the centre, thatch further out; a second storey for great lords alone; on the
// garden beds huts of cane, maize bins, willows along the water (the sources are in the plan).
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { hash, inRing, ringArea } from '../geom.mjs';

/** The kinds, numbered as src/city3d/homes.ts has them: houses, what stands about them, crops. */
export const HOUSE = { adobe: 0, lime: 1, lord: 2, hut: 3 }, SMALL = { wall: 0, limewall: 1, bath: 2, bin: 3 }, CROP = { maize: 0, amaranth: 1, beans: 2, flowers: 3, chillies: 4, greens: 5 };
/** What grows by itself, numbered as src/city3d/lake-plants.ts's LAKE has them. */
export const TREE = { willow: 0, capulin: 1, tejocote: 2, maguey: 3, nopal: 4, reed: 5 };
const TILE = 400, LISTS = ['homes', 'small', 'crops'];

/** An auger of chances for one place: the same numbers whenever it is built. */
const dice = (...seed) => { let n = 0; return (a = 1, b) => { const r = hash(...seed, 77 + n++); return b === undefined ? r * a : a + (b - a) * r; }; };

export class Homes {
  tiles = new Map(); trees = []; counts = {}; people = 0;
  /** `at`: from the grid's metres to the plan's; `turn`: how far the grid is turned (clockwise). */
  constructor(at, turn) { this.at = at; this.turn = turn; }

  /** A piece: its middle on the grid, its foot's height, its width and depth, how high it is; which way its front looks in quarter turns (0
   * south, 1 east, 2 north, 3 west), and a little more or less. */
  put(list, kind, a, b, y, w, d, h, q = 0, more = 0, extra = 0) { this.place(list, kind, this.at(a, b), y, w, d, h, -this.turn + (q * Math.PI) / 2 + more, extra); }
  place(list, kind, [x, y2], y, w, d, h, angle, extra = 0) {
    const i = Math.floor(x / TILE), j = Math.floor(y2 / TILE), key = `${i},${j}`;
    if (!this.tiles.has(key)) this.tiles.set(key, { i, j, homes: [], small: [], crops: [] });
    this.tiles.get(key)[list].push({ x, y2, y, w, d, h, angle, kind, seed: Math.floor(hash(x, y2, 9) * 256), extra });
    this.counts[`${list} ${kind}`] = (this.counts[`${list} ${kind}`] ?? 0) + 1;
  }
  tree(kind, [x, y2], y, size, seed = hash(x, y2, 13)) { if (Math.abs(x) < 3270 && Math.abs(y2) < 3270) this.trees.push({ kind, x, y2, y, size, seed }); }

  /** Walls along the edge of a plot, with a gate in one of its sides; `skip`: sides of a whole plot that its neighbour's wall closes. */
  walls(ring, y, h, kind, gate, skip = -1) {
    const turn = ringArea(ring) > 0 ? 1 : -1, t = 0.34;
    for (let i = 1; i < ring.length; i++) {
      if (i - 1 === skip) continue;
      const [a, b] = [ring[i - 1], ring[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1.2) continue;
      const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1] * turn * t / 2, u[0] * turn * t / 2], parts = gate && gate.side === i - 1 ? [[0, Math.max(0, gate.at * L - gate.wide / 2)], [Math.min(L, gate.at * L + gate.wide / 2), L]] : [[0, L]];
      for (const [s0, s1] of parts) {
        const k = Math.ceil((s1 - s0) / 30);
        for (let j = 0; j < k; j++) { const f = s0 + ((s1 - s0) * j) / k, g = s0 + ((s1 - s0) * (j + 1)) / k, m = (f + g) / 2; if (g - f > 0.5) this.place('small', kind, [a[0] + u[0] * m + n[0], a[1] + u[1] * m + n[1]], y, g - f, t, h, Math.atan2(u[1], u[0])); }
      }
    }
  }

  /** A family's plot: its frame on the grid, the piece of it that is land (null: all of it), how near the middle of things it is (0 to 1),
   * which side its gate is on (0 the south, 2 the north). */
  plot([a0, b0, a1, b1], ring, y, busy, id, gate, first) {
    const r = dice(...id), W = a1 - a0, D = b1 - b0, lord = busy > 0.5 && W > 20 && r() < 0.85, white = lord || r() < 0.12 + busy * 1.05, thatch = !white && r() < 0.5 - busy * 1.3;
    const inside = (a, b, w, d) => !ring || [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].every(([i, j]) => inRing(this.at(a + (i * (w - 0.5)) / 2, b + (j * (d - 0.5)) / 2), ring));
    const own = lord ? HOUSE.lord : white ? HOUSE.lime : thatch ? HOUSE.hut : HOUSE.adobe, kind = () => (lord ? own : own === HOUSE.hut ? own : r() < 0.14 ? HOUSE.hut : r() < 0.2 ? (white ? HOUSE.adobe : HOUSE.lime) : own);
    // (Thatch hangs over: a hut stands clear of the wall; the others lean on it.)
    const clearOf = (k) => (k === HOUSE.hut ? 0.85 : 0.05);
    const wall = white ? SMALL.limewall : SMALL.wall, high = lord ? r(2.2, 2.9) : r(1.5, 2.1), plan = [];
    // Each against a side of the plot, its front to the yard: [middle a, middle b, width along its front, depth, quarter turns].
    const south = gate === 0, far = (d) => (south ? b1 - d / 2 : b0 + d / 2), facing = south ? 0 : 2, near = south ? b0 : b1, up = south ? 1 : -1;
    const deep = lord ? r(5, 6.2) : r(3.1, 4.5), wide = Math.min(W - 0.2, lord ? W * r(0.62, 0.95) : Math.max(4.2, Math.min(8.8, W * r(0.42, 0.85)))), left = r() < 0.5, mid = lord ? (a0 + a1) / 2 : left ? a0 + wide / 2 : a1 - wide / 2;
    plan.push([mid, far(deep), wide, deep, facing]);
    const room = D - deep - 1.2, sides = lord ? [0, 1] : r() < 0.5 ? [0, 1] : [1, 0], many = lord ? 2 : W < 11.5 ? 1 : r() < 0.62 ? 2 : 1;
    for (const s of sides.slice(0, many)) {
      const d = lord ? r(4.2, 5.2) : r(2.9, 4.1), w = Math.min(room - 0.4, lord ? r(7, 12) : r(3.6, 7.2)), from = r(0.2, Math.max(0.3, room - w));
      if (w > 2.9) plan.push([s ? a1 - d / 2 : a0 + d / 2, near + up * (from + w / 2), w, d, s ? 3 : 1]);
    }
    const kinds = plan.map(kind), moved = plan.map(([a, b, w, d, q], i) => { const g = clearOf(kinds[i]), [x, z] = q % 2 ? [d, w] : [w, d]; return [Math.max(a0 + x / 2 + g, Math.min(a1 - x / 2 - g, a)), Math.max(b0 + z / 2 + g, Math.min(b1 - z / 2 - g, b)), w, d, q, kinds[i]]; }), kept = moved.filter(([a, b, w, d, q]) => inside(a, b, q % 2 ? d : w, q % 2 ? w : d));
    // (A plot cut by a canal or a street: one wherever it fits.)
    for (let t = 0; !kept.length && t < 24; t++) { const w = r(3.4, 5.5), d = r(2.9, 3.8), a = r(a0 + w / 2, a1 - w / 2), b = r(b0 + w / 2, b1 - w / 2), q = Math.floor(r(4)); if (inside(a, b, q % 2 ? d : w, q % 2 ? w : d)) kept.push([a, b, w, d, q, own === HOUSE.lord ? HOUSE.lime : own]); }
    const taken = [];
    for (const [i, [a, b, w, d, q, k]] of kept.entries()) {
      const h = k === HOUSE.hut ? r(1.75, 2.1) : k === HOUSE.lord ? r(3.3, 3.9) : r(2.35, 2.95);
      this.put('homes', k, a, b, y, w, d, h, q, k === HOUSE.hut ? r(-0.05, 0.05) : 0);
      // A lord's hall with a second storey, set back over one end of it.
      if (k === HOUSE.lord && !i && r() < 0.45) { const w2 = w * r(0.42, 0.6), s = r() < 0.5 ? -1 : 1; this.put('homes', k, a + (s * (w - w2)) / 2, b, y + h - 0.35, w2 - 0.2, d - 0.2, r(3.2, 3.5), q, 0, 1); }
      taken.push(q % 2 ? [a, b, d, w] : [a, b, w, d]);
      this.people += k === HOUSE.lord ? 8 : 5;
    }
    const clear = (a, b, s) => inside(a, b, s + 0.6, s + 0.6) && taken.every(([p, q, w, d]) => Math.abs(a - p) > (w + s) / 2 + 0.35 || Math.abs(b - q) > (d + s) / 2 + 0.35);
    const spot = (s, edge) => { for (let t = 0; t < 14; t++) { const a = edge && r() < 0.5 ? (r() < 0.5 ? a0 + s / 2 + 0.5 : a1 - s / 2 - 0.5) : r(a0 + s / 2 + 0.5, a1 - s / 2 - 0.5), b = r(b0 + s / 2 + 0.5, b1 - s / 2 - 0.5), g = Math.abs(a - (a0 + W * 0.5)) < 1.6 && Math.abs(b - near) < s / 2 + 2.4; if (!g && clear(a, b, s)) { taken.push([a, b, s, s]); return [a, b]; } } return null; };
    const extra = (chance, s, edge, f) => { if (r() < chance) { const p = spot(s, edge); if (p) f(...p); } };
    extra(lord ? 0.5 : 0.26, 2.6, true, (a, b) => this.put('small', SMALL.bath, a, b, y, r(1.9, 2.4), r(1.9, 2.3), r(1.25, 1.5), Math.floor(r(4))));
    extra(lord ? 0.3 : 0.42, 1.7, true, (a, b) => this.put('small', SMALL.bin, a, b, y, r(1.2, 1.5), r(1.2, 1.5), r(2, 2.7), Math.floor(r(4)), r(-0.1, 0.1)));
    extra(lord ? 0.9 : 0.5, 2.2, false, (a, b) => this.tree(r() < 0.55 ? TREE.capulin : TREE.tejocote, this.at(a, b), y, r(0.6, 1.05)));
    extra(0.22, 1.4, true, (a, b) => this.tree(r() < 0.6 ? TREE.nopal : TREE.maguey, this.at(a, b), y, r(0.7, 1.1)));
    // (The east wall of each is the west wall of the next.)
    const c = ring ?? [this.at(a0, b0), this.at(a1, b0), this.at(a1, b1), this.at(a0, b1), this.at(a0, b0)];
    let side = south ? 0 : 2;
    if (ring) { let most = 0; for (let i = 1; i < ring.length; i++) { const L = Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]); if (L > most) { most = L; side = i - 1; } } }
    this.walls(c, y, high, wall, { side, at: 0.5 + r(-0.06, 0.06), wide: lord ? 2.4 : 1.3 }, ring || first ? -1 : 3);
    return kept.length;
  }

  /** A hut or two on the end of a garden bed. */
  hut([a0, b0, a1, b1], ring, y, id) {
    const r = dice(...id, 5), W = a1 - a0, D = b1 - b0, inside = (a, b, w, d) => !ring || [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([i, j]) => inRing(this.at(a + (i * w) / 2, b + (j * d) / 2), ring)), wall = [];
    const q = Math.floor(r(4)), w = r(3.8, 5.4), d = r(3, 3.8), [x, z] = q % 2 ? [d, w] : [w, d], a = r() < 0.5 ? a0 + x / 2 + 0.7 : a1 - x / 2 - 0.7, b = b1 - z / 2 - 0.9;
    const k = r() < 0.72 ? HOUSE.hut : HOUSE.adobe;
    if (!inside(a, b, x, z)) return 0;
    this.put('homes', k, a, b, y, w, d, k === HOUSE.hut ? r(1.7, 2) : r(2.2, 2.6), q, r(-0.06, 0.06)); this.people += 5; wall.push([a, b, x, z]);
    const clear = (p, o, s) => inside(p, o, s, s) && wall.every(([m, n, e, f]) => Math.abs(p - m) > (e + s) / 2 + 0.4 || Math.abs(o - n) > (f + s) / 2 + 0.4);
    const some = (chance, s, f) => { if (r() < chance) for (let t = 0; t < 10; t++) { const p = r(a0 + s / 2 + 0.3, a1 - s / 2 - 0.3), o = r(b0 + s / 2 + 0.3, b1 - s / 2 - 0.3); if (clear(p, o, s)) { wall.push([p, o, s, s]); f(p, o); return; } } };
    if (W * D > 100) some(0.45, 4, (p, o) => { this.put('homes', HOUSE.hut, p, o, y, r(3, 3.8), r(2.6, 3.1), r(1.6, 1.85), Math.floor(r(4)), r(-0.06, 0.06)); this.people += 3; });
    some(0.6, 1.6, (p, o) => this.put('small', SMALL.bin, p, o, y, r(1.2, 1.5), r(1.2, 1.5), r(2, 2.6), 0, r(-0.15, 0.15)));
    some(0.15, 2.4, (p, o) => this.put('small', SMALL.bath, p, o, y, r(1.8, 2.1), r(1.8, 2.1), r(1.2, 1.4), Math.floor(r(4))));
    some(0.55, 1.8, (p, o) => this.tree(r() < 0.5 ? TREE.capulin : r() < 0.5 ? TREE.tejocote : TREE.nopal, this.at(p, o), y, r(0.6, 1)));
    return 1;
  }

  /** What grows on a garden bed, `across` the bed and `along` it on the grid (`lie`: the bed runs along a): patches of one crop after
   * another, willows along the water. */
  bed(lie, u0, u1, v0, v1, ring, y, id) {
    const r = dice(...id, 3), P = (u, v) => (lie ? [v, u] : [u, v]), ok = (u, v) => !ring || inRing(this.at(...P(u, v)), ring), m = (u0 + u1) / 2, half = (u1 - u0) / 2 - 0.55;
    for (let v = v0 + 0.6; v < v1 - 2;) {
      const rest = v1 - 0.6 - v, L = rest < 16 ? rest : Math.min(rest, r(9, 30)), c = r(), crop = c < 0.44 ? CROP.maize : c < 0.56 ? CROP.amaranth : c < 0.72 ? CROP.beans : c < 0.79 ? CROP.flowers : c < 0.89 ? CROP.chillies : CROP.greens;
      const h = { 0: r(1.9, 2.5), 1: r(1.3, 1.8), 2: r(0.35, 0.6), 3: r(0.6, 0.85), 4: r(0.5, 0.75), 5: r(0.18, 0.3) }[crop], k = ring ? Math.max(1, Math.round(L / 5)) : 1;
      // (Of a bed cut off by the shore, what is left of it.)
      for (let i = 0; i < k; i++) { const s = (L - 0.7) / k, o = v + s * i; if ([[-1, 0], [1, 0], [-1, 1], [1, 1]].every(([e, f]) => ok(m + e * half, o + f * s))) this.put('crops', crop, ...P(m, o + s / 2), y, lie ? s : half * 2, lie ? half * 2 : s, h, 0, 0, lie ? 1 : 0); }
      v += L;
    }
    const row = r() < 0.36, side = r() < 0.5 ? u0 + 0.35 : u1 - 0.35;
    for (let v = v0 + r(0.3, 2); v < v1; v += row ? r(4.5, 8) : Math.max(8, v1 - v0 - 2.4)) if ((!row || r() < 0.88) && (row || r() < 0.6) && ok(side, v)) this.tree(TREE.willow, this.at(...P(side, v)), y, r(0.62, 1.08));
    // Reeds in the water's edge here and there.
    if (r() < 0.3) for (let i = 0, v = r(v0, v1); i < 1 + r(5); i++, v += r(1, 2.4)) if (v < v1 && ok(side, v)) this.tree(TREE.reed, this.at(...P(side === u0 + 0.35 ? u0 - 0.25 : u1 + 0.25, v)), -1.45, r(0.75, 1.05));
  }

  /** Writes the two files and returns what the city's own says of them. The pieces column by column, tile by tile: x, z and y, width, depth
   * and height (cm, from the tile's middle), the turn (65536 to a whole one), then a byte each of kind, seed and one thing more. */
  write(out) {
    const tiles = [...this.tiles.values()].sort((p, q) => p.j - q.j || p.i - q.i), n = LISTS.map((l) => tiles.reduce((s, t) => s + t[l].length, 0)), all = LISTS.flatMap((l) => tiles.flatMap((t) => t[l].map((p) => [p, t]))), N = all.length;
    const words = new Int16Array(N * 7), bytes = new Uint8Array(N * 3), cm = (v) => Math.round(v * 100), rough = (v) => Math.round(v * 20) * 5;
    all.forEach(([p, t], i) => {
      const a = Math.round((p.angle / (2 * Math.PI)) * 65536), v = [cm(p.x - (t.i + 0.5) * TILE), cm(-p.y2 + (t.j + 0.5) * TILE), rough(p.y), rough(p.w), rough(p.d), rough(p.h), ((((a + 32768) % 65536) + 65536) % 65536) - 32768];
      if (v.some((k) => k < -32768 || k > 32767)) throw new Error(`a piece out of reach: ${JSON.stringify(p)}`);
      v.forEach((k, c) => { words[c * N + i] = k; }); [p.kind, p.seed, p.extra].forEach((k, c) => { bytes[c * N + i] = k; });
    });
    const save = (name, buf) => {
      const gz = gzipSync(buf, { level: 9 }), file = `${name}-${createHash('sha256').update(buf).digest('hex').slice(0, 8)}.bin`;
      gz[9] = 3; // the same on every system
      for (const f of readdirSync(out)) if (new RegExp(`^${name}-[0-9a-f]{8}\\.bin$`).test(f) && f !== file) unlinkSync(`${out}/${f}`);
      writeFileSync(`${out}/${file}`, gz);
      console.log(`${file}: ${(gz.length / 1e6).toFixed(2)} MB, ${(buf.length / 1e6).toFixed(1)} unpacked`);
      return file;
    };
    const bin = save('homes', Buffer.concat([Buffer.from(words.buffer), Buffer.from(bytes.buffer)]));
    // The trees, as src/city3d/plants.ts reads them.
    const head = Buffer.alloc(32), grown = Buffer.alloc(this.trees.length * 8);
    head.writeInt32LE(1, 0); head.writeInt32LE(this.trees.length, 4);
    this.trees.forEach((t, i) => { const o = i * 8; grown.writeInt16LE(Math.round(t.x * 10), o); grown.writeInt16LE(Math.round(-t.y2 * 10), o + 2); grown[o + 4] = Math.round((t.y + 2) * 20); grown[o + 5] = t.kind; grown[o + 6] = Math.round(t.size * 100); grown[o + 7] = Math.floor(t.seed * 64) | (3 << 6); });
    const plants = save('plants', Buffer.concat([head, grown]));
    return { homes: { bin, n, tiles: tiles.map((t) => [(t.i + 0.5) * TILE, (t.j + 0.5) * TILE, ...LISTS.map((l) => t[l].length)]) }, plants };
  }
}
