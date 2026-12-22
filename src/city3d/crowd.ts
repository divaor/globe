// AD 79's people, out and about (Phase 3, step 2, docs/pompeii-3d-plan.md). day.ts knows where each of the town's people is
// at any hour; here those near the camera get one of a few hundred bodies: they walk their own way from door to door, stop
// when they meet someone, stand at a shop or in the forum as long as their day has them there, and go in again. The clock
// goes on by itself; when the slider jumps, everyone is at once where that hour finds them.
import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { Day, playerAt, type Do, type Game, type Soul } from './day';
import type { Folk, Who } from './folk';
import { lightUp } from './materials';
import { THEN, PEOPLE, type City3DView } from './viewer';
import { Lane, feet, rng, turnTo } from './walkers';
import { wearThen } from './wear';

/** How many bodies there are, on the full and the light tier; and how far off a shopkeeper at the back of a shop is
 * still worth one (m). */
const BODIES = { full: 300, light: 230 }, KEEPER = 45;
const SHOWN: Record<Do, 'counter' | 'look' | 'stand' | 'talk' | 'listen' | 'nuts'> = { in: 'stand', counter: 'counter', look: 'look', stand: 'stand', talk: 'talk', listen: 'listen', nuts: 'nuts', ball: 'stand', tag: 'stand' };
/** The ball game: how long each has the ball (s), and how much of that it flies. */
const TURN = 1.6, FLIES = 1.22;

interface Body {
  who: Who; soul: Soul | null; /** the stay they are at, or on the way to */ i: number;
  lane: Lane | null; s: number; pace: number; /** a word with someone they met (s left) */ pause: number; to: Body | null; met: Body | null;
  /** how far they step aside for those who come towards them (m) */ dodge: number;
  going: boolean; /** at the kerb, for a cart to pass */ waits: boolean;
}

/** The day's making, from the plan, the town and the city's own places. */
export async function townsDay(view: City3DView): Promise<Day> {
  const plan = view.plan!, town = view.town, def = view.def, sq = def.squares?.[0];
  const domus = (town?.houses ?? []).flatMap((h) => h.doors.map((d) => ({ at: [d[0], d[1], Math.atan2(h.f[1], h.f[0])] as [number, number, number], size: h.h ? h.r.length : 0 })));
  const streets = town?.walks ?? plan.streets.flatMap((s) => s.lines.map((line) => ({ w: (s.c + s.f) / 2, line })));
  return new Day({
    streets: [...streets, ...(sq && town ? (sq.ways ?? []).map((line) => ({ w: 0.5, line })) : [])],
    doors: [...(town?.doors ?? []), ...(plan.doors ?? []), ...domus.map((d) => d.at)],
    great: domus.filter((d) => d.size).sort((a, b) => b.size - a.size).slice(0, 24).map((d) => d.at),
    shops: [...(town?.shops ?? []), ...plan.shops],
    baths: town ? def.baths ?? [] : [],
    fountains: (town?.places ?? []).filter((p) => p.kind === 'fountain').map((p) => p.at),
    gates: (town?.places ?? []).filter((p) => p.kind === 'gate').map((p) => p.at),
    square: sq && town ? { from: sq.from, to: sq.to, half: sq.half, school: sq.school, clear: Object.values(def.stands ?? {}).map((s) => s.at) } : null,
    rise: view.sun.rise, set: view.sun.set,
  }).makeSlowly(() => new Promise((r) => { setTimeout(r); }));
}

export function townOf79(view: City3DView, folk: Folk, day: Day): (dt: number) => void {
  const r = rng(1979), bodies: Body[] = [], by = new Map<Soul, Body>(), spare: Body[] = [], floor = view.plan!.floor;
  for (let i = 0; i < BODIES.full; i++) {
    const who = folk.add('worker', wearThen(r, 'worker'), 1, r());
    who.on = false; who.here = 0;
    const b: Body = { who, soul: null, i: 0, lane: null, s: 0, pace: 1, pause: 0, to: null, met: null, dodge: 0, going: false, waits: false };
    bodies.push(b); spare.push(b);
  }
  const ground = feet(view, 'then'), lanes = new Map<number, Lane>(), play = new Play(view, folk, day.games);
  const laneOf = (s: Soul, i: number) => {
    const k = s.id * 64 + i;
    let l = lanes.get(k);
    if (!l) { if (lanes.size > 3000) lanes.clear(); lanes.set(k, (l = new Lane(day.way(s, i), floor))); }
    return l;
  };
  /** How far through the way to a stay they are (0 to 1), `on` hours after they set out. */
  const part = (s: Soul, i: number, on: number) => Math.min(1, on / Math.max(1e-6, s.stays[i].from - s.stays[i - 1].till));
  /** Where someone out of doors is, if within `R` metres of (x, z). */
  const near = (s: Soul, hour: number, x: number, z: number, R: number): { i: number; s: number; d: number } | null => {
    const { i, on } = Day.at(s, hour), st = s.stays[i];
    if (on < 0) {
      if (st.do === 'in') return null;
      const d = Math.hypot(st.p[0] - x, st.p[1] - z);
      return d < (st.do === 'counter' ? Math.min(R, KEEPER) : R) ? { i, s: -1, d } : null;
    }
    // Too far for certain, without looking for their way: they cannot have come this far, or have so little left to go.
    const a = s.stays[i - 1], gone = on * 3600 * s.speed * 1.3 + 8, left = (st.from - a.till - on) * 3600 * s.speed * 1.3 + 8;
    if (Math.hypot(a.p[0] - x, a.p[1] - z) - gone > R || Math.hypot(st.p[0] - x, st.p[1] - z) - left > R) return null;
    const l = laneOf(s, i), at = part(s, i, on) * l.len, q = l.at(at), d = Math.hypot(q.x - x, q.z - z);
    return d < R ? { i, s: at, d } : null;
  };

  const drop = (b: Body) => { if (b.soul) by.delete(b.soul); b.soul = null; b.who.on = false; b.who.here = 0; b.to = b.met = null; b.going = false; spare.push(b); };
  /** Someone has a body from here on: at a stay, or so far along the way to it. */
  const put = (b: Body, soul: Soul, i: number, s: number, here: number) => {
    const w = b.who, st = soul.stays[i];
    if (b.soul !== soul) {
      const q = rng(soul.id * 7919 + 11), kid = soul.kind === 'boy' || soul.kind === 'girl';
      folk.dress(w, soul.kind, wearThen(q, soul.kind), kid ? 0.86 + q() * 0.3 : 0.95 + q() * 0.1);
      b.soul = soul; by.set(soul, b);
      w.at = q(); w.fade = 0; w.lod = 2;
    }
    w.on = true; w.here = here;
    b.i = i; b.pause = 0; b.to = b.met = null; b.dodge = 0; b.going = b.waits = false; b.pace = 1; b.s = Math.max(0, s);
    b.lane = s >= 0 ? laneOf(soul, i) : null;
    w.fade = 0;
    if (b.lane) { const q = b.lane.at(s); w.clip = 'walk'; w.x = q.x; w.z = q.z; w.yaw = Math.atan2(q.dx, q.dz); } else { w.clip = SHOWN[st.do]; w.x = st.p[0]; w.z = st.p[1]; w.yaw = st.yaw; }
    w.y = floor;
    w.y = ground.at(w, floor);
  };

  const reach = () => { const p = view.focus(), light = view.tier === 'light'; return { x: p.x, z: p.z, R: p.dist ? Math.max(70, Math.min(240, p.dist * 0.55)) : light ? 95 : 125, most: light ? BODIES.light : BODIES.full }; };
  let next = 0, seen = view.hourSet, time = 0;
  /** Gives bodies to those near who have none, a part of the town at a time (`all`: the whole town now). */
  const gather = (hour: number, all: boolean) => {
    const { x, z, R, most } = reach(), found: { soul: Soul; i: number; s: number; d: number }[] = [];
    for (let n = all ? day.souls.length : Math.ceil(day.souls.length / 9); n > 0; n--) {
      const soul = day.souls[next++ % day.souls.length];
      if (by.has(soul)) continue;
      const at = near(soul, hour, x, z, R);
      if (at) found.push({ soul, ...at });
    }
    if (found.length > 1) found.sort((a, b) => a.d - b.d);
    for (const f of found) {
      let b = by.size < most ? spare.pop() : undefined;
      if (!b) {
        // No body left: that of whoever is furthest off, if much further.
        let far = f.d * 1.25 + 8;
        for (const q of bodies) if (q.soul) { const d = Math.hypot(q.who.x - x, q.who.z - z); if (d > far) { far = d; b = q; } }
        if (!b) break;
        drop(b); spare.pop();
      }
      put(b, f.soul, f.i, f.s, all ? 1 : 0);
    }
    for (const b of bodies) if (b.soul && Math.hypot(b.who.x - x, b.who.z - z) > R * 1.2) drop(b);
  };
  /** The slider has jumped: whoever is still about is where that hour has them. */
  const jump = (hour: number) => {
    const { x, z, R } = reach();
    for (const b of bodies) {
      if (!b.soul) continue;
      const at = near(b.soul, hour, x, z, R * 1.2);
      if (!at) drop(b);
      else if (at.i !== b.i || at.s >= 0 || b.lane) put(b, b.soul, at.i, at.s, 1);
    }
    gather(hour, true);
  };

  const walk = (b: Body, dt: number, you: { x: number; z: number } | null) => {
    const w = b.who, l = b.lane!, soul = b.soul!;
    if (b.pause > 0) {
      b.pause -= dt;
      if (b.to) turnTo(w, Math.atan2(b.to.who.x - w.x, b.to.who.z - w.z), dt);
      if (b.pause <= 0) { folk.doing(w, 'walk'); b.pace = 0.2; b.to = null; }
      folk.go(w, dt, 0);
      return;
    }
    // A cart or a loaded animal goes first.
    if (w.lod < 2 && view.animals) {
      const a = l.at(b.s + 0.05), stop = view.animals.traffic.inWay(w.x, w.z, a.dx, a.dz, soul.speed);
      if (stop !== b.waits) { b.waits = stop; folk.doing(w, stop ? 'stand' : 'walk'); if (!stop) b.pace = 0.2; }
      if (stop) { folk.go(w, dt, 0); return; }
    } else if (b.waits) { b.waits = false; folk.doing(w, 'walk'); }
    b.pace = Math.min(1, b.pace + dt * 1.6);
    const v = soul.speed * b.pace, q = l.at((b.s += v * dt));
    // Aside for whoever comes the other way, each to their own right, and for whoever is slower ahead; near by only.
    let aside = 0;
    if (w.lod < 2) for (const o of bodies) {
      if (o === b || !o.soul) continue;
      const ex = o.who.x - w.x, ez = o.who.z - w.z;
      if (ex > 2.6 || ex < -2.6 || ez > 2.6 || ez < -2.6) continue;
      const ahead = ex * q.dx + ez * q.dz, side = ez * q.dx - ex * q.dz;
      if (ahead < 0.1 || ahead > 2.5 || side > 0.62 || side < -0.62) continue;
      const towards = !!o.lane && o.pause <= 0 && Math.cos(o.who.yaw - w.yaw) < -0.3;
      if (!o.lane || o.pause > 0 || towards || o.soul.speed < soul.speed) aside += towards || side <= 0 ? 0.62 + side : side - 0.62;
      // (Side: + to their right, as they walk.)
    }
    b.dodge += (Math.max(-0.7, Math.min(0.7, aside)) - b.dodge) * Math.min(1, dt * 3.2);
    let x = q.x - q.dz * b.dodge, z = q.z + q.dx * b.dodge;
    if (you) {
      const ex = you.x - x, ez = you.z - z, along = Math.abs(ex * q.dx + ez * q.dz), side = ez * q.dx - ex * q.dz;
      if (along < 3.2 && Math.abs(side) < 0.95) { const k = (side > 0 ? -1 : 1) * (0.95 - Math.abs(side)) * Math.min(1, (3.2 - along) / 2); x -= q.dz * k; z += q.dx * k; }
    }
    w.x = x; w.z = z;
    const y = ground.at(w, floor, q.dx, q.dz);
    w.y = dt > 0 && Math.abs(y - w.y) < 1 ? w.y + (y - w.y) * Math.min(1, dt * 9) : y;
    turnTo(w, Math.atan2(q.dx, q.dz), dt);
    folk.go(w, dt, v);
    if (b.s < l.len) return;
    // There.
    const st = soul.stays[b.i];
    if (st.do === 'in') { b.going = true; return; }
    b.lane = null; b.dodge = 0;
    folk.doing(w, SHOWN[st.do]);
  };
  const stay = (b: Body, dt: number, hour: number) => {
    const w = b.who, soul = b.soul!, st = soul.stays[b.i];
    if (hour >= st.till) {
      if (b.i + 1 >= soul.stays.length) { b.going = true; return; }
      b.i++; b.lane = laneOf(soul, b.i); b.s = 0; b.pace = 0.2; b.met = null;
      folk.doing(w, 'walk');
      return;
    }
    if (st.game !== undefined && play.on(b.who, st.game, st.turn ?? 0, time, dt)) return;
    if (w.clip !== SHOWN[st.do]) folk.doing(w, SHOWN[st.do]);
    // (The last step to their place, if a game or someone in the way had them elsewhere.)
    const dx = st.p[0] - w.x, dz = st.p[1] - w.z, d = Math.hypot(dx, dz), go = Math.min(d, dt * 0.6);
    if (d > 0.01) { w.x += (dx / d) * go; w.z += (dz / d) * go; }
    w.y += (ground.at(w, floor) - w.y) * Math.min(1, dt * 9 || 1);
    turnTo(w, st.yaw, dt);
    folk.go(w, dt, 0);
  };
  /** Two who meet and are both walking stop now and then for a word. */
  let turn = 0;
  const meetings = () => {
    for (let n = 0; n < 12; n++) {
      const a = bodies[turn++ % bodies.length];
      if (!a.soul || !a.lane || a.pause > 0 || a.pace < 1 || a.going || a.s < 4 || a.s > a.lane.len - 4) continue;
      for (const b of bodies) {
        if (b === a || !b.soul || !b.lane || b.pause > 0 || b.pace < 1 || b.going || a.met === b) continue;
        const d = Math.hypot(a.who.x - b.who.x, a.who.z - b.who.z);
        if (d > 1.7 || d < 0.7 || Math.cos(a.who.yaw - b.who.yaw) > -0.7) continue;
        a.met = b; b.met = a;
        if (r() > 0.14) break;
        a.pause = 6 + r() * 13; b.pause = a.pause + r() * 1.5;
        a.to = b; b.to = a;
        folk.doing(a.who, 'talk'); folk.doing(b.who, 'listen');
        a.who.at = r(); b.who.at = r();
        break;
      }
    }
  };

  jump(view.clock);
  return (dt) => {
    const hour = view.clock;
    time += dt;
    ground.frame();
    if (view.hourSet !== seen) { seen = view.hourSet; jump(hour); } else gather(hour, false);
    const you = ground.you();
    play.begin();
    for (const b of bodies) if (b.soul && !b.lane) { const st = b.soul.stays[b.i]; if (st.game !== undefined && hour < st.till) play.count(st.game); }
    for (const b of bodies) {
      if (!b.soul) continue;
      const w = b.who;
      if (b.going) { w.here -= dt / 0.4; folk.go(w, dt, 0); if (w.here <= 0) drop(b); continue; }
      if (w.here < 1) w.here = Math.min(1, w.here + dt / 0.6);
      if (b.lane) walk(b, dt, you); else stay(b, dt, hour);
    }
    meetings();
    play.end(time);
  };
}

/** The children's games: who stands or runs where, the ball in the air, the nuts on the ground. */
class Play {
  private readonly here = new Map<number, number>();
  private readonly balls: THREE.InstancedMesh;
  private readonly nuts: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly heights = new Map<number, number>();
  constructor(private readonly view: City3DView, private readonly folk: Folk, private readonly games: Game[]) {
    const town = view.townLight!, thing = (g: THREE.BufferGeometry, colour: number, n: number) => {
      const m = new MeshStandardNodeMaterial({ color: colour, roughness: 0.85 });
      lightUp(m, town.groundSky('then'), town.bounced('then', false));
      const o = new THREE.InstancedMesh(g, m, n);
      o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; o.visible = false;
      o.layers.set(THEN + PEOPLE);
      view.scene.add(o);
      return o;
    };
    // A stitched leather ball stuffed with feathers or hair; walnuts, stacked three and one, to be knocked down.
    this.balls = thing(new THREE.SphereGeometry(0.085, 14, 10), 0x8a5a36, 12);
    this.nuts = thing(new THREE.IcosahedronGeometry(0.019, 1).scale(1, 0.9, 1.15), 0x9a7448, 12 * 14);
  }
  begin() { this.here.clear(); this.balls.count = this.nuts.count = 0; }
  count(g: number) { this.here.set(g, (this.here.get(g) ?? 0) + 1); }
  private ground(g: number) {
    let y = this.heights.get(g);
    if (y === undefined) { const p = this.games[g].p; this.heights.set(g, (y = this.view.groundAt(p[0], p[1], 'then', 1.3) ?? 0.02)); }
    return y;
  }
  /** Someone at a game does their part (false: they are still waiting for the others). */
  on(w: Who, g: number, turn: number, time: number, dt: number): boolean {
    const game = this.games[g], n = this.here.get(g) ?? 0;
    if (n < (game.do === 'ball' ? game.players : 2)) return false;
    const [cx, cz] = game.p, y = this.ground(g), t = time + g * 7.3;
    let x = w.x, z = w.z, yaw = Math.atan2(cx - x, cz - z), run = 0;
    if (game.do === 'tag') {
      // Round and round, up the lane and down: a long loop, the one who is "it" gaining and falling back.
      const L = 5, R = 0.8, round = 4 * L + 2 * Math.PI * R, u0 = t * 2.55 + [0, 2.4, 4.1, 7.2][turn % 4] + Math.sin(t * 0.7 + turn * 2.1) * 0.8, u = ((u0 % round) + round) % round;
      let a: number, b: number, da: number, db: number;
      if (u < 2 * L) { a = u - L; b = -R; da = 1; db = 0; } else if (u < 2 * L + Math.PI * R) { const k = (u - 2 * L) / R; a = L + R * Math.sin(k); b = -R * Math.cos(k); da = Math.cos(k); db = Math.sin(k); } else if (u < 4 * L + Math.PI * R) { a = L - (u - 2 * L - Math.PI * R); b = R; da = -1; db = 0; } else { const k = (u - 4 * L - Math.PI * R) / R; a = -L - R * Math.sin(k); b = R * Math.cos(k); da = -Math.cos(k); db = -Math.sin(k); }
      const s = Math.sin(game.yaw), c = Math.cos(game.yaw), tx = cx + s * a + c * b, tz = cz + c * a - s * b, ex = tx - x, ez = tz - z, far = Math.hypot(ex, ez);
      if (far > 0.6) { const go = Math.min(far, dt * 3.4); x += (ex / far) * go; z += (ez / far) * go; yaw = Math.atan2(ex, ez); } else { x = tx; z = tz; yaw = Math.atan2(s * da + c * db, c * da - s * db); }
      run = 2.55;
      this.folk.doing(w, 'run');
    } else {
      const k = game.do;
      if (w.clip !== k) this.folk.doing(w, k);
      w.at = k === 'ball' ? t / (TURN * 3) - turn / 3 : t / 5 + turn / n;
    }
    w.x = x; w.z = z;
    w.y += (y - w.y) * Math.min(1, dt * 9 || 1);
    turnTo(w, yaw, dt * (run ? 2 : 1));
    this.folk.go(w, run ? dt : w.fade > 0 ? dt : 0, run);
    return true;
  }
  end(time: number) {
    for (const [g, n] of this.here) {
      const game = this.games[g], [x, z] = game.p;
      if (game.do === 'ball' && n >= game.players && this.balls.count < 12) {
        // Whose throw it is, and the ball on its way to the next, or held.
        const t = time + g * 7.3, k = Math.floor(t / TURN), f = t / TURN - k, a = playerAt(game, k % 3, 0.3), b = playerAt(game, (k + 1) % 3, 0.3),
          u = Math.min(1, (f * TURN) / FLIES), T = FLIES, y = this.ground(g) + 1.02 + 0.5 * 9.8 * T * T * u * (1 - u) * 0.72;
        this.balls.setMatrixAt(this.balls.count++, this.m.makeRotationX(t * 3).setPosition(a[0] + (b[0] - a[0]) * u, y, a[1] + (b[1] - a[1]) * u));
      } else if (game.do === 'nuts' && this.nuts.count < 11 * 14) {
        const y = this.ground(g) + 0.018;
        for (let i = 0; i < 14; i++) {
          // Three together and one on top; the rest lie where they rolled.
          const a = i * 2.4 + g, R = i < 3 ? 0.021 : i === 3 ? 0 : 0.1 + ((i * 37 + g * 11) % 23) / 60;
          this.nuts.setMatrixAt(this.nuts.count++, this.m.makeRotationY(a * 3).setPosition(x + Math.cos(i < 3 ? (i / 3) * 6.283 : a) * R, y + (i === 3 ? 0.028 : 0), z + Math.sin(i < 3 ? (i / 3) * 6.283 : a) * R));
        }
      }
    }
    for (const o of [this.balls, this.nuts]) { o.visible = o.count > 0; if (o.count) o.instanceMatrix.needsUpdate = true; }
  }
}
