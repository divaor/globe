// Everything that grows round and in Ostia (Phase 6 step 3), for src/city3d/plants.ts, in the shape of Pompeii's plants.bin
// (scripts/data/city3d/land.mjs): the trees in the yards and gardens of about AD 200, where build-plan.mjs has put them; the stone
// pines and oaks on the old beach ridges, where land.mjs has painted woods, imagined; today the single trees and rows of trees that
// OpenStreetMap maps (ODbL), pines on the ground that isn't dug out, imagined, and its woods.
import { blotches, chance, inRing, smooth } from '../../../../src/city3d/site.ts';
import { ROADS_OSTIA, ostia } from '../../../../src/city3d/site-ostia.ts';

/** src/city3d/grow.ts's kinds, by number. */
const KINDS = ['fig', 'laurel', 'olive', 'cypress', 'pine', 'plane', 'box', 'myrtle', 'oleander', 'oak', 'reed', 'apple', 'pomegranate', 'rick'], K = (k) => KINDS.indexOf(k);
/** How far round the town woods are grown (m, x east, z south); further out they are painted only. */
const BOX = [-1500, -900, 1500, 1500], STEP = 9;
const near = (x, z, l) => { let m = Infinity; for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };

/** O: the map; trees: those of the yards, { p: [x, y], kind, s, h, sure }; open: whether a place (x, y) in the town is bare ground
 * today; town: the outline of the town's own ground (x, y). The file, unzipped. */
export function plantsFile(O, { trees, open, town }) {
  const then = trees.map(({ p, kind, s, h, sure }) => {
    const n = chance(Math.round(p[0] * 10), Math.round(p[1] * 10), 5), k = kind === 'fruit' ? (n < 0.3 ? 'fig' : n < 0.52 ? 'laurel' : n < 0.72 ? 'pomegranate' : n < 0.88 ? 'olive' : 'apple') : kind;
    return { x: p[0], z: -p[1], y: h, kind: K(k), size: s * (kind === 'fruit' ? 0.92 : 0.95), sure };
  });
  const now = [], old = ostia('then'), today = ostia('now');
  const woods = [...O.around.areas, ...O.modern.areas].filter((a) => !a.open && /^(wood|forest)$/.test(a.kind)).map((a) => a.pts), roads = [...O.around.roads, ...O.modern.roads].map((r) => r.pts.map(([x, y]) => [x, -y])), houses = O.modern.buildings.map((b) => b.pts);
  const inTown = (x, z) => inRing([x, -z], town), jitter = (i, j, k) => (chance(i, j, k) - 0.5) * STEP * 0.85;
  for (let j = 0; BOX[1] + j * STEP < BOX[3]; j++) for (let i = 0; BOX[0] + i * STEP < BOX[2]; i++) {
    const x = BOX[0] + i * STEP + jitter(i, j, 1), z = BOX[1] + j * STEP + jitter(i, j, 2), n = chance(i, j, 3), size = 0.8 + 0.45 * chance(i, j, 4), kind = K(n < 0.72 ? 'pine' : 'oak');
    if (!inTown(x, z)) {
      // About AD 200: the woods of land.mjs, whose crowns stand where its blotches are dark.
      const s = old.shore(x, z), big = blotches(x / 420, z / 420, 4), wood = Math.max(smooth(90, 170, s) * smooth(1050, 640, s) * smooth(0.3, 0.5, big + 0.12), smooth(0.6, 0.68, big) * smooth(300, 800, s));
      if (wood > 0.6 && s > 70 && old.fresh(x, z) > 30 && old.marsh(x, z) < 0.1 && blotches(x / 11, z / 11, 21) > 0.44 && ROADS_OSTIA.every((r) => near(x, z, r.line) > r.half + 5)) then.push({ x, z, y: null, kind, size, sure: 3 });
      if (today.shore(x, z) > 60 && today.fresh(x, z) > 14 && woods.some((w) => inRing([x, -z], w)) && blotches(x / 11, z / 11, 21) > 0.42 && roads.every((r) => near(x, z, r) > 9)) now.push({ x, z, y: null, kind, size, sure: 1 });
    } else if (n < 0.34 && open(x, -z) && blotches(x / 38, z / 38, 23) > 0.52 && roads.every((r) => near(x, z, r) > 6) && !houses.some((h) => inRing([x, -z], h))) now.push({ x, z, y: 0, kind: K(n < 0.24 ? 'pine' : n < 0.3 ? 'cypress' : 'olive'), size, sure: 3 });
  }
  // The trees that are on the map, and its rows: one every eight metres.
  const single = [...O.trees, ...O.rows.flatMap((l) => l.slice(1).flatMap((b, i) => { const a = l[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 8)); return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * (k + 0.5)) / n, a[1] + ((b[1] - a[1]) * (k + 0.5)) / n]); }))];
  for (const [x, y] of single) if (Math.abs(x) < 3000 && Math.abs(y) < 3000) { const n = chance(Math.round(x * 10), Math.round(y * 10), 6); now.push({ x, z: -y, y: inTown(x, -y) ? 0 : null, kind: K(n < 0.7 ? 'pine' : n < 0.85 ? 'cypress' : 'plane'), size: 0.75 + 0.4 * chance(Math.round(x * 10), Math.round(y * 10), 7), sure: 0 }); }
  const out = Buffer.alloc(32 + 8 * (then.length + now.length));
  [1, then.length, now.length].forEach((v, i) => out.writeInt32LE(v, i * 4));
  [...then, ...now].forEach((t, i) => {
    const o = 32 + i * 8, turn = Math.floor(chance(Math.round(t.x * 10), Math.round(t.z * 10), 90) * 64);
    out.writeInt16LE(Math.round(t.x * 10), o); out.writeInt16LE(Math.round(t.z * 10), o + 2);
    out[o + 4] = t.y === null ? 255 : Math.max(0, Math.min(254, Math.round((t.y + 2) / 0.05)));
    out[o + 5] = t.kind; out[o + 6] = Math.max(1, Math.min(255, Math.round(t.size * 100))); out[o + 7] = turn | (t.sure << 6);
  });
  return { file: out, then: then.length, now: now.length };
}
