// Ostia in 3D, step 2 (Phase 6, docs/pompeii-3d-plan.md): what stood where about AD 200. The buildings with an outline of their own
// keep it; round the mapped walls that have none, and on the ground where nothing is mapped, plots are cut by rule (plots.mjs).
import { inRing, ringArea } from '../geom.mjs';
import { LANES, boxOf, middle, open, plotter, shut, tidy } from './plots.mjs';

/** Outlines that are drawn by hand (famous.mjs), or that are no building of about AD 200: walls inside another building, what was
 * built later, the park's own. */
export const BY_HAND = new Set(['w143735478', 'w157918854', 'w143828572', 'w227913459', 'w701785400', 'r14700813', 'w701791732', 'w965049381', 'r15826226',
  'w538110970', 'w1123506258', 'w1069719889', 'w1123506090', 'w1009198630', 'w1303982479', 'w950143355', 'w1105017209', 'w1338948705', 'w1069719890', 'w218815246', 'w982027344', 'w1105017198']);
const NONE = new Set(['w701791185', 'w950143356', 'r3003660', 'w52050478', 'w1240185741', 'w965094786', 'w950144877', 'w1170528384', 'w1170528402', 'w1170528383', 'w1169300975', 'w950163573', 'w950163574', 'w950163575', 'w896371507', 'w384187529', 'w227910797', 'w226402471', 'w225800309', 'w227916795', 'w1185806554', 'w1009195803', 'w1533390385']);

export function layOut({ O, tools, streets, outlines, shapes, thick, squares, RING, WALLS, hand }) {
  const { union, diff, inter, bufferLine } = tools, up = (l) => l.map(([x, z]) => [x, -z]);
  // ---- the walled town and its quarters outside the gates; the quay along the river, the way inside the wall
  const quay = 13, river = []; // the river's side of the level ground: its west and north edges
  { const r = open(RING), n = r.findIndex(([x, y]) => x === 562 && y === 479), from = r.findIndex(([x, y]) => x === -634 && y === 28); for (let i = from; ; i = (i + 1) % r.length) { river.push(r[i]); if (i === n) break; } }
  const walls = up(WALLS), inside = [[shut([...river, ...walls, [-575, -262], [-600, -200]])]];
  const wallWay = bufferLine(walls, 6.5), water = bufferLine(river, quay);
  const lanes = LANES.map(([c, line]) => ({ c, line, mp: bufferLine(line, c) }));
  const known = union(...streets.map((s) => union(...s.lines.map((l) => bufferLine(l, s.c)))));
  const road = union(known, ...lanes.map((l) => l.mp));

  // ---- the mapped walls: pieces, and how close they stand
  const segs = [];
  for (const s of shapes) for (const r of s.mp[0]) for (let i = 1; i < r.length; i++) if (Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]) > 1.2) segs.push([r[i - 1], r[i]]);
  for (const l of thick) for (let i = 1; i < l.pts.length; i++) if (Math.hypot(l.pts[i][0] - l.pts[i - 1][0], l.pts[i][1] - l.pts[i - 1][1]) > 0.8) segs.push([l.pts[i - 1], l.pts[i]]);
  // On a grid of 2 m: what lies within 4 m of a mapped wall.
  const G = 2, x0 = -760, y0 = -620, W = 800, H = 620, near = new Uint8Array(W * H);
  for (const [a, b] of segs) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k <= n; k++) { const i = Math.floor((a[0] + ((b[0] - a[0]) * k) / n - x0) / G), j = Math.floor((a[1] + ((b[1] - a[1]) * k) / n - y0) / G); for (let p = -2; p <= 2; p++) for (let q = -2; q <= 2; q++) if (p * p + q * q <= 5 && i + p >= 0 && j + q >= 0 && i + p < W && j + q < H) near[(j + q) * W + i + p] = 1; } }
  /** How much of a ring's ground lies close to mapped walls. */
  const mapped = (ring) => { const r = shut(ring); let n = 0, on = 0; const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]); for (let x = Math.min(...xs) + 1; x < Math.max(...xs); x += G) for (let y = Math.min(...ys) + 1; y < Math.max(...ys); y += G) if (inRing([x, y], r)) { n++; on += near[Math.floor((y - y0) / G) * W + Math.floor((x - x0) / G)]; } return n ? on / n : 0; };

  // ---- the ground left for plots
  const own = outlines.filter((o) => !BY_HAND.has(o.id) && !NONE.has(o.id) && o.area > 24);
  const built = union(...own.map((o) => o.mp), ...hand);
  const { cutUp } = plotter(tools, segs);
  const plots = [], made = [];
  const sizeOf = (c) => (inTown(c) ? { long: 27, area: 560 } : { long: 24, area: 420 }), inTown = (c) => mappedAt(c);
  const mappedAt = ([x, y]) => near[Math.floor((y - y0) / G) * W + Math.floor((x - x0) / G)] === 1;
  // The buildings with an outline.
  for (const o of own) {
    const inTownWall = inRing(middle(o.mp[0][0]), inside[0][0]);
    for (const p of diff(diff(o.mp, known), squares, ...hand)) for (const r of cutUp(p, () => ({ long: 44, area: 1500 }))) if (Math.abs(ringArea(shut(r))) > 14) plots.push({ ring: r, of: o, sure: 2, inside: inTownWall });
  }
  // Between them, inside the wall.
  const ground = diff(inside, union(road, squares, built, wallWay, water));
  for (const p of ground) for (const r of cutUp(p, sizeOf, made, { area: 6200, w: 2.1 })) plots.push({ ring: r, inside: true });
  // Outside the Porta Marina and by the other gates: only where walls are mapped.
  const beyond = diff(hand.outer, union(known, squares, built, inside, wallWay));
  // (By the roads out of the Porta Romana and the Porta Laurentina: tombs, small ones.)
  const TOMBS = (c) => c[0] > 430;
  for (const p of beyond) for (const r of cutUp(p, (c, ...o) => (TOMBS(c) ? { long: 13, area: 95 } : sizeOf(c, ...o)))) plots.push({ ring: r, inside: false, tomb: TOMBS(middle(r)) });
  for (const p of plots) {
    p.ring = tidy(p.ring, 0.12); p.area = Math.abs(ringArea(shut(p.ring))); p.at = middle(p.ring); p.box = boxOf(p.ring); p.mapped = mapped(p.ring);
    p.sure ??= p.mapped > 0.42 ? 2 : 3;
  }
  return { lanes, made, plots: plots.filter((p) => p.box && p.area > 14 && (p.of || p.inside || p.mapped > 0.42)), own, inside, quay: inter(water, inside), wallWay, road, known, segs, near: mappedAt };
}
