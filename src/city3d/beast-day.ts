// The day of a town's animals (Phase 3, step 3, docs/pompeii-3d-plan.md): the carts and pack animals on the roads, the
// beasts that turn the mills, the dogs. As with the people (day.ts) all of it is worked out beforehand, so that where a cart
// is at any moment can be told from the clock alone. Nothing of three.js here: scripts/test/beasts.mjs tries it on the
// real town.
//
// What it rests on. The wheels are 1.44 m apart, as Pompeii's ruts are (most 1.2 to 1.5 m: Poehler, The Traffic Systems of
// Pompeii, 2017), and pass on both sides of the middle stepping stone; carts keep to the right to stop. The forum was closed to
// them, and so was Via dell'Abbondanza from the crossroads up to it: it lies 0.4 m higher than Via Stabiana there (Dobbins).
// Many streets went one way only: here all carts come down from the country gates to the harbour side in the morning, and go
// back up in the afternoon, so none meets another head on. The five animals in the bakery of the Chaste Lovers probably
// carried its goods (Genovese and Cocca, 2000): hence bread by donkey at dawn. Beasts worked the mills blindfolded, in a
// ring barely wide enough, a man pushing with them. When each one goes where is made up within that.
import { round, type Block } from './detour';
import { Streets, type On, type Spot } from './streets';
import type { Shop } from './day';

export type Load = 'jars' | 'sacks' | 'baskets' | 'timber' | null;
interface Turnout { /** where along the way */ s: number; /** how far to the right (m) */ by: number; /** how long the stretch is, to each side, and how long it takes to get over there */ long: number; ramp: number }
/** A piece of a way in time: from one place to another, or standing at one. */
interface Piece { t0: number; t1: number; s0: number; s1: number }
export interface Trip { id: number; kind: 'cart' | 'pack'; /** when it sets out and is gone, in hours */ from: number; till: number; way: Way; pieces: Piece[]; load: Load; /** 0 to 1, its own */ seed: number; /** outside the walls the road is not level */ hilly?: boolean }

const V = 1.02, SPEED_UP = 0.55, STEP = 1.5;
/** Pack animals go in the gap between the middle stone and the next, on their right. */
export const BESIDE = 0.7;
/** How far ahead of a cart's axle its mules are, and how far ahead of a pack animal the one who leads it. */
export const MULES = 1.95, LEADER = 1.45;
/** What each takes up, as rounds along its way: how far ahead of its own place, and how wide (radius). */
const ROUNDS = { cart: [[-0.35, 0.92], [0.7, 0.9], [2.0, 0.78], [2.75, 0.72]], pack: [[-0.45, 0.5], [0.3, 0.5], [1.2, 0.38]] } as const;

type Rand = () => number;
function rng(seed: number): Rand { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const dist = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const long = (l: Spot[]) => { let n = 0; for (let i = 1; i < l.length; i++) n += dist(l[i - 1], l[i]); return n; };
const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/** A line to drive along: a road's middle with its corners rounded, moved to one side, with places to pull out at. */
export class Way {
  readonly pts: Spot[] = [];
  readonly cum: number[] = [0];
  readonly out: Turnout[] = [];
  constructor(line: Spot[], private readonly beside: number, round: number) {
    // The little bends of a street's line are not corners.
    const p = plain(line, 0.05);
    this.pts.push(p[0]);
    for (let i = 1; i < p.length - 1; i++) {
      const a = p[i - 1], b = p[i], c = p[i + 1], la = dist(a, b), lb = dist(b, c), ua: Spot = [(b[0] - a[0]) / la, (b[1] - a[1]) / la], ub: Spot = [(c[0] - b[0]) / lb, (c[1] - b[1]) / lb];
      const turn = Math.acos(Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1])));
      if (turn < 0.05) { this.pts.push(b); continue; }
      // (Straight again before the stepping stones, some five metres from a crossing.)
      const cut = Math.min(Math.max(0.6, round * Math.tan(turn / 2)), 3.6, la * 0.48, lb * 0.48), n = Math.max(2, Math.ceil(turn / 0.16));
      for (let k = 0; k <= n; k++) {
        const t = k / n, u = 1 - t;
        this.pts.push([b[0] - ua[0] * cut * u * u + ub[0] * cut * t * t, b[1] - ua[1] * cut * u * u + ub[1] * cut * t * t]);
      }
    }
    this.pts.push(p[p.length - 1]);
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + dist(this.pts[i - 1], this.pts[i]));
  }
  get len() { return this.cum[this.cum.length - 1]; }
  /** How far to the right of the road's middle it is there. */
  aside(s: number) {
    let by = this.beside;
    for (const o of this.out) { const d = Math.abs(s - o.s) - o.long; if (d < o.ramp) by += o.by * (1 - ease(d / o.ramp)); }
    return by;
  }
  private i = 1;
  /** The place `s` metres along, and which way it goes there (dx, dz). */
  at(s: number, out = { x: 0, z: 0, dx: 0, dz: 0 }) {
    const { cum, pts } = this, q = Math.max(0, Math.min(this.len, s));
    // (Mostly the same stretch as the last time.)
    let i = this.i;
    if (!(cum[i - 1] <= q && q <= cum[i])) { let lo = 1, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < q) lo = m + 1; else hi = m; } i = this.i = lo; }
    const a = pts[i - 1], b = pts[i], L = cum[i] - cum[i - 1] || 1, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, by = this.aside(s), lean = (this.aside(s + 0.5) - this.aside(s - 0.5)), t = s - cum[i - 1];
    // (Right of a way (dx, dz), with z running south, is (-dz, dx).)
    out.x = a[0] + dx * t - dz * by; out.z = a[1] + dz * t + dx * by;
    const ex = dx - dz * lean, ez = dz + dx * lean, E = Math.hypot(ex, ez);
    out.dx = ex / E; out.dz = ez / E;
    return out;
  }
  /** Whether it comes within `R` metres of a point, as it is driven. */
  within([x, z]: Spot, R: number) {
    const p = { x: 0, z: 0, dx: 0, dz: 0 };
    for (let s = 0; s < this.len; s += 0.8) { this.at(s, p); const d = Math.max(Math.abs(p.x - x), Math.abs(p.z - z)); if (d > R + 3) s += d - R - 2; else if (Math.hypot(p.x - x, p.z - z) < R) return true; }
    return false;
  }
  /** The nearest place on it to a point: how far along, how far off, on which side (+1: the right). */
  nearest(p: Spot) {
    let d = Infinity, s = 0, side = 1;
    for (let i = 1; i < this.pts.length; i++) {
      const a = this.pts[i - 1], b = this.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)), q = Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
      if (q < d) { d = q; s = this.cum[i - 1] + t * Math.sqrt(L2); side = dx * (p[1] - a[1]) - dz * (p[0] - a[0]) > 0 ? 1 : -1; }
    }
    return { d, s, side };
  }
}
/** A line without the points that hardly bend it. */
function plain(p: Spot[], tol: number): Spot[] {
  if (p.length < 3) return p;
  const a = p[0], b = p[p.length - 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
  let far = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = Math.abs((p[i][0] - a[0]) * dz - (p[i][1] - a[1]) * dx) / L; if (d > far) { far = d; at = i; } }
  return far <= tol ? [a, b] : [...plain(p.slice(0, at + 1), tol).slice(0, -1), ...plain(p.slice(at), tol)];
}

/** Setting off and pulling up gently: how far on, so long after setting out, over `D` metres; and how long all of it takes. */
const lasts = (D: number) => { const up = V / SPEED_UP; return D > V * up ? D / V + up : 2 * Math.sqrt(D / SPEED_UP); };
function gone(D: number, t: number) {
  const T = lasts(D), up = Math.min(V / SPEED_UP, T / 2);
  t = Math.max(0, Math.min(T, t));
  return t < up ? (SPEED_UP * t * t) / 2 : t > T - up ? D - (SPEED_UP * (T - t) ** 2) / 2 : (SPEED_UP * up * up) / 2 + SPEED_UP * up * (t - up);
}
/** Where a trip is, `t` seconds after it set out: how far along, and how fast (m/s). */
export function along(trip: Trip, t: number): { s: number; v: number } {
  for (const p of trip.pieces) if (t < p.t1) {
    if (p.s0 === p.s1) return { s: p.s0, v: 0 };
    const D = p.s1 - p.s0, a = gone(D, t - p.t0);
    return { s: p.s0 + a, v: (gone(D, t - p.t0 + 0.25) - gone(D, t - p.t0 - 0.25)) / 0.5 };
  }
  return { s: trip.way.len, v: 0 };
}

export interface RoadPlan {
  /** The streets, with half the carriageway's width; plan metres, x east and y north. */
  streets: { name: string; cls: string; c: number; lines: [number, number][][] }[];
  /** Closed to wheels: by name; and those open only on one side of a point (x, y, the way that stays open). */
  closed: string[]; ends: Record<string, [number, number, number, number]>;
  /** Closed to beasts too. */ quiet: string[];
  /** Where carts come in from the country, and the gate on the harbour side. */
  gates: { country: [number, number][]; harbour: [number, number] | [number, number][] };
  /** An open square no wheels cross: its middle and how far round it. */ apart?: [number, number, number];
  shops: Shop[]; bakeries: [number, number][];
  stones: [number, number, number][];
  /** Where children play in the road: beasts go another way; and the fountains at its edge, which they go round (x, z). */ games: Spot[]; fountains: Spot[];
}

/** A trip's places in time, every STEP seconds from its start (`k0`: when that is): how far along it is (`on`), where the
 * rounds of what it takes up are (`at`: x and z of each), and when it stands. */
interface Track { kind: 'cart' | 'pack'; k0: number; on: Float32Array; at: Float32Array; stands: { k0: number; k1: number }[] }

/** A line in pieces, without what lies within a circle. */
function without(line: [number, number][], [x, y, r]: [number, number, number]) {
  const out: [number, number][][] = [];
  let run: [number, number][] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    for (let k = i > 1 ? 1 : 0; k <= n; k++) {
      const p: [number, number] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      if (Math.hypot(p[0] - x, p[1] - y) < r) { if (run.length > 1) out.push(run); run = []; } else if (!run.length || k === n || k === 0) run.push(p); else if (k < n && Math.hypot(a[0] + ((b[0] - a[0]) * (k + 1)) / n - x, a[1] + ((b[1] - a[1]) * (k + 1)) / n - y) < r) run.push(p);
    }
  }
  if (run.length > 1) out.push(run);
  return out;
}

export class Road {
  readonly trips: Trip[] = [];
  private readonly carts: Streets; private readonly lanes: Streets;
  private readonly r: Rand;
  /** To see who would be in whose way. */
  private readonly tracks: Track[] = [];
  private readonly stones: Spot[];
  constructor(readonly plan: RoadPlan, seed = 41) {
    this.r = rng(seed);
    const whole = (l: [number, number][]) => [l], parts = plan.apart ? (l: [number, number][]) => without(l, plan.apart!) : whole;
    const open = (name: string, line: [number, number][]) => { const e = plan.ends[name]; return e ? [[e[0], e[1]] as [number, number], ...line.filter((p) => (p[0] - e[0]) * e[2] + (p[1] - e[1]) * e[3] > 1).sort((a, b) => (a[0] - b[0]) * e[2] + (a[1] - b[1]) * e[3])] : line; };
    this.carts = new Streets(plan.streets.filter((s) => s.cls === 'main' && !plan.closed.includes(s.name)).flatMap((s) => s.lines.flatMap(parts).map((l) => ({ w: s.c, line: open(s.name, l) }))));
    this.lanes = new Streets(plan.streets.filter((s) => !plan.quiet.includes(s.name)).flatMap((s) => s.lines.flatMap(parts).map((l) => ({ w: s.c, line: open(s.name, l) }))));
    this.stones = plan.stones.map(([x, y]) => [x, -y]);
    for (const g of plan.games) this.lanes.shut(g, 4);
  }

  make() { for (const _ of this.all()) { /* on */ } return this; }
  async makeSlowly(rest: () => Promise<unknown>) {
    let t = performance.now();
    for (const _ of this.all()) if (performance.now() - t > 6) { await rest(); t = performance.now(); }
    return this;
  }

  private *all(): Generator<void> {
    const { r, plan } = this, at = (net: Streets, p: [number, number], reach = 16) => net.by([p[0], -p[1]], reach), country = plan.gates.country.map((g) => at(this.carts, g)).filter((x): x is On => !!x), quays = (Array.isArray(plan.gates.harbour[0]) ? plan.gates.harbour : [plan.gates.harbour]) as [number, number][], harbours = quays.map((g) => at(this.carts, g)).filter((x): x is On => !!x);
    // (Each gate has its own way down to the river: the shortest.)
    const short = (all: Spot[][]) => all.filter((l) => l.length > 1).sort((a, b) => long(a) - long(b))[0] ?? [];
    // ---- Carts: down to the harbour gate till noon, up from it in the afternoon.
    if (harbours.length && country.length) for (const [down, first, last, n] of [[true, 5.3, 11.4, 150], [false, 12.8, 16.9, 95]] as const) {
      const ways = country.map((g) => short(harbours.map((q) => down ? this.carts.road(g, q) : this.carts.road(q, g)))).filter((l) => l.length > 1);
      for (let i = 0; i < n; i++) {
        const line = ways[Math.floor(r() * ways.length)];
        if (!line) break;
        const load = down ? (['jars', 'sacks', 'jars', 'baskets', 'sacks', 'timber'] as const)[Math.floor(r() * 6)] : (['sacks', 'timber', null, 'jars', null] as const)[Math.floor(r() * 5)];
        this.send('cart', line, load, r() < 0.34 ? 1 : 0, first + (last - first) * ((i + r()) / n), 0.5);
        yield;
      }
    }
    // ---- Pack animals: bread before sunrise, then in from the gates to the shops and out again, some all afternoon.
    const gates = [...plan.gates.country, ...quays].map((g) => at(this.lanes, g)).filter((x): x is On => !!x), shops = plan.shops.filter((s) => s.hours).map((s) => ({ s, on: at(this.lanes, s.at, 8) })).filter((x): x is { s: Shop; on: On } => !!x.on);
    const near = (p: Spot, R: number, tries = 30) => { let best = shops[0], bd = Infinity; for (let k = 0; k < tries; k++) { const q = shops[Math.floor(r() * shops.length)], d = Math.abs(dist([q.s.at[0], -q.s.at[1]], p) - R * r()); if (d < bd) { bd = d; best = q; } } return best; };
    const go = (stops: On[], load: Load, h: number, slack: number, halts: number) => {
      const line: Spot[] = [];
      for (let i = 1; i < stops.length; i++) for (const p of this.lanes.road(stops[i - 1], stops[i])) if (!line.length || dist(line[line.length - 1], p) > 0.3) line.push(p);
      return line.length > 1 && !turnsBack(line) && this.send('pack', line, load, halts, h, slack);
    };
    for (const b of plan.bakeries) for (let i = 0; i < 6; i++) {
      const on = at(this.lanes, b, 9);
      if (!on || !shops.length) continue;
      for (let k = 0; k < 14; k++) if (go([on, near([b[0], -b[1]], 260).on], 'baskets', 4.9 + r() * 2.6, 0.5, 1)) break;
      yield;
    }
    if (gates.length && shops.length) for (let i = 0; i < 330; i++) {
      const a = gates[Math.floor(r() * gates.length)], s = near(this.lanes.point(a), 420), b = gates[Math.floor(r() * gates.length)], early = r() < 0.68;
      if (a === b) { yield; continue; }
      for (let k = 0; k < 14; k++) if (go([a, (k ? near(this.lanes.point(a), 420) : s).on, b], (['jars', 'sacks', 'baskets', 'baskets'] as const)[Math.floor(r() * 4)], early ? 5.6 + r() * 6.2 : 12.4 + r() * 4.6, 0.4, 1 + Math.floor(r() * 2))) break;
      yield;
    }
    this.trips.sort((a, b) => a.from - b.from);
    this.trips.forEach((t, i) => { t.id = i; });
  }

  private farFromStones(p: Spot, R: number) { return this.stones.every((q) => dist(p, q) > R); }

  /** One trip along a line, from about an hour of the day on, if the road is free then. */
  private send(kind: Trip['kind'], line: Spot[], load: Load, halts: number, hour: number, slack: number): boolean {
    const { r } = this, cart = kind === 'cart', base = cart ? 0 : BESIDE, way = new Way(line, base, cart ? 3.4 : 1.7), len = way.len;
    if (len < 40 || (!cart && this.plan.games.some((g) => way.within(g, 4)))) return false;
    for (const f of this.plan.fountains) {
      if (!way.within(f, cart ? 1.9 : 1.6)) continue;
      const q = way.nearest(f);
      way.out.push(cart ? { s: q.s - 1, by: -q.side * (1.95 - q.d), long: 3.2, ramp: 6 } : { s: q.s, by: -2 * BESIDE, long: 1.8, ramp: 2.6 });
    }
    // Where it stops to unload: before a shop on its right, away from the stepping stones.
    const stops: number[] = [];
    for (let k = 0; k < 60 && stops.length < halts; k++) {
      const s = this.plan.shops[Math.floor(r() * this.plan.shops.length)], q = way.nearest([s.at[0], -s.at[1]]);
      if (!s.hours || q.d > 6 || q.side < 0 || q.s < 22 || q.s > len - 22 || stops.some((x) => Math.abs(x - q.s) < 40)) continue;
      const p = way.at(q.s);
      if (!this.farFromStones([p.x, p.z], cart ? 13 : 9)) continue;
      stops.push(q.s);
    }
    stops.sort((a, b) => a - b);
    const pull = cart ? 0.95 : 0.55, stays = stops.map(() => (cart ? 200 + r() * 260 : 110 + r() * 300));
    // One lane wide and no room to pull over: a pack animal keeps to its place.
    for (const s of stops) if (!way.out.some((o) => Math.abs(o.s - s) < 14)) way.out.push({ s: s + (cart ? 1 : 0.4), by: pull * (cart || this.wide(way, s) ? 1 : 0.15), long: cart ? 3 : 1.6, ramp: cart ? 6 : 3 });
    const pieces: Piece[] = [], fixed = way.out.length;
    let t = 0, s = 0;
    for (const [i, x] of [...stops, len].entries()) {
      const T = lasts(x - s);
      pieces.push({ t0: t, t1: t + T, s0: s, s1: x });
      t += T; s = x;
      if (i < stops.length) { pieces.push({ t0: t, t1: t + stays[i], s0: s, s1: s }); t += stays[i]; }
    }
    const trip: Trip = { id: 0, kind, from: 0, till: 0, way, pieces, load, seed: r() }, whole = this.track(trip);
    for (let k = 0; k < 16; k++) {
      const from = Math.round(((hour + (k ? (k / 16) * slack * (k % 2 ? 1 : -1) : 0)) * 3600) / STEP);
      if (from < 0) continue;
      const track = { ...whole, k0: from };
      for (let tries = 0; tries < 7; tries++) {
        const hit = this.meets(trip, track);
        if (!hit) {
          trip.from = (from * STEP) / 3600; trip.till = trip.from + t / 3600;
          this.trips.push(trip); this.tracks.push(track);
          return true;
        }
        if (!this.giveWay(trip, hit)) break;
        // (Only where it pulls out does its way change.)
        if (track.at === whole.at) track.at = whole.at.slice();
        this.lay(trip, track, way.out[way.out.length - 1]);
      }
      way.out.length = fixed;
    }
    return false;
  }
  /** Whether the road is wide enough there to pull over to the kerb. */
  private wide(way: Way, s: number) { const p = way.at(s), on = this.lanes.by([p.x, p.z], 4); return !!on && this.lanes.edges[on.e].w > 1.7; }

  private track(trip: Trip): Track {
    const last = trip.pieces[trip.pieces.length - 1].t1, n = Math.ceil(last / STEP) + 1, on = new Float32Array(n);
    for (let k = 0; k < n; k++) on[k] = along(trip, k * STEP).s;
    const t: Track = { kind: trip.kind, k0: 0, on, at: new Float32Array(n * ROUNDS[trip.kind].length * 2), stands: trip.pieces.filter((q) => q.s0 === q.s1).map((q) => ({ k0: q.t0 / STEP, k1: q.t1 / STEP })) };
    this.lay(trip, t);
    return t;
  }
  /** Puts a trip's places in its track: all of them, or only those near where it pulls out. */
  private lay(trip: Trip, t: Track, near?: Turnout) {
    const R = ROUNDS[trip.kind], p = { x: 0, z: 0, dx: 0, dz: 0 }, from = near ? near.s - near.long - near.ramp - 4 : -Infinity, till = near ? near.s + near.long + near.ramp + 2 : Infinity;
    for (let k = 0; k < t.on.length; k++) {
      const s = t.on[k];
      if (s < from) continue;
      if (s > till) break;
      for (let j = 0; j < R.length; j++) { trip.way.at(s + R[j][0], p); t.at[(k * R.length + j) * 2] = p.x; t.at[(k * R.length + j) * 2 + 1] = p.z; }
    }
  }
  /** The first who would be in its way: where that is along it, and whether they were standing. */
  private meets(trip: Trip, a: Track): { s: number; by: 'cart' | 'pack'; stood: boolean } | null {
    const A = ROUNDS[a.kind], na = a.at.length / 2 / A.length;
    let first: { k: number; by: 'cart' | 'pack'; stood: boolean } | null = null;
    for (const b of this.tracks) {
      const B = ROUNDS[b.kind], nb = b.at.length / 2 / B.length, from = Math.max(a.k0, b.k0), till = Math.min(a.k0 + na, b.k0 + nb, first ? a.k0 + first.k : Infinity);
      for (let k = from; k < till; k++) {
        const i = (k - a.k0) * A.length * 2, j = (k - b.k0) * B.length * 2, dx = a.at[i] - b.at[j], dz = a.at[i + 1] - b.at[j + 1];
        if (dx > 9 || dx < -9 || dz > 9 || dz < -9) { k += Math.max(0, Math.floor((Math.max(Math.abs(dx), Math.abs(dz)) - 9) / (2.2 * V * STEP))); continue; }
        let hit = false;
        for (let m = 0; m < A.length && !hit; m++) for (let n = 0; n < B.length; n++) if (Math.hypot(a.at[i + m * 2] - b.at[j + n * 2], a.at[i + m * 2 + 1] - b.at[j + n * 2 + 1]) < A[m][1] + B[n][1] + 0.14) { hit = true; break; }
        if (hit) { first = { k: k - a.k0, by: b.kind, stood: b.stands.some((s) => k - b.k0 >= s.k0 - 4 && k - b.k0 <= s.k1 + 4) }; break; }
      }
    }
    return first && { s: along(trip, first.k * STEP).s, by: first.by, stood: first.stood };
  }
  /** Pulls out round whoever is in the way, if there is room and no stepping stones. */
  private giveWay(trip: Trip, hit: { s: number; by: 'cart' | 'pack'; stood: boolean }): boolean {
    const { way, kind } = trip;
    if (kind === 'cart' && !hit.stood) return false;
    const cart = kind === 'cart', s = hit.s + (hit.stood ? (cart ? 5 : 3.5) : 1.5), long = cart ? 6.5 : hit.stood ? 5 : 4, ramp = cart ? 6 : 3;
    // Past one that stands at the kerb: on the left. A beast before a cart on its way: to the right, against the kerb.
    const by = cart ? -0.92 : hit.stood || hit.by === 'pack' ? -2 * BESIDE : 0.9;
    if (way.out.some((o) => Math.abs(o.s - s) < o.long + long + o.ramp + ramp) || s < 8 || s > way.len - 8) return false;
    for (let d = -long - ramp; d <= long + ramp; d += 2) { const p = way.at(s + d); if (!this.farFromStones([p.x, p.z], cart ? 3.2 : 1.9)) return false; }
    if (by > 0 && !this.wide(way, s)) return false;
    way.out.push({ s, by, long, ramp });
    return true;
  }
}
/** Whether a line goes back on itself somewhere: nobody turns a loaded animal round in a lane. */
function turnsBack(p: Spot[]) {
  for (let i = 2; i < p.length; i++) { const a = p[i - 2], b = p[i - 1], c = p[i], l = dist(a, b) * dist(b, c); if (l && ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / l < -0.5) return true; }
  return false;
}

// ---- The dogs ----------------------------------------------------------------------------------------------------
export type DogDo = 'stand' | 'sniff' | 'sit' | 'lie' | 'sleep';
export interface DogStay { on: On; p: Spot; yaw: number; do: DogDo; from: number; till: number }
export interface Dog { id: number; kind: 'hound' | 'mastiff'; speed: number; aside: number; cross: number; stays: DogStay[]; /** a house's own, on its chain: where that is fixed (x, z) */ chain?: Spot }

/** The line a dog trots from one of its places to the next, along the pavements. */
export const dogWay = (net: Streets, d: Pick<Dog, 'aside' | 'cross'>, a: { on: On; p: Spot }, b: { on: On; p: Spot }, basins: readonly Block[] = []): Spot[] => round([a.p, ...net.walk(a.on, b.on, d.aside, d.cross), b.p], basins);
const far = (p: Spot[]) => p.reduce((s, q, i) => (i ? s + dist(p[i - 1], q) : 0), 0);

/** Dogs of the street, each about its own few corners: up and about early and late, asleep in the shade at noon; and the
 * great houses' guard dogs, chained inside the door (one died so in the house of Vesonius Primus, still on its chain).
 * `free`: whether there is room to lie down somewhere. */
export function dogs(net: Streets, doors: { at: [number, number]; into: number }[], squares: Spot[], free: (p: Spot) => boolean, seed = 5): Dog[] {
  const r = rng(seed), out: Dog[] = [], wide = net.edges.map((e, i) => ({ e, i })).filter(({ e }) => !e.open && e.w > 2.4 && e.len > 14), sum = wide.reduce((s, q) => s + q.e.len, 0);
  const spot = (near: Spot | null, wall: boolean): { on: On; p: Spot; yaw: number } | null => {
    for (let k = 0; k < 40; k++) {
      let x = r() * sum, q = wide[0];
      for (const w of wide) if ((x -= w.e.len) <= 0) { q = w; break; }
      if (!q) return null;
      const on: On = { e: q.i, s: 5 + r() * (q.e.len - 10), side: r() < 0.5 ? 1 : -1 }, m = net.point(on), n = net.point({ ...on, s: on.s + 1 });
      if (near && dist(m, near) > 75) continue;
      const dx = n[0] - m[0], dz = n[1] - m[1], by = (q.e.w + (wall ? 0.62 : -0.35)) * on.side, p: Spot = [m[0] + dz * by, m[1] - dx * by];
      if (!free(p)) continue;
      // Along the wall, or with its back to it.
      return { on, p, yaw: Math.atan2(dx, dz) + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * 0.7 };
    }
    return null;
  };
  for (let i = 0; i < 46; i++) {
    const home = i < 5 && squares.length ? { on: net.by(squares[i % squares.length], 30)!, p: squares[i % squares.length], yaw: r() * 6.28 } : spot(null, true);
    if (!home?.on) continue;
    const dog: Dog = { id: i, kind: r() < 0.82 ? 'hound' : 'mastiff', speed: 1.15 + r() * 0.75, aside: r() * 2 - 1, cross: r(), stays: [] };
    let t = 0, at = { ...home, do: 'sleep' as DogDo }, till = 4.3 + r() * 2.2;
    for (let k = 0; k < 40; k++) {
      dog.stays.push({ ...at, from: t, till });
      if (till >= 24) break;
      const late = till > 20.5 + r() * 2, noon = till > 11 && till < 14.6, what = late || (noon && r() < 0.6) ? 'sleep' : (['sniff', 'sniff', 'stand', 'sit', 'lie', 'lie'] as const)[Math.floor(r() * 6)];
      const next = late ? home : spot(home.p, what === 'lie' || what === 'sleep' || what === 'sit') ?? home, on = far(dogWay(net, dog, at, next)) / dog.speed / 3600;
      if (!(on < 0.4)) { dog.stays[dog.stays.length - 1].till = till = Math.min(24, till + 0.3); if (till >= 24) break; continue; }
      t = till + on;
      till = late ? 24 : Math.min(24, t + (what === 'sniff' ? 0.004 + r() * 0.012 : what === 'stand' ? 0.01 + r() * 0.03 : what === 'sit' ? 0.03 + r() * 0.15 : 0.15 + r() * (noon ? 1.2 : 0.6)));
      at = { ...next, do: what };
    }
    dog.stays[dog.stays.length - 1].till = 24;
    out.push(dog);
  }
  doors.forEach((d, i) => {
    const on = net.by([d.at[0], -d.at[1]], 12);
    if (!on) return;
    // A step and a half inside, by the passage's wall, looking out.
    const nx = Math.cos(d.into), nz = -Math.sin(d.into), side = i % 2 ? 1 : -1, p: Spot = [d.at[0] + nx * 1.75 - nz * 0.32 * side, -d.at[1] + nz * 1.75 + nx * 0.32 * side], stays: DogStay[] = [];
    if (!free(p)) return;
    for (let t = 0; t < 24; ) { const night = t < 5 || t > 21.5, long = night ? 1 : 0.15 + r() * 0.8; stays.push({ on, p, yaw: Math.atan2(-nx, -nz) + (r() - 0.5) * 0.5, do: night ? 'sleep' : (['lie', 'lie', 'sit', 'sleep'] as const)[Math.floor(r() * 4)], from: t, till: Math.min(24, t + long) }); t += long; }
    stays[stays.length - 1].till = 24;
    out.push({ id: 100 + i, kind: 'mastiff', speed: 1, aside: 0, cross: 0, stays, chain: [d.at[0] + nx * 2.1 - nz * 0.72 * side, -d.at[1] + nz * 2.1 + nx * 0.72 * side] });
  });
  return out;
}
/** Carts and pack animals on the road past the tombs (`line`, from the gate; Phase 4, step 4): into town till noon, home again in the
 * afternoon, one behind the other at the same pace, so that none meets or overtakes another. */
export function countryTrips(line: Spot[], seed = 23): Trip[] {
  const r = rng(seed), into = new Way([...line].reverse(), 0, 3.4), home = new Way(line, 0, 3.4), out: Trip[] = [];
  for (const [way, first, last, n] of [[into, 5.7, 11.6, 150], [home, 12.7, 16.9, 100]] as const) for (let i = 0; i < n; i++) {
    const kind = r() < 0.4 ? 'cart' as const : 'pack' as const, from = first + ((last - first) * (i + 0.35 * r())) / n, long = way.len / V, load = way === into ? (['jars', 'sacks', 'baskets', 'baskets', 'timber'] as const)[Math.floor(r() * 5)] : r() < 0.6 ? null : ('sacks' as const);
    out.push({ id: 100000 + out.length, kind, from, till: from + long / 3600, way, pieces: [{ t0: 0, t1: long, s0: 0, s1: way.len }], load: kind === 'pack' && load === 'timber' ? 'baskets' : load, seed: r(), hilly: true });
  }
  return out;
}

/** Where a dog is in its day: the stay it is at, or on the way to (`on`: how long since it set out, in hours; -1: there). */
export function dogAt(d: Dog, hour: number): { i: number; on: number } {
  let i = 0;
  while (i < d.stays.length - 1 && d.stays[i].till <= hour) i++;
  return d.stays[i].from > hour && i > 0 ? { i, on: hour - d.stays[i - 1].till } : { i, on: -1 };
}

/** The hours a mill turns: from before its bakery's boards come down till the bread for the next day is ground. */
export const milling = (hours: [number, number]): [number, number] => [hours[0] - 0.6, Math.min(hours[1] - 0.6, 13.4)];
