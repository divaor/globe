// People in the 3D city: in AD 79 townspeople walking the pavements, stopping at shops and bars or to talk, shopkeepers at
// their counters; today visitors, in small groups behind a guide and on their own. Who they are, what they wear and how
// they move are folk.ts and gait.ts (Phase 3; simple figures from v0.82.0 to v0.87.0); this file says where they go.
// Their clothes follow what Roman paintings and writers show: belted tunics of undyed wool, brown, red, ochre or
// blue-green, some with two narrow stripes; women in long gowns, married ones in the stola, many with the mantle over
// the head; a few citizens in the white toga; children in what their parents wear.
import { Folk, type Look, type RGB, type Who } from './folk';
import type { Clip } from './gait';
import { THEN, NOW, PEOPLE, loadBin, type City3DView, type XY } from './viewer';

const lin = (c: RGB): RGB => c.map((v) => Math.pow(v, 2.2)) as RGB;
const pick = <T>(r: () => number, a: T[]) => a[Math.floor(r() * a.length)];
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
type Rand = () => number;
/** One of several, some likelier than others. */
function weighted<T>(r: Rand, a: [T, number][]): T { let x = r() * a.reduce((s, q) => s + q[1], 0); for (const [v, w] of a) if ((x -= w) <= 0) return v; return a[0][0]; }

// ---- what they wear (colours as on a screen)
const UNDYED: RGB[] = [[0.87, 0.82, 0.71], [0.82, 0.76, 0.63], [0.74, 0.66, 0.52], [0.6, 0.48, 0.35], [0.47, 0.37, 0.28], [0.55, 0.52, 0.48]];
const DYED: RGB[] = [[0.64, 0.24, 0.17], [0.8, 0.6, 0.29], [0.36, 0.48, 0.46], [0.34, 0.4, 0.55], [0.68, 0.38, 0.27], [0.46, 0.5, 0.33], [0.44, 0.3, 0.37]];
/** Stripes and borders: dark, purple above all. */
const TRIMS: RGB[] = [[0.42, 0.12, 0.25], [0.4, 0.14, 0.2], [0.45, 0.17, 0.13], [0.2, 0.25, 0.36], [0.27, 0.2, 0.16]];
const WHITE: RGB = [0.89, 0.87, 0.81], PURPLE: RGB = [0.42, 0.12, 0.25];
const LEATHER: RGB[] = [[0.38, 0.26, 0.17], [0.28, 0.19, 0.13], [0.5, 0.36, 0.23]];
/** How the skins' picture, of pale people, is tinted. */
const SKINS: [RGB, number][] = [[[0.93, 0.87, 0.82], 3], [[0.87, 0.79, 0.73], 4], [[0.77, 0.68, 0.61], 3], [[0.62, 0.52, 0.45], 1.4], [[0.44, 0.35, 0.3], 0.8]];
const HAIRS: [RGB, number][] = [[[0.2, 0.15, 0.12], 5], [[0.28, 0.2, 0.15], 4], [[0.14, 0.11, 0.1], 3], [[0.36, 0.25, 0.17], 1.6], [[0.45, 0.33, 0.21], 0.4]];
const GREY: RGB[] = [[0.62, 0.6, 0.57], [0.78, 0.76, 0.72], [0.45, 0.43, 0.41]];

const PEOPLE_THEN: [string, number][] = [['worker', 17], ['porter', 11], ['citizen', 15], ['old', 7], ['toga', 5], ['boy', 6], ['woman', 14], ['matron', 9], ['veiled', 11], ['girl', 5]];
const KEEPERS: [string, number][] = [['worker', 4], ['porter', 2], ['citizen', 4], ['old', 2], ['woman', 3], ['matron', 2]];
const PEOPLE_NOW: [string, number][] = [['tee', 5], ['shorts', 4], ['visitor', 5], ['sundress', 4], ['kid', 2]];

function wearThen(r: Rand, kind: string): Look {
  const skin = weighted(r, SKINS), old = kind === 'old', woman = ['woman', 'matron', 'veiled', 'girl'].includes(kind);
  let cloth = pick(r, r() < (woman ? 0.6 : 0.3) ? DYED : UNDYED), cloth2 = pick(r, r() < 0.65 ? DYED : UNDYED), trim = pick(r, TRIMS);
  if (kind === 'worker' || kind === 'porter') cloth = r() < 0.8 ? pick(r, UNDYED.slice(1)) : pick(r, DYED);
  if (kind === 'toga') { cloth = WHITE; cloth2 = WHITE; trim = r() < 0.4 ? PURPLE : WHITE; }
  if (kind === 'matron') { cloth2 = pick(r, [WHITE, UNDYED[0], DYED[1]]); }
  return { cloth: lin(cloth), cloth2: lin(cloth2), skin: lin(skin), hair: lin(old || (kind === 'toga' && r() < 0.5) ? pick(r, GREY) : weighted(r, HAIRS)), trim: lin(trim), leather: lin(pick(r, LEATHER)),
    stripes: kind === 'toga' || (kind === 'citizen' && r() < 0.6) || (kind === 'boy' && r() < 0.4) || ((kind === 'worker' || old) && r() < 0.2) };
}
const SHIRT: RGB[] = [[0.93, 0.93, 0.92], [0.66, 0.24, 0.22], [0.27, 0.39, 0.58], [0.84, 0.72, 0.38], [0.3, 0.5, 0.36], [0.85, 0.58, 0.62], [0.16, 0.17, 0.2], [0.58, 0.72, 0.84], [0.84, 0.5, 0.28]];
const LEGS: RGB[] = [[0.24, 0.31, 0.45], [0.7, 0.62, 0.48], [0.17, 0.17, 0.19], [0.32, 0.39, 0.53], [0.5, 0.47, 0.42]];
const STRAW: RGB = [0.86, 0.76, 0.55];
function wearNow(r: Rand, kind: string): Look {
  const guide = kind === 'guide';
  return { cloth: lin(guide ? [0.13, 0.3, 0.52] : pick(r, SHIRT)), cloth2: lin(guide ? [0.72, 0.65, 0.52] : pick(r, LEGS)), skin: lin(weighted(r, SKINS)),
    hair: lin(kind === 'shorts' && r() < 0.7 ? pick(r, GREY) : weighted(r, [...HAIRS, [[0.68, 0.52, 0.32], 2]])), trim: lin(kind === 'shorts' || kind === 'sundress' ? STRAW : pick(r, SHIRT)),
    leather: lin(pick(r, [[0.86, 0.86, 0.84], [0.2, 0.2, 0.22], [0.45, 0.33, 0.24], [0.5, 0.5, 0.52], [0.22, 0.27, 0.38]] as RGB[])) };
}

/** A path along a street, in three.js coordinates (x, z), with its length. */
class Lane {
  readonly cum: number[] = [0];
  /** The ground's height along it, by steps of STEP, as far as it has been looked up. */
  heights: (number | undefined)[] = [];
  constructor(readonly pts: [number, number][], readonly y: number) {
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  get len() { return this.cum[this.cum.length - 1]; }
  at(s: number): { x: number; z: number; dx: number; dz: number } {
    s = Math.max(0, Math.min(this.len, s));
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const a = this.pts[i - 1], b = this.pts[i], L = this.cum[i] - this.cum[i - 1] || 1, t = (s - this.cum[i - 1]) / L;
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L };
  }
}
/** A plan line moved sideways by `d` metres (left of its direction for d > 0), as three.js points. */
function offset(line: XY[], d: number): [number, number][] {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    return [p[0] + nx * d, -(p[1] + ny * d)];
  });
}

const STEP = 0.35;
/** The ground under those who walk near by: down into the street where a pavement ends, and up again. Looked up in the
 * meshes, a few places a frame, and remembered; until then, and far away, the pavement's height will do. */
function feet(view: City3DView, of: 'then' | 'now') {
  let left = 0;
  const look = (l: Lane, i: number) => {
    if (i < 0 || i * STEP > l.len || l.heights[i] !== undefined || left <= 0) return;
    left--;
    const q = l.at(i * STEP), g = view.groundAt(q.x, q.z, of, l.y + 0.9);
    l.heights[i] = g === null || Math.abs(g - l.y) > 0.7 ? l.y : g;
  };
  return {
    frame() { left = 3; },
    /** Where you stand, on foot. */
    you: () => { const f = view.focus(); return f.dist ? null : f; },
    at(w: Walker) {
      const i = Math.round(w.s / STEP);
      if (w.who.lod < 2) { look(w.lane, i); look(w.lane, i + w.dir); }
      return w.lane.heights[i] ?? w.lane.y;
    },
  };
}
type Feet = ReturnType<typeof feet>;

/** Someone on their way along the pavements. */
interface Walker { who: Who; lane: Lane; s: number; dir: number; speed: number; pace: number; stop: number; stops: { s: number; yaw: number }[]; done: Set<number>;
  /** a step to one side of the lane's middle, so that they don't all walk in one file */ aside: number;
  group?: { lead: Walker; off: number; side: number }; talk?: Walker }

/** Turned a little at a time, the shorter way round. */
function turnTo(w: Who, yaw: number, dt: number) {
  let d = (yaw - w.yaw) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
  w.yaw += dt > 0 ? d * Math.min(1, dt * 5) : d;
}

export async function addPeople(view: City3DView) {
  if (!view.plan) return;
  const picture = Folk.picture(4), light = view.townLight!;
  picture.catch(() => { /* said below */ });
  const settle = (folk: Folk, tick: (dt: number) => void, of: 'then' | 'now') => {
    for (const o of folk.objects) view.scene.add(o);
    view.folk[of] = folk;
    view.info.people += folk.people.length;
    view.tickers.push((dt) => {
      const e = view.info.epoch;
      if (e !== 'compare' && e !== of) return;
      tick(Math.min(dt, 0.1));
      folk.draw(view.camera, view.tier === 'light');
    });
  };
  const some = async (of: 'then' | 'now') => {
    const folk = await Folk.load(of, loadBin, picture, view.scans, light, (of === 'then' ? THEN : NOW) + PEOPLE);
    if (view.closed) return;
    settle(folk, (of === 'then' ? townOf79 : visitors)(view, folk, rng(of === 'then' ? 79 : 1979)), of);
  };
  // Those of the time on show, then the others.
  const first = view.info.epoch === 'now' ? 'now' : 'then';
  try { await some(first); await some(first === 'then' ? 'now' : 'then'); } catch (e) { console.warn('no people:', e); }
}

/** Both pavements of every street of the crossroads, and the middle of its main ones, for today's groups. */
function crossroads(view: City3DView) {
  const plan = view.plan!, walks: Lane[] = [], middles: Lane[] = [];
  for (const s of plan.streets) for (const l of s.lines) {
    if (l.length < 2) continue;
    const side = (s.c + s.f) / 2;
    for (const d of [side, -side]) { const ln = new Lane(offset(l, d), plan.floor); if (ln.len > 8) walks.push(ln); }
    if (s.cls === 'main') { const ln = new Lane(offset(l, 0), 0.02); if (ln.len > 8) middles.push(ln); }
  }
  // Where a lane passes a shop's front: a place to stop and look in.
  const stops = new Map(walks.map((ln) => {
    const out: { s: number; yaw: number }[] = [];
    for (const sh of plan.shops) {
      const p = [sh.at[0], -sh.at[1]];
      let best = { d: Infinity, s: 0 };
      for (let s = 0; s <= ln.len; s += 0.5) { const q = ln.at(s); const d = Math.hypot(q.x - p[0], q.z - p[1]); if (d < best.d) best = { d, s }; }
      // Face the shop: `face` points from the pavement into it.
      if (best.d < 1.6) out.push({ s: best.s, yaw: Math.atan2(Math.cos(sh.face), -Math.sin(sh.face)) });
    }
    return [ln, out] as const;
  }));
  const sum = walks.reduce((a, l) => a + l.len, 0);
  return { walks, middles, stops, any: (r: Rand) => { let x = r() * sum; for (const l of walks) if ((x -= l.len) <= 0) return l; return walks[0]; } };
}

/** A city's open squares: ways across them, and places to stand about. */
function squares(view: City3DView, r: Rand) {
  const all = view.def.squares ?? [], y = view.town?.floor ?? 0.3;
  const spot = () => {
    const q = pick(r, all), dx = q.to[0] - q.from[0], dy = q.to[1] - q.from[1], L = Math.hypot(dx, dy), s = r(), t = (r() * 2 - 1) * q.half;
    return [q.from[0] + dx * s + (dy / L) * t, -(q.from[1] + dy * s - (dx / L) * t)] as [number, number];
  };
  return { any: all.length > 0, spot, y, way: () => {
    let a = spot(), b = spot();
    for (let k = 0; k < 20 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 30; k++) { a = spot(); b = spot(); }
    return new Lane([a, b], y);
  } };
}

const SPEED: Record<string, number> = { old: 0.72, toga: 0.82, matron: 0.85, veiled: 0.9, woman: 0.95, girl: 0.95, boy: 1.05, kid: 0.9, shorts: 0.85 };
const child = (kind: string) => kind === 'boy' || kind === 'girl' || kind === 'kid';

function walker(folk: Folk, r: Rand, kind: string, look: Look, lane: Lane): Walker {
  const who = folk.add(kind, look, child(kind) ? 0.86 + r() * 0.3 : 0.95 + r() * 0.1, r());
  who.clip = 'walk';
  return { who, lane, s: r() * lane.len, dir: r() < 0.5 ? 1 : -1, speed: (SPEED[kind] ?? 1) * (1 + r() * 0.35), pace: 1, stop: 0, stops: [], done: new Set(), aside: (r() - 0.5) * 0.5 };
}

/** Everyone who walks, a step further. */
function step(folk: Folk, ws: Walker[], r: Rand, dt: number, ground: Feet) {
  ground.frame();
  const you = ground.you();
  for (const w of ws) {
    const o = w.who;
    if (w.group) {
      // Today's groups: round their guide while she tells them something, else after her.
      const L = w.group.lead, q = L.lane.at(L.s - L.dir * w.group.off), x = q.x - q.dz * w.group.side, z = q.z + q.dx * w.group.side;
      const dx = x - o.x, dz = z - o.z, far = Math.hypot(dx, dz), go = Math.min(far, L.speed * 1.25 * dt);
      if (dt === 0 || far > 25) { o.x = x; o.z = z; o.yaw = Math.atan2(q.dx * L.dir, q.dz * L.dir); o.y = L.lane.y; } else if (far > 0.02) { o.x += (dx / far) * go; o.z += (dz / far) * go; }
      if (far > (L.stop > 0 ? 0.05 : 0.35) && dt > 0) { folk.doing(o, 'walk'); turnTo(o, Math.atan2(dx, dz), dt); } else if (L.stop > 0) {
        if (o.clip === 'walk') folk.doing(o, pick(r, ['stand', 'listen', 'look', 'photo', 'listen'] as Clip[]));
        turnTo(o, Math.atan2(L.who.x - o.x, L.who.z - o.z), dt);
      }
      folk.go(o, dt, dt > 0 ? go / dt : L.speed);
      continue;
    }
    if (w.stop > 0) {
      w.stop -= dt;
      if (w.stop <= 0) { folk.doing(o, 'walk'); w.pace = 0.2; w.talk = undefined; }
      else { const t = w.talk; if (t) turnTo(o, Math.atan2(t.who.x - o.x, t.who.z - o.z), dt); else if (w.done.size && o.clip === 'look') turnTo(o, w.stops.find((_, j) => w.done.has(j))?.yaw ?? o.yaw, 0); }
      folk.go(o, dt, 0);
      continue;
    }
    w.pace = Math.min(1, w.pace + dt * 1.6);
    const before = w.s, v = w.speed * w.pace;
    w.s += w.dir * v * dt;
    if (w.s < 0 || w.s > w.lane.len) { w.dir = -w.dir; w.s = Math.max(0, Math.min(w.lane.len, w.s)); w.done.clear(); }
    const q = w.lane.at(w.s);
    let x = q.x - q.dz * w.aside * w.dir, z = q.z + q.dx * w.aside * w.dir;
    // Round you, if you stand in their way.
    if (you) {
      const ex = you.x - x, ez = you.z - z, along = Math.abs(ex * q.dx + ez * q.dz), side = ez * q.dx - ex * q.dz;
      if (along < 3.2 && Math.abs(side) < 0.95) {
        const by = (side > 0 ? -1 : 1) * (0.95 - Math.abs(side)) * Math.min(1, (3.2 - along) / 2);
        x -= q.dz * by; z += q.dx * by;
      }
    }
    o.x = x; o.z = z;
    const y = ground.at(w);
    o.y = dt > 0 && Math.abs(y - o.y) < 1 ? o.y + (y - o.y) * Math.min(1, dt * 9) : y;
    turnTo(o, Math.atan2(q.dx * w.dir, q.dz * w.dir), dt);
    folk.go(o, dt, v);
    for (let j = 0; j < w.stops.length; j++) {
      const st = w.stops[j];
      if (w.done.has(j) || (before - st.s) * (w.s - st.s) > 0) continue;
      w.done.clear(); w.done.add(j);
      if (r() < 0.22) { w.stop = 5 + r() * 9; folk.doing(o, 'look'); break; }
    }
  }
}

/** Two who meet on a pavement and are both walking stop now and then to talk. */
function meetings(folk: Folk, ws: Walker[], r: Rand) {
  let i = 0;
  return (dt: number) => {
    // A few pairs looked at each frame.
    for (let n = 0; n < 40 && ws.length > 1; n++) {
      const a = ws[i++ % ws.length], b = ws[Math.floor(r() * ws.length)];
      if (a === b || a.lane !== b.lane || a.stop > 0 || b.stop > 0 || a.pace < 1 || b.pace < 1 || a.dir === b.dir) continue;
      const d = Math.abs(a.s - b.s);
      if (d > 1.5 || d < 0.7 || r() > Math.min(1, dt * 25)) continue;
      a.stop = 7 + r() * 14; b.stop = a.stop + r() * 1.5;
      a.talk = b; b.talk = a;
      folk.doing(a.who, 'talk'); folk.doing(b.who, 'listen');
      b.who.at = a.who.at = r();
    }
  };
}

function townOf79(view: City3DView, folk: Folk, r: Rand): (dt: number) => void {
  const plan = view.plan!, X = crossroads(view), ws: Walker[] = [], still: Who[] = [];
  const one = (kinds = PEOPLE_THEN) => { const k = weighted(r, kinds); return [k, wearThen(r, k)] as const; };
  if (X.walks.length) for (let i = 0; i < 64; i++) { const [k, l] = one(), w = walker(folk, r, k, l, X.any(r)); w.stops = X.stops.get(w.lane) ?? []; ws.push(w); }
  // At the shops: customers on the pavement looking in (`face` points from the pavement into the shop), and the
  // shopkeeper inside, behind the counter.
  const open = plan.shops.filter((s) => s.kind !== 'shrine').sort(() => r() - 0.5);
  const stand = (kinds: [string, number][], x: number, y: number, yaw: number, clip: Clip) => {
    const [k, l] = one(kinds), w = folk.add(k, l, child(k) ? 0.9 + r() * 0.2 : 0.95 + r() * 0.1, r());
    w.x = x; w.y = plan.floor; w.z = -y; w.yaw = yaw; w.clip = clip;
    still.push(w);
  };
  open.slice(0, 26).forEach((sh, k) => {
    const nx = Math.cos(sh.face), ny = Math.sin(sh.face), side = (r() - 0.5) * Math.min(1.6, sh.w * 0.6), into = Math.atan2(nx, -ny);
    if (k % 4 === 3) { // two talking by the door
      const ax = sh.at[0] - ny * side, ay = sh.at[1] + nx * side, bx = ax - ny * 0.95, by = ay + nx * 0.95, face = Math.atan2(bx - ax, -(by - ay));
      stand(PEOPLE_THEN, ax, ay, face, 'talk'); stand(PEOPLE_THEN, bx, by, face + Math.PI, 'listen');
    } else stand(PEOPLE_THEN, sh.at[0] - ny * side, sh.at[1] + nx * side, into + (r() - 0.5) * 0.5, pick(r, ['look', 'look', 'stand'] as Clip[]));
  });
  open.slice(0, 18).forEach((sh) => {
    const nx = Math.cos(sh.face), ny = Math.sin(sh.face), back = sh.kind === 'bar' ? 2.9 : 2.6;
    stand(KEEPERS, sh.at[0] + nx * back, sh.at[1] + ny * back, Math.atan2(-nx, ny), sh.kind === 'bar' || r() < 0.5 ? 'counter' : 'stand');
  });
  // The forum: people crossing it, and small groups who have met there, more citizens in the toga than in the streets.
  const Q = squares(view, r), FORUM: [string, number][] = [['citizen', 22], ['toga', 12], ['worker', 10], ['old', 9], ['porter', 8], ['matron', 8], ['veiled', 8], ['woman', 6], ['boy', 5], ['girl', 2]];
  if (Q.any) {
    for (let i = 0; i < 18; i++) { const [k, l] = one(FORUM); ws.push(walker(folk, r, k, l, Q.way())); }
    for (let g = 0; g < 8; g++) {
      let [cx, cz] = Q.spot();
      // Not where someone who goes there is set down.
      const taken = Object.values(view.def.stands ?? {});
      for (let k = 0; k < 20 && taken.some((s) => Math.hypot(s.at[0] - cx, -s.at[1] - cz) < 7); k++) [cx, cz] = Q.spot();
      const n = 2 + Math.floor(r() * 2.6), R = n === 2 ? 0.55 : 0.42 + n * 0.12, turn = r() * 6.28;
      for (let i = 0; i < n; i++) {
        const a = turn + (i / n) * Math.PI * 2 + (r() - 0.5) * 0.3;
        stand(FORUM, cx + Math.cos(a) * R, -(cz + Math.sin(a) * R), Math.atan2(-Math.cos(a), -Math.sin(a)), i === 0 ? 'talk' : pick(r, ['listen', 'listen', 'stand'] as Clip[]));
      }
    }
  }
  const town = around(view, folk, r, 150, () => one(), false), all = [...ws, ...town.ws], meet = meetings(folk, all, r);
  const ground = feet(view, 'then');
  step(folk, all, r, 0, ground);
  return (dt) => { town.gather(); step(folk, all, r, dt, ground); meet(dt); for (const w of still) folk.go(w, dt, 0); };
}

/** Today: groups behind a guide in the main streets, stopping to be told things, and others on their own. */
function visitors(view: City3DView, folk: Folk, r: Rand): (dt: number) => void {
  const X = crossroads(view), ws: Walker[] = [], leads: Walker[] = [], lanes = X.middles.length ? X.middles : X.walks, Q = squares(view, r);
  const one = () => { const k = weighted(r, PEOPLE_NOW); return [k, wearNow(r, k)] as const; };
  if (lanes.length) for (let g = 0; g < (Q.any ? 6 : 4); g++) {
    const lead = walker(folk, r, 'guide', wearNow(r, 'guide'), g < 4 ? lanes[g % lanes.length] : Q.way());
    lead.speed = 0.75; lead.aside = 0;
    ws.push(lead); leads.push(lead);
    for (let k = 0; k < 6; k++) {
      const [n, l] = one(), w = walker(folk, r, n, l, lead.lane);
      w.group = { lead, off: 1.3 + k * 0.5 + r() * 0.4, side: ((k % 3) - 1) * 0.75 + (r() - 0.5) * 0.3 };
      ws.push(w);
    }
  }
  if (X.walks.length) for (let k = 0; k < 10; k++) { const [n, l] = one(); ws.push(walker(folk, r, n, l, X.any(r))); }
  if (Q.any) for (let k = 0; k < 14; k++) { const [n, l] = one(); ws.push(walker(folk, r, n, l, Q.way())); }
  const town = around(view, folk, r, 45, () => one(), true), all = [...ws, ...town.ws], alone = all.filter((w) => !w.group && !leads.includes(w));
  const ground = feet(view, 'now');
  step(folk, all, r, 0, ground);
  return (dt) => {
    town.gather();
    for (const l of leads) if (l.stop <= 0 && r() < dt / 14) { l.stop = 9 + r() * 12; folk.doing(l.who, 'talk'); }
    for (const l of leads) if (l.stop > 0) turnTo(l.who, Math.atan2(-l.lane.at(l.s).dx * l.dir, -l.lane.at(l.s).dz * l.dir), dt);
    for (const w of alone) if (w.stop <= 0 && w.pace >= 1 && r() < dt / 40) { w.stop = 4 + r() * 8; folk.doing(w.who, pick(r, ['photo', 'stand', 'photo'] as Clip[])); }
    step(folk, all, r, dt, ground);
  };
}

/** The whole town's people (v0.84.0): walkers on its pavements, always around where you look or walk; one who falls far
 * behind comes back on a street near you. In AD 79 every street; today the excavated ones only. */
function around(view: City3DView, folk: Folk, r: Rand, n: number, one: () => readonly [string, Look], dugOnly: boolean): { ws: Walker[]; gather: () => void } {
  const town = view.town;
  if (!town?.walks?.length) return { ws: [], gather: () => { /* no one */ } };
  const inDug = (p: XY) => town.dug.some((ring) => { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside; } return inside; });
  const lanes: Lane[] = [];
  for (const w of town.walks) {
    if (w.line.length < 2 || (dugOnly && !inDug(w.line[Math.floor(w.line.length / 2)]))) continue;
    for (const d of [w.w, -w.w]) { const ln = new Lane(offset(w.line, d), town.floor); if (ln.len > 6) lanes.push(ln); }
  }
  if (!lanes.length) return { ws: [], gather: () => { /* no one */ } };
  // Places to start from, every 7 metres along every lane, by 40-metre cells.
  const CELL = 40, cells = new Map<string, { l: number; s: number }[]>();
  const key = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  lanes.forEach((L, l) => { for (let s = 2; s < L.len - 2; s += 7) { const q = L.at(s); if (view.inCrossroads([q.x, -q.z])) continue; const k = key(q.x, q.z); let a = cells.get(k); if (!a) cells.set(k, (a = [])); a.push({ l, s }); } });
  const place = (w: Walker, cx: number, cz: number, R: number, near = 0.3) => {
    for (let tries = 0; tries < 16; tries++) {
      const a = r() * Math.PI * 2, d = R * (near + (1 - near) * r()), list = cells.get(key(cx + Math.cos(a) * d, cz + Math.sin(a) * d));
      if (!list?.length) continue;
      const sm = list[Math.floor(r() * list.length)];
      w.lane = lanes[sm.l]; w.s = sm.s; w.dir = r() < 0.5 ? 1 : -1; w.stop = 0; w.talk = undefined; w.who.clip = 'walk'; w.who.fade = 0;
      const q = w.lane.at(w.s);
      w.who.yaw = Math.atan2(q.dx * w.dir, q.dz * w.dir);
      return;
    }
  };
  const ws: Walker[] = [], f = view.focus();
  for (let i = 0; i < n; i++) { const [k, l] = one(), w = walker(folk, r, k, l, lanes[0]); place(w, f.x, f.z, 160, 0); ws.push(w); }
  let next = 0;
  return { ws, gather() {
    // Around where you are: nearer when walking, wider from high up. A few looked at each frame: those far behind come
    // back near you, out of the way ahead.
    const p = view.focus(), R = p.dist ? Math.max(70, Math.min(240, p.dist * 0.55)) : 75;
    for (let k = 0, moved = 0; k < 40 && moved < 5; k++) {
      const w = ws[next++ % ws.length];
      if (Math.hypot(w.who.x - p.x, w.who.z - p.z) > R * 1.3) { place(w, p.x, p.z, R, 0.45); moved++; }
    }
  } };
}
