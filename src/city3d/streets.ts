// The streets of a 3D city as a network to find the way in (Phase 3, step 2, docs/pompeii-3d-plan.md): where they meet, the
// shortest way from one door to another, and the line someone walks along it, on the pavements, over the road where they
// change sides. Nothing of three.js here, so that scripts/test/day.mjs can try it on the real town.

/** A place on the ground: x and z in metres, as the scene has them (x east, z south). */
export type Spot = [number, number];
/** A street as the town's file has it: its line (x east, y north) and how far from it the middle of each pavement is; or,
 * for an open square, how far to each side people spread out. */
export interface Street { w: number; line: [number, number][]; open?: number }

interface Edge { a: number; b: number; pts: Spot[]; cum: number[]; len: number; w: number; open: number }
/** A place by a street: which edge, how far along it, on which side (+1: left of its direction). */
export interface On { e: number; s: number; side: number }
/** Part of a way: along an edge from one place to another. */
interface Leg { e: number; from: number; to: number }

/** Ends this near another street join it: the file's lines stop at the kerb of the street they come out on (m). */
const JOIN = 4.6;

const lerp = (a: Spot, b: Spot, t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function along(pts: Spot[]) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  return cum;
}
/** The nearest place on a line: how far off it is, and how far along. */
function nearest(p: Spot, pts: Spot[], cum: number[]) {
  let d = Infinity, s = 0, side = 1;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
    if (!L2) continue;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)), q = Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
    // (z runs south, so what is left of the way is where this is negative.)
    if (q < d) { d = q; s = cum[i - 1] + t * Math.sqrt(L2); side = dx * (p[1] - a[1]) - dz * (p[0] - a[0]) <= 0 ? 1 : -1; }
  }
  return { d, s, side };
}
function pointAt(pts: Spot[], cum: number[], s: number): Spot {
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  return lerp(pts[i - 1], pts[i], Math.max(0, Math.min(1, (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1))));
}
/** A piece of a line, from one place along it to another, either way round. */
function piece(pts: Spot[], cum: number[], from: number, to: number): Spot[] {
  const lo = Math.min(from, to), hi = Math.max(from, to), out: Spot[] = [pointAt(pts, cum, lo)];
  for (let i = 0; i < pts.length; i++) if (cum[i] > lo + 0.05 && cum[i] < hi - 0.05) out.push(pts[i]);
  out.push(pointAt(pts, cum, hi));
  return from > to ? out.reverse() : out;
}

export class Streets {
  readonly nodes: Spot[] = [];
  readonly edges: Edge[] = [];
  /** Of each node: [the edge, the node at its other end]. */
  private readonly next: [number, number][][] = [];
  /** The shortest ways to each node asked for: how far from every other, and by which edge. */
  private readonly trees = new Map<number, { far: Float64Array; by: Int32Array }>();
  /** Edges by squares of CELL metres, to find the nearest. */
  private readonly cells = new Map<string, number[]>();

  constructor(streets: Street[]) {
    const lines = streets.filter((s) => s.line.length > 1).map((s) => { const pts = s.line.map(([x, y]) => [x, -y] as Spot); return { ...s, pts, cum: along(pts), cuts: [] as number[] }; });
    const links: [Spot, Spot, number][] = [];
    for (const l of lines) l.cuts.push(0, l.cum[l.cum.length - 1]);
    lines.forEach((l, k) => {
      // Where it ends at or near another street, that one is cut there, and the two joined.
      for (const p of [l.pts[0], l.pts[l.pts.length - 1]]) {
        let best: { d: number; s: number; m: number } | null = null;
        lines.forEach((m, j) => { if (j === k) return; const n = nearest(p, m.pts, m.cum); if (n.d < (best?.d ?? JOIN)) best = { d: n.d, s: n.s, m: j }; });
        const b = best as { d: number; s: number; m: number } | null;
        if (!b) continue;
        const m = lines[b.m];
        m.cuts.push(b.s);
        links.push([p, pointAt(m.pts, m.cum, b.s), Math.min(l.w, m.w)]);
      }
      // Where two cross, both are cut.
      for (let j = 0; j < k; j++) {
        const m = lines[j];
        for (let a = 1; a < l.pts.length; a++) for (let b = 1; b < m.pts.length; b++) {
          const p = l.pts[a - 1], q = l.pts[a], r = m.pts[b - 1], t = m.pts[b];
          const ux = q[0] - p[0], uz = q[1] - p[1], vx = t[0] - r[0], vz = t[1] - r[1], c = ux * vz - uz * vx;
          if (Math.abs(c) < 1e-6) continue;
          const f = ((r[0] - p[0]) * vz - (r[1] - p[1]) * vx) / c, g = ((r[0] - p[0]) * uz - (r[1] - p[1]) * ux) / c;
          if (f < 0 || f > 1 || g < 0 || g > 1) continue;
          l.cuts.push(l.cum[a - 1] + f * Math.hypot(ux, uz)); m.cuts.push(m.cum[b - 1] + g * Math.hypot(vx, vz));
        }
      }
    });
    for (const l of lines) {
      const cuts = l.cuts.sort((a, b) => a - b).filter((s, i, a) => !i || s - a[i - 1] > 1.2), end = l.cum[l.cum.length - 1];
      // (The very end stays, even just after a cut.)
      if (end - cuts[cuts.length - 1] > 1e-6) { if (cuts.length > 1) cuts[cuts.length - 1] = end; else cuts.push(end); }
      for (let i = 1; i < cuts.length; i++) this.edge(piece(l.pts, l.cum, cuts[i - 1], cuts[i]), l.w, l.open ?? 0);
    }
    for (const [a, b, w] of links) this.edge([a, b], w, 0);
    this.edges.forEach((e, i) => {
      const seen = new Set<string>();
      for (let s = 0; s <= e.len + CELL / 3; s += CELL / 3) { const p = pointAt(e.pts, e.cum, s), k = key(p[0], p[1]); if (!seen.has(k)) { seen.add(k); const c = this.cells.get(k); if (c) c.push(i); else this.cells.set(k, [i]); } }
    });
  }

  private node(p: Spot) {
    let best = -1, bd = 1.7;
    this.nodes.forEach((q, i) => { const d = dist(p, q); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) return best;
    this.nodes.push(p); this.next.push([]);
    return this.nodes.length - 1;
  }
  private edge(pts: Spot[], w: number, open: number) {
    const a = this.node(pts[0]), b = this.node(pts[pts.length - 1]), cum = along(pts), len = cum[cum.length - 1];
    if (a === b) return;
    this.next[a].push([this.edges.length, b]); this.next[b].push([this.edges.length, a]);
    this.edges.push({ a, b, pts, cum, len, w, open });
  }

  /** Closes the stretch of street a place is on, from corner to corner: no way goes through it any more. */
  shut(p: Spot, reach: number) {
    const on = this.by(p, reach);
    if (!on) return;
    for (const l of this.next) for (let i = l.length - 1; i >= 0; i--) if (l[i][0] === on.e) l.splice(i, 1);
    this.trees.clear();
  }

  /** The street a place is by, `reach` metres off at most; `open`: the open square it is in, not a street beside it. */
  by(p: Spot, reach = 7, open = false): On | null {
    let best: On | null = null, bd = reach;
    const n = Math.ceil(reach / CELL), ci = Math.floor(p[0] / CELL), cj = Math.floor(p[1] / CELL), seen = new Set<number>();
    for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) for (const e of this.cells.get(`${i},${j}`) ?? []) {
      if (seen.has(e)) continue;
      seen.add(e);
      if (open && !this.edges[e].open) continue;
      const q = nearest(p, this.edges[e].pts, this.edges[e].cum);
      if (q.d < bd) { bd = q.d; best = { e, s: q.s, side: q.side }; }
    }
    return best;
  }
  /** Where a place by a street is, on the street's own line. */
  point(o: On): Spot { const e = this.edges[o.e]; return pointAt(e.pts, e.cum, o.s); }

  private tree(to: number) {
    let t = this.trees.get(to);
    if (t) return t;
    // Dijkstra's, plainly: a few hundred corners.
    const n = this.nodes.length, far = new Float64Array(n).fill(Infinity), by = new Int32Array(n).fill(-1), heap: [number, number][] = [[0, to]];
    far[to] = 0;
    while (heap.length) {
      const top = heap[0], last = heap.pop()!;
      if (heap.length) {
        let i = 0;
        for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; }
        heap[i] = last;
      }
      const [d, at] = top;
      if (d > far[at]) continue;
      for (const [e, q] of this.next[at]) {
        const f = d + this.edges[e].len;
        if (f >= far[q] - 1e-4) continue;
        far[q] = f; by[q] = e;
        let i = heap.length;
        heap.push([f, q]);
        while (i > 0) { const up = (i - 1) >> 1; if (heap[up][0] <= f) break; heap[i] = heap[up]; i = up; heap[i] = [f, q]; }
      }
    }
    this.trees.set(to, (t = { far, by }));
    return t;
  }

  /** The shortest way from one place to another: how long, and by which end of its street each is left and reached. */
  private best(p: On, q: On) {
    const a = this.edges[p.e], b = this.edges[q.e];
    let len = p.e === q.e ? Math.abs(p.s - q.s) : Infinity, out = -1, inn = -1;
    for (const [m, dm] of [[b.a, q.s], [b.b, b.len - q.s]]) {
      const { far } = this.tree(m);
      for (const [n, dn] of [[a.a, p.s], [a.b, a.len - p.s]]) { const l = dn + far[n] + dm; if (l < len - 1e-3) { len = l; out = n; inn = m; } }
    }
    return { len, out, inn };
  }
  /** How far it is on foot (Infinity where no street leads). */
  far(p: On, q: On) { return this.best(p, q).len; }

  private legs(p: On, q: On): Leg[] {
    const { len, out, inn } = this.best(p, q);
    if (len === Infinity) return [];
    if (out < 0) return [{ e: p.e, from: p.s, to: q.s }];
    const a = this.edges[p.e], b = this.edges[q.e], legs: Leg[] = [{ e: p.e, from: p.s, to: out === a.a ? 0 : a.len }], { by } = this.tree(inn);
    for (let n = out; n !== inn; ) { const e = this.edges[by[n]], back = e.b === n; legs.push({ e: by[n], from: back ? e.len : 0, to: back ? 0 : e.len }); n = back ? e.a : e.b; }
    legs.push({ e: q.e, from: inn === b.a ? 0 : b.len, to: q.s });
    return legs.filter((l) => Math.abs(l.from - l.to) > 0.02);
  }

  /** The middle of the road from one place to another, corner by corner, for the carts and the pack animals. */
  road(p: On, q: On): Spot[] {
    const line: Spot[] = [];
    for (const l of this.legs(p, q)) {
      const e = this.edges[l.e], pts = piece(e.pts, e.cum, l.from, l.to);
      for (const x of pts) if (!line.length || dist(line[line.length - 1], x) > 0.25) line.push(x);
    }
    return line;
  }

  /** The line someone walks from one place to another: along the pavement they set out on, over the road on the way if
   * where they are going is on the other. `aside` (-1 to 1): a little to one side of the pavement's middle, or well to one
   * side of an open square's. */
  walk(p: On, q: On, aside: number, cross = 0.5): Spot[] {
    const legs = this.legs(p, q), out: Spot[] = [];
    if (!legs.length) return out;
    const way = (l: Leg) => (l.to >= l.from ? 1 : -1), first = p.side * way(legs[0]), last = q.side * way(legs[legs.length - 1]);
    // The streets' own line, corner by corner, with what each stretch is.
    const line: Spot[] = [], of: { w: number; side: number; open: number }[] = [], over = first === last ? -1 : Math.min(legs.length - 1, Math.floor(cross * legs.length));
    legs.forEach((l, i) => {
      const e = this.edges[l.e], pts = piece(e.pts, e.cum, l.from, l.to), side = over < 0 || i < over ? first : i > over || legs.length > 1 ? last : 0;
      if (!line.length) line.push(pts[0]);
      for (let k = 1; k < pts.length; k++) if (dist(line[line.length - 1], pts[k]) > 0.25) { line.push(pts[k]); of.push({ w: e.w, side, open: e.open }); }
    });
    if (!of.length) return [this.point(p), this.point(q)];
    // One street only, and over it: half way.
    if (of[0].side === 0) {
      const a = line[0], b = line[line.length - 1], L = dist(a, b), t = Math.min(0.45, 2.5 / Math.max(L, 0.1)), m = lerp(a, b, 0.5);
      line.length = 0; line.push(a, lerp(m, a, t), lerp(m, b, t), b);
      const w = of[0].w, open = of[0].open;
      of.length = 0; of.push({ w, side: first, open }, { w, side: 0, open }, { w, side: last, open });
    }
    const off = (o: { w: number; side: number; open: number }) => (o.open ? aside * o.open : o.side * (o.w + aside * 0.28));
    const dir = (i: number): Spot => { const a = line[i], b = line[i + 1], L = dist(a, b) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
    // (Left of a way (x, z), with z running south, is (z, -x).)
    const beside = (c: Spot, d: Spot, by: number): Spot => [c[0] + d[1] * by, c[1] - d[0] * by];
    out.push(beside(line[0], dir(0), off(of[0])));
    for (let i = 1; i < line.length - 1; i++) {
      const d0 = dir(i - 1), d1 = dir(i), o0 = off(of[i - 1]), o1 = off(of[i]), turn = d0[0] * d1[1] - d0[1] * d1[0], straight = d0[0] * d1[0] + d0[1] * d1[1];
      const most = 1.5 * Math.max(Math.abs(o0), Math.abs(o1)) + 0.5;
      if (of[i - 1].side === of[i].side && !of[i - 1].open === !of[i].open && straight > -0.5 && Math.abs(turn) > 0.03) {
        // Round the corner where the two pavements meet.
        const n0: Spot = [d0[1], -d0[0]], n1: Spot = [d1[1], -d1[0]], det = n0[0] * n1[1] - n0[1] * n1[0], m: Spot = [(o0 * n1[1] - o1 * n0[1]) / det, (o1 * n0[0] - o0 * n1[0]) / det];
        if (Math.hypot(m[0], m[1]) <= most) { out.push([line[i][0] + m[0], line[i][1] + m[1]]); continue; }
      } else if (of[i - 1].side === of[i].side && straight > 0.99) { out.push(beside(line[i], d1, (o0 + o1) / 2)); continue; }
      // Over the road, or round a sharp corner: a few steps before it and after.
      const s0 = Math.min(2.2, dist(line[i - 1], line[i]) * 0.4), s1 = Math.min(2.2, dist(line[i], line[i + 1]) * 0.4);
      out.push(beside([line[i][0] - d0[0] * s0, line[i][1] - d0[1] * s0], d0, o0), beside([line[i][0] + d1[0] * s1, line[i][1] + d1[1] * s1], d1, o1));
    }
    const n = line.length - 2;
    out.push(beside(line[n + 1], dir(n), off(of[n])));
    return out;
  }
}
const CELL = 12;
const key = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
