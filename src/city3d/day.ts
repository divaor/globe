// The day of a town's people (Phase 3, step 2, docs/pompeii-3d-plan.md): who lives behind which door, what they do, and
// where they are at any hour. Some 7,000 of Pompeii's 11,000 have a day of their own here, those who are out and about; the
// rest are taken to be indoors. A day is a list of stays, each at a place from one time to another, with the way from the
// last one in between; so anyone's place at any moment can be told from the clock alone, and the slider can jump anywhere.
// people.ts gives bodies to those near the camera. Nothing of three.js here: scripts/test/day.mjs tries it on the real town.
//
// The hours are the Romans' own, twelve from sunrise to sunset. Martial tells them off (Epigrams 4.8): the first two for
// calling on one's patron, the third for the lawyers, work of all kinds till the end of the fifth, rest in the sixth, an end
// to work in the seventh, exercise and the baths in the eighth, dinner in the ninth. Women had the baths in the morning
// where there was one set for both, men from the eighth hour on (the rules of the baths at Vipasca, CIL II 5181). A frieze
// from the house of Julia Felix, probably of Pompeii's forum, shows people buying, selling and reading a notice, and a
// schoolboy being punished: hence the class under the colonnade. Shops: scripts/data/city3d/hours.mjs. Who does what when is made up within that.
import { atBasin, beside, round, type Block } from './detour';
import type { LifePlan, LifeStop, Status } from './lives';
import { statusOf, type Role } from './roles';
import { Streets, type On, type Spot, type Street } from './streets';

/** What someone does while they stay: out of sight, or as one sees them. */
export type Do = 'in' | 'counter' | 'look' | 'stand' | 'talk' | 'listen' | 'nuts' | 'ball' | 'tag' | 'tread' | 'sweep';
/** What someone carries on their way: a jug, a sack or a wine jar on the shoulder, a loaf or folded cloth in their arms. */
export type Load = 'jug' | 'bread' | 'cloth' | 'sack' | 'amphora';
export interface Stay { on: On; p: Spot; yaw: number; do: Do; from: number; till: number; /** by way of here: a shop's door */ via?: Spot; /** and from there in, corner by corner */ path?: Spot[]; /** children's games: which, and whose turn */ game?: number; turn?: number; /** carried on the way here */ with?: Load; /** by a fountain: what they carry stands on its rim */ rim?: boolean; /** a stop of one of the lives to follow (lives.ts); seen from behind them */ stop?: string; past?: boolean }
export interface Soul { id: number; kind: string; /** what their day is about, and what they are in the town's eyes (roles.ts) */ role: Role; status: Status; /** m/s */ speed: number; aside: number; cross: number; stays: Stay[];
  /** one of the four to follow (lives.ts), or with one of them */ life?: LifePlan; with?: Soul; /** the kind of shop they keep */ shop?: string }
/** Lanterns after dark: so many of those out in the streets carry one, from so long after sunset until so long before sunrise (hours). */
const LANTERN = { share: 0.5, dusk: 0.3 };
export const lanternTime = (hour: number, rise: number, set: number) => hour > set + LANTERN.dusk || hour < rise - LANTERN.dusk;
/** Whether someone has a lantern with them then, at a stay (or on their way to it): the four and their company always, and whoever
 * is being followed; not who is at work behind a counter, or has something else to carry. */
export const hasLantern = (s: Soul, st: Stay, onWay: boolean, followed = false) =>
  !st.with && st.game === undefined && (onWay || st.do !== 'counter') && (followed || !!s.life || !!s.with || (s.id * 0.618034) % 1 < LANTERN.share);
export interface Game { p: Spot; on: On; yaw: number; do: 'nuts' | 'ball' | 'tag'; players: number }
/** Where a player stands: round the nuts; at the corners of a long triangle for the ball, for the road is narrow between
 * its pavements; close together before a chase. */
export function playerAt(g: Game, turn: number, inwards = 0): Spot {
  const a = (turn / g.players) * Math.PI * 2, [along, across] = g.do === 'nuts' ? [0.72, 0.72] : g.do === 'ball' ? [1.95, 0.95] : [1.1, 0.7], f = Math.cos(a) * (along - inwards), s = Math.sin(a) * (across - inwards * 0.5);
  const dx = Math.sin(g.yaw), dz = Math.cos(g.yaw);
  return [g.p[0] + dx * f + dz * s, g.p[1] + dz * f - dx * s];
}
export interface Shop { at: [number, number]; face: number; kind: string; w: number; h?: number; in?: number; hours?: [number, number]; /** where its keeper stands, if the middle is taken (a mill) */ post?: [number, number] }

/** What the day is made from; the city's own places are in cities.ts. All in plan metres, x east and y north. */
export interface TownPlan {
  streets: Street[];
  /** Street doors: where one steps out, and which way is in. */
  doors: [number, number, number][];
  /** Doors of the great houses, whose masters have callers in the morning. */
  great: [number, number, number][];
  shops: Shop[];
  /** The baths' doors, and how many of ten go to each. */
  baths: { at: [number, number]; share: number }[];
  fountains: [number, number][];
  /** Their basins, to walk round (detour.ts). */
  basins?: Block[];
  gates: [number, number][];
  square: { from: [number, number]; to: [number, number]; half: number; /** under its colonnade: the school */ school?: [number, number]; /** kept clear: [x, y] */ clear: [number, number][] } | null;
  /** The four whose day can be followed (lives.ts). */
  lives?: LifePlan[];
  rise: number; set: number;
  /** How full its streets are against Pompeii's; left out: as its doors are to Pompeii's. */
  full?: number;
}

type Rand = () => number;
function rng(seed: number): Rand { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const d2 = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Facing in at a door, as the figures turn (0: +z, south). */
const yawIn = (face: number) => Math.atan2(Math.cos(face), -Math.sin(face));

interface Place { on: On; p: Spot; yaw: number; via?: Spot; path?: Spot[] }
/** Somewhere one person fits, and when it is taken. */
interface Slot extends Place { do: Do; busy: [number, number][] }
interface Shopfront extends Place { shop: Shop; behind: Spot; slots: Slot[] }

export const SPEED: Record<string, number> = { old: 0.72, toga: 0.82, matron: 0.85, veiled: 0.9, woman: 0.95, girl: 0.95, boy: 1.05, kid: 0.9, shorts: 0.85 };
const free = (s: Slot, a: number, b: number) => s.busy.every(([c, d]) => b <= c || a >= d);

/** One person's day as it is put together: where they are and what time it is. */
class Diary {
  t = 0;
  constructor(private readonly net: Streets, readonly soul: Soul, home: Place) {
    soul.stays.push({ ...home, do: 'in', from: 0, till: 0 });
  }
  get last() { return this.soul.stays[this.soul.stays.length - 1]; }
  /** How long the way to a place takes from here (hours). */
  takes(to: Place) { return (this.net.far(this.last.on, to.on) + 3) / this.soul.speed / 3600; }
  /** Stays where they are until then. */
  wait(till: number) { this.t = Math.max(this.t, till); this.last.till = this.t; return this; }
  /** Goes there now, and stays for so long. */
  go(to: Place, what: Do, long: number, more: Partial<Stay> = {}) {
    const on = this.takes(to);
    if (!(on < 3) || this.t + on > 23.98) return this;
    this.last.till = this.t;
    const from = this.t + on, till = Math.min(23.99, from + Math.max(0.01, long));
    this.soul.stays.push({ on: to.on, p: to.p, yaw: to.yaw, ...(to.via ? { via: to.via } : {}), do: what, from, till, ...more });
    this.t = till;
    return this;
  }
  /** Goes there now and stays until then. */
  until(to: Place, what: Do, till: number, more: Partial<Stay> = {}) { return this.go(to, what, till - this.t - this.takes(to), more); }
}

export class Day {
  readonly net: Streets;
  readonly souls: Soul[] = [];
  readonly games: Game[] = [];
  /** Games one of the four stops to watch, and when: the children are at it then. */
  private readonly watched = new Map<Game, number>();
  /** The places the four have taken for themselves, by the stay they are for. */
  private readonly taken = new Map<Stay, [number, number]>();
  /** The four to follow. */
  readonly lives: Soul[] = [];
  private readonly homes: Place[] = [];
  private readonly fronts: Shopfront[] = [];
  private readonly bars: Shopfront[] = [];
  private readonly baths: { place: Place; share: number }[] = [];
  private readonly wells: Slot[][] = [];
  private readonly gates: Place[] = [];
  private readonly great: Place[] = [];
  /** The square's little groups: places round a middle, the first one's the talker's. */
  private readonly groups: Slot[][] = [];
  private readonly school: Slot[] = [];
  private readonly r: Rand;
  private readonly H: (roman: number) => number;

  constructor(readonly plan: TownPlan, seed = 79) {
    const r = (this.r = rng(seed));
    // The Roman hours, 0 to 12.
    this.H = (h) => plan.rise + ((plan.set - plan.rise) * h) / 12;
    const sq = plan.square;
    this.net = new Streets([...plan.streets, ...(sq ? [{ w: 0, line: [sq.from, sq.to] as [number, number][], open: sq.half * 0.7 }] : [])]);
    const place = (at: [number, number], yaw = 0, reach = 7): Place | null => { const p: Spot = [at[0], -at[1]], on = this.net.by(p, reach); return on && { on, p, yaw }; };
    const some = <T>(l: (T | null)[]) => l.filter((x): x is T => !!x);
    this.homes = some(plan.doors.map(([x, y, f]) => place([x, y], yawIn(f))));
    this.great = some(plan.great.map(([x, y, f]) => place([x, y], yawIn(f))));
    this.gates = some(plan.gates.map((g) => place(g, 0, 15)));
    this.baths = plan.baths.flatMap((b) => { const q = place(b.at, 0, 30); return q ? [{ place: q, share: b.share }] : []; });
    for (const f of plan.fountains) {
      const on = this.net.by([f[0], -f[1]], 7);
      if (!on) continue;
      // Beside its basin, on the street's side, and to the left and right of there.
      const c: Spot = [f[0], -f[1]], k = plan.basins?.find((b) => d2(b.c, c) < 0.5);
      if (k) { this.wells.push([-0.85, 0, 0.85].map((s) => ({ on, ...atBasin(k, s, 0.5), do: 'stand' as Do, busy: [] }))); continue; }
      const m = this.net.point(on), L = d2(c, m), ux = L > 0.4 ? (m[0] - c[0]) / L : 1, uz = L > 0.4 ? (m[1] - c[1]) / L : 0;
      this.wells.push([-0.9, 0, 0.9].map((s) => { const p: Spot = [c[0] + ux * 1.35 - uz * s, c[1] + uz * 1.35 + ux * s]; return { on, p, yaw: Math.atan2(c[0] - p[0], c[1] - p[1]), do: 'stand' as Do, busy: [] }; }));
    }
    for (const s of plan.shops) {
      if (!s.hours) continue;
      const q = place(s.at, yawIn(s.face));
      if (!q) continue;
      const nx = Math.cos(s.face), nz = -Math.sin(s.face), back = s.kind === 'bar' ? 2.9 : 2.6, n = s.kind === 'bar' ? 4 : s.w > 2.6 ? 3 : 2;
      // Customers stand along the opening; (nx, nz) points in, (-nz, nx) along the front.
      const slots: Slot[] = Array.from({ length: n }, (_, i) => {
        const a = ((i + 0.5) / n - 0.5) * Math.min(s.w - 0.4, n * 0.95), at: Spot = [q.p[0] - nz * a, q.p[1] + nx * a], p = beside(at, plan.basins ?? []) ?? at; // (a basin before the shop)
        return { on: q.on, p, yaw: q.yaw + (r() - 0.5) * 0.5, do: (s.kind === 'bar' ? ['stand', 'talk', 'listen', 'stand'] : ['look', 'look', 'stand'])[i % 4] as Do, busy: [] };
      });
      // Two of a bar's customers talk to each other.
      if (n === 4) { slots[1].yaw = Math.atan2(slots[2].p[0] - slots[1].p[0], slots[2].p[1] - slots[1].p[1]); slots[2].yaw = slots[1].yaw + Math.PI; }
      const f: Shopfront = { ...q, shop: s, behind: s.post ? [s.post[0], -s.post[1]] : [q.p[0] + nx * back, q.p[1] + nz * back], slots };
      this.fronts.push(f);
      if (s.kind === 'bar') this.bars.push(f);
    }
    if (sq) this.gatherings(sq);
    this.playgrounds();
  }

  /** Everyone's day, all at once; or a few at a time, letting `rest` come between. */
  make() { for (const _ of this.people()) { /* on */ } return this; }
  async makeSlowly(rest: () => Promise<unknown>) {
    let t = performance.now();
    for (const _ of this.people()) if (performance.now() - t > 7) { await rest(); t = performance.now(); }
    return this;
  }

  // ---------------------------------------------------------------- the places
  private gatherings(sq: NonNullable<TownPlan['square']>) {
    const { r } = this, dx = sq.to[0] - sq.from[0], dy = sq.to[1] - sq.from[1], L = Math.hypot(dx, dy), done: Spot[] = [];
    const on = (p: Spot) => this.net.by(p, sq.half + 4, true);
    for (let tries = 0; tries < 400 && this.groups.length < 34; tries++) {
      const s = 0.03 + 0.94 * r(), t = (r() * 2 - 1) * (sq.half - 1.5), c: Spot = [sq.from[0] + dx * s + (dy / L) * t, -(sq.from[1] + dy * s - (dx / L) * t)];
      if (done.some((q) => d2(q, c) < 4.2) || sq.clear.some((q) => d2([q[0], -q[1]], c) < 7)) continue;
      const o = on(c);
      if (!o) continue;
      done.push(c);
      const n = 2 + Math.floor(r() * 3.4), R = n === 2 ? 0.55 : 0.42 + n * 0.12, turn = r() * 6.28;
      this.groups.push(Array.from({ length: n }, (_, i) => {
        const a = turn + (i / n) * Math.PI * 2 + (r() - 0.5) * 0.3;
        return { on: o, p: [c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R] as Spot, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), do: (i === 0 ? 'talk' : i === 1 ? 'listen' : 'stand') as Do, busy: [] };
      }));
    }
    // The class under the colonnade: the teacher, and his pupils in two rows before him.
    if (!sq.school) return;
    const c: Spot = [sq.school[0], -sq.school[1]], o = on(c) ?? this.net.by(c, 25), ax = dx / L, az = -dy / L;
    if (!o) return;
    this.school.push({ on: o, p: c, yaw: Math.atan2(ax, az), do: 'talk', busy: [] });
    for (let i = 0; i < 12; i++) {
      const f = 1.9 + Math.floor(i / 4) * 0.85, g = ((i % 4) - 1.5) * 0.75 + (r() - 0.5) * 0.15, p: Spot = [c[0] + ax * f - az * g, c[1] + az * f + ax * g];
      this.school.push({ on: o, p, yaw: Math.atan2(c[0] - p[0], c[1] - p[1]), do: i % 5 === 3 ? 'stand' : 'listen', busy: [] });
    }
  }

  /** Quiet lanes where children play: on the road itself, away from the corners. */
  private playgrounds() {
    const { r, net } = this, lanes = net.edges.map((e, i) => ({ e, i })).filter(({ e }) => !e.open && e.w < 2.6 && e.len > 22), sum = lanes.reduce((s, l) => s + l.e.len, 0);
    for (let tries = 0; tries < 900 && this.games.length < 72 && sum; tries++) {
      let x = r() * sum, l = lanes[0];
      for (const q of lanes) if ((x -= q.e.len) <= 0) { l = q; break; }
      const on: On = { e: l.i, s: 8 + r() * (l.e.len - 16), side: 1 }, p = net.point(on), q = net.point({ ...on, s: on.s + 1 }), what = (['nuts', 'ball', 'tag'] as const)[this.games.length % 3];
      if (this.games.some((g) => d2(g.p, p) < 38)) continue;
      this.games.push({ p, on, yaw: Math.atan2(q[0] - p[0], q[1] - p[1]), do: what, players: what === 'ball' ? 3 : 4 });
    }
  }

  private bath() { let x = this.r() * this.baths.reduce((s, b) => s + b.share, 0); for (const b of this.baths) if ((x -= b.share) <= 0) return b.place; return this.baths[0]?.place; }
  /** A shop that is open when they get there, rather near than far. */
  private shop(d: Diary, long: number, of = this.fronts) {
    let best: Shopfront | null = null, bd = Infinity;
    for (let k = 0; k < 14 && of.length; k++) {
      const f = of[Math.floor(this.r() * of.length)], far = d2(f.p, d.last.p) * (0.25 + this.r());
      if (far >= bd || f.on.e === d.last.on.e && d2(f.p, d.last.p) < 1) continue;
      const at = d.t + d.takes(f), [a, b] = f.shop.hours!;
      if (at < a + 0.05 || at + long > b - 0.03) continue;
      best = f; bd = far;
    }
    return best;
  }
  /** One of several places to stand, if one is free all that time. */
  private slot(d: Diary, slots: Slot[], long: number) {
    if (!slots.length) return null;
    const from = d.t + d.takes(slots[0]), s = slots.find((q) => free(q, from - 0.02, from + long + 0.05));
    if (s) s.busy.push([from - 0.02, from + long + 0.05]);
    return s ?? null;
  }
  private errand(d: Diary, long = 0.04 + this.r() * 0.12, of?: Shopfront[]) {
    const f = this.shop(d, long, of), s = f && this.slot(d, f.slots, long);
    if (s) d.go(s, s.do, long);
    return d;
  }
  /** In the square: joins a group, or stands about; `pull`: rather a group someone is in already. */
  private forum(d: Diary, long: number) {
    if (!this.groups.length) return d;
    const at = d.t + d.takes(this.groups[0][0]);
    let g = this.groups[0], best = -1;
    for (let k = 0; k < 7; k++) {
      const q = this.groups[Math.floor(this.r() * this.groups.length)], there = q.filter((s) => !free(s, at, at + long)).length;
      const score = there === q.length ? -1 : there + this.r() * 0.6;
      if (score > best) { best = score; g = q; }
    }
    const s = best >= 0 && this.slot(d, g, long);
    if (s) d.go(s, s.do, long);
    return d;
  }

  // ---------------------------------------------------------------- the people
  private soul(role: Role, kind: string, home: Place) {
    const r = this.r, id = this.souls.length, s: Soul = { id, kind, role, status: statusOf(role, id), speed: (SPEED[kind] ?? 1) * (1 + r() * 0.35), aside: r() * 2 - 1, cross: r(), stays: [] };
    this.souls.push(s);
    return new Diary(this.net, s, home);
  }
  private home() { return this.homes[Math.floor(this.r() * this.homes.length)]; }
  /** A home near a place. */
  private nearby(p: Spot) { let best = this.homes[0], bd = Infinity; for (let k = 0; k < 24; k++) { const h = this.home(), d = d2(h.p, p) * (0.4 + this.r()); if (d < bd) { bd = d; best = h; } } return best; }
  private back(d: Diary, home: Place, load?: Load) { d.go(home, 'in', 0.01, load && d.soul.stays.length > 1 ? { with: load } : {}); d.wait(24); }

  /** The four to follow and those who go with them, before anyone else, so that the places they need are free. */
  private known() {
    for (const plan of this.plan.lives ?? []) {
      const door = this.door(plan.home);
      if (!door) continue;
      const s: Soul = { id: this.souls.length, kind: plan.kind, role: 'life', status: plan.status, speed: plan.speed, aside: 0, cross: 0.5, stays: [{ ...door, do: 'in', from: 0, till: 0 }], life: plan };
      this.souls.push(s); this.lives.push(s);
      for (const stop of plan.stops) { const to = this.stopAt(stop, s); if (to) this.next(s, to, stop); }
      s.stays[s.stays.length - 1].till = 24;
      for (const c of plan.company ?? []) {
        const [a, b] = c.stops.map((id) => s.stays.findIndex((t) => t.stop === id));
        if (a < 0 || b < a) continue;
        const own = (c.from && this.door(c.from)) || this.nearby(door.p), w: Soul = { id: this.souls.length, kind: c.kind, role: c.role as Role, status: c.status, speed: plan.speed, aside: -c.off[0] * 0.13, cross: 0.5, stays: [{ ...own, do: 'in', from: 0, till: 0 }], with: s };
        this.souls.push(w);
        // A step behind, round them where they stop, turned to them.
        const lag = -c.off[1] / plan.speed / 3600;
        s.stays.slice(a, b + 1).forEach((t, i) => {
          const sin = Math.sin(t.yaw), cos = Math.cos(t.yaw), p: Spot = [t.p[0] + cos * c.off[0] + sin * c.off[1], t.p[1] - sin * c.off[0] + cos * c.off[1]];
          const stay: Stay = { on: t.on, p, yaw: t.do === 'talk' && c.role === 'names' ? t.yaw : Math.atan2(t.p[0] - p[0], t.p[1] - p[1]) + (t.do === 'look' ? 0.9 : 0), do: c.do, from: t.from + lag, till: Math.min(23.9, t.till + lag), ...(t.via ? { via: t.via } : {}), ...(t.path ? { path: t.path } : {}) };
          if (!i) w.stays[0].till = Math.max(0, stay.from - this.long(w, stay) / w.speed / 3600);
          w.stays.push(stay);
          // (Nobody else takes that place.)
          for (const l of [...this.groups, ...this.wells, ...this.fronts.map((f) => f.slots)]) for (const q of l) if (d2(q.p, p) < 0.6) q.busy.push([stay.from - 0.05, stay.till + 0.05]);
        });
        const last = w.stays[w.stays.length - 1], home: Stay = { ...own, do: 'in', from: 0, till: 24 };
        home.from = last.till + this.long(w, home) / w.speed / 3600;
        w.stays.push(home);
      }
    }
  }
  private door([x, y]: [number, number]): Place | null { const p: Spot = [x, -y], on = this.net.by(p, 12), m = on && this.net.point(on); return on && { on, p, yaw: Math.atan2(p[0] - m![0], p[1] - m![1]) }; }
  /** Where a stop is: the place given, or a free one at the nearest shop, fountain, group or game. */
  private stopAt(q: LifeStop, s: Soul): (Place & { do: Do; taken?: [number, number] }) | null {
    const at: Spot = [q.at[0], -q.at[1]], near = <T>(l: T[], p: (t: T) => Spot) => l.reduce<T | null>((a, b) => (!a || d2(p(b), at) < d2(p(a), at) ? b : a), null);
    if (q.by === 'game') {
      const g = near(this.games, (t) => t.p);
      if (!g) return null;
      this.watched.set(g, q.from);
      // On the pavement beside it.
      const w = this.net.edges[g.on.e].w + 0.1, p: Spot = [g.p[0] + Math.cos(g.yaw) * w, g.p[1] - Math.sin(g.yaw) * w];
      return { on: { ...g.on, side: this.net.by(p, 6)?.side ?? 1 }, p, yaw: Math.atan2(g.p[0] - p[0], g.p[1] - p[1]), do: q.do };
    }
    if (q.by) {
      const open = this.fronts.filter((f) => f.shop.hours![0] < q.from && f.shop.hours![1] > q.till && f.shop.kind === q.by);
      const slots = q.by === 'well' ? near(this.wells, (w) => w[0].p) : q.by === 'group' ? near(this.groups, (g) => g[0].p) : near(open, (f) => f.p)?.slots, slot = slots?.find((x) => free(x, q.from - 0.05, q.till + 0.05));
      if (!slot) return null;
      const taken: [number, number] = [q.from - 0.05, q.till + 0.05];
      slot.busy.push(taken);
      return { on: slot.on, p: slot.p, yaw: slot.yaw, do: q.do, taken };
    }
    const door = this.door(q.at);
    if (!door) return null;
    const p: Spot = q.stand ? [q.stand[0], -q.stand[1]] : door.p, look: Spot | null = q.look ? [q.look[0], -q.look[1]] : null, was = s.stays[s.stays.length - 1];
    return { on: door.on, p, yaw: look ? Math.atan2(look[0] - p[0], look[1] - p[1]) : q.do === 'in' ? door.yaw : was.yaw, ...(d2(p, door.p) > 0.6 ? { via: door.p } : {}), ...(q.way ? { path: q.way.map(([x, y]): Spot => [x, -y]) } : {}), do: q.do };
  }
  /** How long the way to a stay is, from the one before it (m). */
  private long(s: Soul, to: Stay) {
    s.stays.push(to);
    const w = this.way(s, s.stays.length - 1);
    s.stays.pop();
    let l = 0;
    for (let i = 1; i < w.length; i++) l += d2(w[i - 1], w[i]);
    return l;
  }
  /** The next stop of someone's day: they set out in time to be there when it says, or as soon as they can. */
  private next(s: Soul, { taken, ...to }: Place & { do: Do; taken?: [number, number] }, q: LifeStop) {
    const last = s.stays[s.stays.length - 1], until = this.taken.get(last), stay: Stay = { ...to, from: q.from, till: q.till, ...(q.quiet ? {} : { stop: q.id }), ...(q.with ? { with: q.with } : {}), ...(q.by === 'well' ? { rim: true } : {}), ...(q.past ? { past: true } : {}) };
    const on = this.long(s, stay) / s.speed / 3600;
    last.till = Math.max(last.from, q.from - on);
    if (until) until[1] = last.till + 0.05;
    if (taken) this.taken.set(stay, taken);
    stay.from = last.till + on; stay.till = Math.max(stay.from + 0.01, q.till);
    s.stays.push(stay);
  }

  private *people(): Generator<void> {
    if (!this.homes.length) return;
    this.known();
    const { r, H } = this, some = <T>(a: T[]) => a[Math.floor(r() * a.length)], mix = (o: [string, number][]) => { let x = r() * o.reduce((s, q) => s + q[1], 0); for (const [k, w] of o) if ((x -= w) <= 0) return k; return o[0][0]; };
    const about = (h: number, by: number) => h + (r() - 0.5) * 2 * by;
    const town = this.plan.full ?? this.plan.doors.length / 1900; // (part of a town has part of its people)
    const times = function* (n: number, f: (i: number) => void): Generator<void> { for (let i = 0; i < Math.round(n * Math.min(1, town)); i++) { f(i); if (i % 20 === 19) yield; } };

    // Those who keep the shops: behind the counter from the boards coming down to their going up.
    for (const f of this.fronts) {
      const over = r() < 0.55, home = over ? f : this.nearby(f.p), d = this.soul('keeper', mix([['worker', 4], ['porter', 2], ['citizen', 4], ['old', 2], ['woman', 3], ['matron', 2]]), home), [a, b] = f.shop.hours!, post: Place = { on: f.on, p: f.behind, yaw: f.yaw + Math.PI, via: f.p };
      d.soul.shop = f.shop.kind;
      if (d.soul.kind === 'matron' && d.soul.status === 'enslaved') d.soul.status = 'freed';
      d.wait(Math.max(0, a - d.takes(post)));
      d.until(post, 'counter', b);
      if (b < H(10.5) && r() < 0.4 && this.baths.length) d.go(this.bath(), 'in', 0.7 + r() * 0.6);
      else if (b < 18 && r() < 0.25) this.errand(d, 0.3 + r() * 0.7, this.bars);
      this.back(d, home);
      if (f.p[0] % 1 < 0.05) yield;
    }
    // Bakers' men, up long before the Sun; and those who fetch the first bread.
    const bakeries = this.fronts.filter((f) => f.shop.kind === 'bakery');
    yield* times(60, () => { if (!bakeries.length) return; const f = some(bakeries), home = this.nearby(f.p), d = this.soul('baker', mix([['worker', 3], ['porter', 2]]), home); d.wait(about(4.35, 0.25)); d.until({ on: f.on, p: f.behind, yaw: f.yaw, via: f.p }, 'in', about(H(6), 0.5)); this.back(d, home); });
    yield* times(240, () => { if (!bakeries.length) return; const f = some(bakeries), home = this.nearby(f.p), d = this.soul('bread', mix([['boy', 3], ['girl', 2], ['woman', 4], ['old', 1], ['worker', 2]]), home); d.wait(about(H(0.2), 0.8)); this.errand(d, 0.03 + r() * 0.05, bakeries); this.back(d, home, 'bread'); });

    // Working men: to work soon after sunrise, a bite at a bar about the fifth hour, done in the eighth or ninth; then
    // the baths, and some to a bar till late.
    yield* times(1350, () => {
      const f = some(this.fronts), home = this.nearby(f.p), d = this.soul('worker', mix([['worker', 6], ['porter', 4]]), home), work: Place = { on: f.on, p: f.behind, yaw: f.yaw, via: f.p };
      d.wait(about(H(0.7), 0.5));
      if (r() < 0.55) {
        d.until(work, 'in', about(H(5.4), 0.6));
        this.errand(d, 0.15 + r() * 0.25, this.bars);
        d.until(work, 'in', about(H(8.6), 0.7));
      } else for (const end = about(H(8.4), 0.6); d.t < end; ) { const n = d.t; this.errand(d, 0.05 + r() * 0.1); if (r() < 0.45) d.go(work, 'in', 0.1 + r() * 0.5); if (d.t === n) { d.go(work, 'in', 0.1); if (d.t === n) break; } }
      if (r() < 0.5 && this.baths.length) d.go(this.bath(), 'in', 0.7 + r() * 0.8);
      if (r() < 0.38) { if (r() < 0.6) d.go(home, 'in', 0.5 + r() * 1.2); this.errand(d, 0.5 + r() * 1.8, this.bars); }
      this.back(d, home);
    });
    // Carriers, in and out of the gates and to the shops, most of them before noon.
    yield* times(420, () => {
      const gate = this.gates.length ? some(this.gates) : this.home(), d = this.soul('carrier', mix([['porter', 6], ['worker', 3], ['old', 1]]), gate);
      d.wait(about(H(1.2), 1.4));
      for (let k = 0; k < 2 + r() * 4 && d.t < H(9); k++) { this.errand(d, 0.08 + r() * 0.15); if (r() < 0.3) this.forum(d, 0.1 + r() * 0.3); if (r() < 0.4) d.go(gate, 'in', 0.3 + r() * 0.8); }
      this.back(d, gate);
    });
    // Citizens: a call on their patron at dawn, the forum till noon, home for the heat of the day, the baths, dinner,
    // often at another's house, and home by lamplight.
    yield* times(900, () => {
      const toga = r() < 0.34, home = this.home(), d = this.soul(toga ? 'caller' : 'townsman', toga ? 'toga' : 'citizen', home), early = this.great.length && r() < (toga ? 0.8 : 0.35);
      if (early) { d.wait(about(H(0.6), 0.35)); d.go(some(this.great), 'in', 0.3 + r() * 0.6); } else d.wait(about(H(2.4), 1));
      if (r() < (toga ? 0.92 : 0.62)) for (let k = 0; k < 1 + r() * 3 && d.t < H(5.4); k++) this.forum(d, 0.2 + r() * 0.6);
      while (r() < 0.6 && d.t < H(5.8)) { const n = d.t; this.errand(d); if (d.t === n) break; }
      d.until(home, 'in', about(H(8), 0.7));
      if (r() < 0.62 && this.baths.length) d.go(this.bath(), 'in', 0.9 + r() * 0.9);
      else if (r() < 0.5) this.forum(d, 0.3 + r() * 0.6);
      if (r() < 0.3) { d.go(this.nearby(d.last.p), 'in', 2.2 + r() * 2.6); } else if (r() < 0.2) this.errand(d, 0.6 + r() * 1.6, this.bars);
      this.back(d, home);
    });
    yield* times(380, () => {
      const home = this.home(), d = this.soul('old', 'old', home);
      d.wait(about(H(2.6), 1.2));
      for (let k = 0; k < 1 + r() * 3; k++) { if (r() < 0.35) this.forum(d, 0.3 + r() * 0.8); else this.errand(d, 0.1 + r() * 0.25); }
      d.until(home, 'in', about(H(8.6), 0.8));
      if (r() < 0.6) { this.errand(d, 0.2 + r() * 0.5); if (r() < 0.4) this.errand(d, 0.2 + r() * 0.4, this.bars); }
      this.back(d, home);
    });
    // Women: water first thing and again before dark, the shops and the forum in the morning, the baths then too, a
    // visit in the afternoon.
    yield* times(1900, () => {
      const home = this.home(), kind = mix([['woman', 46], ['matron', 22], ['veiled', 32]]), d = this.soul(kind === 'matron' ? 'matron' : 'woman', kind, home), water = this.wells.length && kind !== 'matron' && r() < 0.42;
      if (water) { d.soul.role = 'water'; d.soul.status = statusOf('water', d.soul.id); }
      const well = () => { let w = this.wells[0], bd = Infinity; for (const q of this.wells) { const l = d2(q[0].p, home.p); if (l < bd) { bd = l; w = q; } } const s = bd < 260 && this.slot(d, w, 0.05); if (s) { d.go(s, s.do, 0.03 + r() * 0.02, { with: 'jug', rim: true }); d.go(home, 'in', 0.05, { with: 'jug' }); } };
      if (water) { d.wait(about(H(0.9), 0.8)); well(); }
      d.wait(about(H(2.6), 1.1));
      for (let k = 0; k < 1 + r() * 3.5 && d.t < H(5.6); k++) this.errand(d);
      if (r() < 0.22 && d.t < H(5)) this.forum(d, 0.15 + r() * 0.3);
      if (r() < 0.22 && this.baths.length && d.t < H(5.5)) d.go(this.bath(), 'in', 0.7 + r() * 0.6);
      d.until(home, 'in', about(H(8.2), 0.8));
      if (r() < 0.45) { if (r() < 0.55) d.go(this.nearby(home.p), 'in', 0.6 + r()); else this.errand(d); if (r() < 0.4) this.errand(d); d.go(home, 'in', 0.1); }
      if (water && r() < 0.7) { d.wait(about(H(10.4), 0.8)); well(); }
      this.back(d, home);
    });
    // Late customers, one bar to the next, and a very few about in the dead of night.
    yield* times(340, () => {
      const home = this.home(), d = this.soul('drinker', mix([['worker', 5], ['porter', 3], ['citizen', 5], ['old', 1]]), home);
      d.wait(about(18.6, 1.4));
      for (let k = 0; k < 1 + r() * 2.5; k++) this.errand(d, 0.5 + r() * 1.3, this.bars);
      this.back(d, home);
    });
    yield* this.children(times, about);
  }

  private *children(times: (n: number, f: (i: number) => void) => Generator<void>, about: (h: number, by: number) => number) {
    const { r, H } = this;
    // The class: a teacher and a dozen boys, from sunrise till near noon.
    this.school.forEach((s, i) => { const home = this.nearby(s.p), d = this.soul(i ? 'pupil' : 'teacher', i ? 'boy' : 'old', home); d.wait(about(H(0.9), 0.15)); d.until(s, s.do, about(H(5), 0.05)); this.back(d, home); });
    // Errands with a word on the way.
    yield* times(420, () => { const home = this.home(), d = this.soul('errand', r() < 0.6 ? 'boy' : 'girl', home); d.wait(about(H(3), 2)); this.errand(d, 0.03 + r() * 0.06); if (r() < 0.5) this.errand(d, 0.03 + r() * 0.06); this.back(d, home); });
    // The games: some in the morning, most after the heat of the day, all over before dark.
    this.games.forEach((g, gi) => {
      const turns: [number, number][] = [[about(H(3.4), 0.7), 0.5 + r() * 0.8], [about(H(8.4), 0.8), 0.9 + r() * 1.1], [about(H(10.2), 0.3), 0.5 + r() * 0.5]], seen = this.watched.get(g);
      if (seen !== undefined) turns[1] = [seen - 0.35, 1.1];
      const kids = Array.from({ length: g.players }, () => { const home = this.nearby(g.p); return { home, d: this.soul('player', r() < (g.do === 'ball' ? 0.8 : 0.6) ? 'boy' : 'girl', home) }; });
      turns.forEach(([at, long], k) => {
        if (k !== 1 && r() < 0.45) return;
        kids.forEach(({ home, d }, i) => {
          const p = playerAt(g, i);
          const to: Place = { on: g.on, p, yaw: Math.atan2(g.p[0] - p[0], g.p[1] - p[1]) };
          d.wait(Math.max(d.t, at - d.takes(to) + (r() - 0.5) * 0.03));
          if (d.t + d.takes(to) > at + 0.25) return;
          d.until(to, g.do, Math.min(H(11.4), at + long) + (r() - 0.5) * 0.03, { game: gi, turn: i });
          d.go(home, 'in', 0.05);
        });
      });
      for (const { d } of kids) d.wait(24);
    });
    yield;
  }

  /** Where someone is in their day at an hour: the stay they are at, or on the way to (`on`: how long since they set out,
   * in hours). */
  static at(s: Soul, hour: number): { i: number; on: number } {
    const { stays } = s;
    let i = 0;
    while (i < stays.length - 1 && stays[i].till <= hour) i++;
    // (On the way to this one, unless they are there.)
    return stays[i].from > hour && i > 0 ? { i, on: hour - stays[i - 1].till } : { i, on: -1 };
  }
  /** The line walked to a stay from the one before it. */
  way(s: Soul, i: number): Spot[] {
    const a = s.stays[i - 1], b = s.stays[i];
    // (Within one house, or before its door, straight there.)
    const out = [...(a.path ? [...a.path].reverse() : []), ...(a.via ? [a.via] : [])], into = [...(b.via ? [b.via] : []), ...(b.path ?? [])];
    if ((s.life || s.with) && a.on.e === b.on.e && Math.abs(a.on.s - b.on.s) < 0.01) return a.via && b.via ? [a.p, b.p] : [a.p, ...(a.via ? out : into), b.p];
    const line = this.net.walk(a.on, b.on, s.aside, s.cross);
    return round([a.p, ...out, ...line, ...into, b.p], this.plan.basins ?? []);
  }
}
