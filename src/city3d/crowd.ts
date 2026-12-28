// AD 79's people, out and about (Phase 3, step 2, docs/pompeii-3d-plan.md). day.ts knows where each of the town's people is
// at any hour; here those near the camera get one of a few hundred bodies: they walk their own way from door to door, stop
// when they meet someone, stand at a shop or in the forum as long as their day has them there, and go in again. The clock
// goes on by itself; when the slider jumps, everyone is at once where that hour finds them.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { basins, beside } from './detour';
import { Day, hasLantern, lanternTime, playerAt, type Do, type Game, type Load, type Soul, type Stay } from './day';
import type { Folk, Who } from './folk';
import type { Clip } from './gait';
import { NOTICE, POMPEII_LIVES, STALL } from './lives';
import { lightUp } from './materials';
import { SHAPES, onShoulder } from './tools';
import { THEN, PEOPLE, type City3DView } from './viewer';
import { Lane, feet, rng, turnTo } from './walkers';
import { wearLife, wearThen } from './wear';

/** How many bodies there are, on the full and the light tier; and how far off a shopkeeper at the back of a shop is
 * still worth one (m). */
const BODIES = { full: 300, light: 230 }, KEEPER = 45;
const SHOWN: Record<Do, 'counter' | 'look' | 'stand' | 'talk' | 'listen' | 'nuts' | 'tread' | 'sweep'> = { in: 'stand', counter: 'counter', look: 'look', stand: 'stand', talk: 'talk', listen: 'listen', nuts: 'nuts', ball: 'stand', tag: 'stand', tread: 'tread', sweep: 'sweep' };
/** How they walk with something to carry. */
const LADEN: Record<Load, Clip> = { jug: 'carry', bread: 'hold', cloth: 'hold', sack: 'carry', amphora: 'carry' };
/** And how they stand with it, while a cart passes. */
const HALT: Record<Load, Clip> = { jug: 'bear', bread: 'clasp', cloth: 'clasp', sack: 'bear', amphora: 'bear' };
/** How far apart two people walk who go side by side or pass each other (m). */
const ROOM = 0.68;
/** The ball game: how long each has the ball (s), and how much of that it flies. */
const TURN = 1.6, FLIES = 1.22;

interface Body {
  who: Who; /** which of the bodies */ n: number; soul: Soul | null; /** the stay they are at, or on the way to */ i: number;
  lane: Lane | null; s: number; pace: number; /** a word with someone they met (s left) */ pause: number; to: Body | null; met: Body | null;
  /** how far they step aside for those who come towards them (m), and that as it is now: round a corner it turns with them */ dodge: number; ox: number; oz: number;
  going: boolean; /** at the kerb, for a cart to pass */ waits: boolean;
}

/** The day's making, from the plan, the town and the city's own places. */
export async function townsDay(view: City3DView): Promise<Day> {
  const plan = view.plan!, town = view.town, def = view.def, sq = def.squares?.[0];
  const domus = (town?.houses ?? []).flatMap((h) => (h.doors ?? []).map((d) => ({ at: [d[0], d[1], Math.atan2(h.f[1], h.f[0])] as [number, number, number], size: h.h ? h.r.length : 0 })));
  const streets = town?.walks ?? plan.streets.flatMap((s) => s.lines.map((line) => ({ w: (s.c + s.f) / 2, line })));
  return new Day({
    streets: [...streets, ...(sq && town ? (sq.ways ?? []).map((line) => ({ w: 0.5, line })) : [])],
    doors: [...(town?.doors ?? []), ...(plan.doors ?? []), ...domus.map((d) => d.at), ...(town?.great ?? [])],
    great: town?.great ?? domus.filter((d) => d.size).sort((a, b) => b.size - a.size).slice(0, 24).map((d) => d.at),
    shops: [...(town?.shops ?? []), ...plan.shops],
    baths: town ? def.baths ?? [] : [],
    fountains: (town?.places ?? []).filter((p) => p.kind === 'fountain' || p.kind === 'basin').map((p) => p.at), basins: basins(town?.places ?? []),
    gates: (town?.places ?? []).filter((p) => p.kind === 'gate').map((p) => p.at),
    square: sq && town ? { from: sq.from, to: sq.to, half: sq.half, school: sq.school, clear: Object.values(def.stands ?? {}).map((s) => s.at) } : null,
    lives: town ? def.lives : undefined, rise: view.usual.rise, set: view.usual.set, full: def.full,
  }).makeSlowly(() => new Promise((r) => { setTimeout(r); }));
}

/** The crowd as the rest of the view asks about it: whose body is whose, for a tap and for following someone. */
export interface Crowd { body(soul: Soul): Who | null; soul(who: Who): Soul | null }

/** Where someone is at an hour, by their day alone: for the camera that follows them, wherever they are. */
export function placeOf(day: Day, s: Soul, hour: number): { x: number; z: number; yaw: number; i: number; walking: boolean } {
  const { i, on } = Day.at(s, hour), st = s.stays[i];
  if (on < 0) { const p = st.do === 'in' && st.via ? st.via : st.p; return { x: p[0], z: p[1], yaw: st.yaw, i, walking: false }; }
  const l = new Lane(day.way(s, i), 0), q = l.at(Math.min(1, on / Math.max(1e-6, st.from - s.stays[i - 1].till)) * l.len);
  return { x: q.x, z: q.z, yaw: Math.atan2(q.dx, q.dz), i, walking: true };
}

export function townOf79(view: City3DView, folk: Folk, day: Day): (dt: number) => void {
  const r = rng(1979), bodies: Body[] = [], by = new Map<Soul, Body>(), spare: Body[] = [], floor = view.plan!.floor, stones = day.plan.basins ?? [];
  for (let i = 0; i < BODIES.full; i++) {
    const who = folk.add('worker', wearThen(r, 'worker'), 1, r());
    who.on = false; who.here = 0;
    const b: Body = { who, n: i, soul: null, i: 0, lane: null, s: 0, pace: 1, pause: 0, to: null, met: null, dodge: 0, ox: 0, oz: 0, going: false, waits: false };
    bodies.push(b); spare.push(b);
  }
  const ground = feet(view, 'then'), lanes = new Map<number, Lane>(), play = new Play(view, folk, day.games), things = new Things(view, folk);
  const people = new Map(bodies.map((b) => [b.who, b]));
  view.crowd = { body: (s) => by.get(s)?.who ?? null, soul: (w) => people.get(w)?.soul ?? null };
  /** What they carry on this way, if anything; and how they walk with it. */
  const load = (b: Body) => (b.lane ? b.soul!.stays[b.i].with : undefined);
  const gait = (b: Body): Clip => { const l = load(b); return l ? LADEN[l] : 'walk'; };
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
      const q = rng(soul.id * 7919 + 11), kid = soul.kind === 'boy' || soul.kind === 'girl', L = soul.life;
      folk.dress(w, soul.kind, L ? wearLife(q, L.kind, L.wear) : wearThen(q, soul.kind), L ? L.scale : kid ? 0.86 + q() * 0.3 : 0.95 + q() * 0.1);
      b.soul = soul; by.set(soul, b);
      w.at = q(); w.fade = 0; w.lod = 2;
    }
    w.on = true; w.here = here;
    b.i = i; b.pause = 0; b.to = b.met = null; b.dodge = b.ox = b.oz = 0; b.going = b.waits = false; b.pace = 1; b.s = Math.max(0, s);
    b.lane = s >= 0 ? laneOf(soul, i) : null;
    w.fade = 0;
    if (b.lane) { const q = b.lane.at(s); w.clip = gait(b); w.x = q.x; w.z = q.z; w.yaw = Math.atan2(q.dx, q.dz); } else { w.clip = SHOWN[st.do]; w.x = st.p[0]; w.z = st.p[1]; w.yaw = st.yaw; }
    w.y = floor;
    w.y = ground.under(w, floor);
  };

  const reach = () => { const p = view.focus(), light = view.tier === 'light'; return { x: p.x, z: p.z, R: p.dist ? Math.max(70, Math.min(240, p.dist * 0.55)) : light ? 95 : 125, most: light ? BODIES.light : BODIES.full }; };
  let next = 0, seen = view.hourSet, time = 0;
  /** Gives bodies to those near who have none, a part of the town at a time (`all`: the whole town now). */
  const gather = (hour: number, all: boolean) => {
    const { x, z, R, most } = reach(), found: { soul: Soul; i: number; s: number; d: number }[] = [];
    // Whoever is being followed, before all others.
    const star = view.following?.soul;
    if (star && !by.has(star)) { const at = near(star, hour, x, z, R); if (at) found.push({ soul: star, ...at, d: 0 }); }
    for (let n = all ? day.souls.length : Math.ceil(day.souls.length / 9); n > 0; n--) {
      const soul = day.souls[next++ % day.souls.length];
      if (by.has(soul) || soul === star) continue;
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
    // (Those side by side are so from the first.)
    for (const b of bodies) if (b.soul && b.lane) { const q = b.lane.at(b.s); b.dodge = aside(b, q); b.ox = -q.dz * b.dodge; b.oz = q.dx * b.dodge; }
    for (const b of bodies) if (b.soul && b.lane) { b.who.x += b.ox; b.who.z += b.oz; }
  };

  /** How far somebody on their way (`q`: where that has them, and which way it goes) keeps to the side, + to their right, for those
   * near by: for whoever comes towards them, each to their own right; for whoever is slower ahead; and for whoever walks beside
   * them the same way, so that two people don't walk in one place. */
  const aside = (b: Body, q: { x: number; z: number; dx: number; dz: number }) => {
    let much = 0, beside = 0;
    for (const o of bodies) {
      if (o === b || !o.soul) continue;
      const ex = o.who.x - b.who.x, ez = o.who.z - b.who.z;
      if (ex > 3.6 || ex < -3.6 || ez > 3.6 || ez < -3.6) continue;
      const ahead = ex * q.dx + ez * q.dz, side = ez * q.dx - ex * q.dz;
      if (ahead < -0.6 || ahead > 3.5 || side > ROOM || side < -ROOM) continue;
      const turned = Math.cos(o.who.yaw - b.who.yaw), going = !!o.lane && o.pause <= 0;
      if (going && turned > 0.3 && ahead < 0.6) {
        // From where their ways have them, not from where they are: or each would come back as soon as there is room.
        const a = o.lane!.at(o.s), l = (a.z - q.z) * q.dx - (a.x - q.x) * q.dz, left = Math.abs(l) < 0.06 ? (o.n < b.n ? -1 : 1) : Math.sign(l);
        beside += -left * Math.max(0, ROOM - Math.abs(l)) * 0.5;
        continue;
      }
      // (Until they are past.)
      if (ahead < -0.25) continue;
      const towards = going && turned < -0.3;
      if (!going || towards || o.soul.speed < b.soul!.speed) much += towards || side <= 0 ? ROOM + side : side - ROOM;
    }
    return Math.max(-0.8, Math.min(0.8, much + beside));
  };
  const walk = (b: Body, dt: number, you: { x: number; z: number } | null) => {
    const w = b.who, l = b.lane!, soul = b.soul!;
    if (b.pause > 0) {
      b.pause -= dt;
      if (b.to) turnTo(w, Math.atan2(b.to.who.x - w.x, b.to.who.z - w.z), dt);
      if (b.pause <= 0) { folk.doing(w, gait(b)); b.pace = 0.2; b.to = null; }
      folk.go(w, dt, 0);
      return;
    }
    // A cart or a loaded animal goes first.
    if (w.lod < 2 && view.animals) {
      const a = l.at(b.s + 0.05), stop = view.animals.traffic.inWay(w.x, w.z, a.dx, a.dz, soul.speed);
      if (stop !== b.waits) { const l = load(b); b.waits = stop; folk.doing(w, stop ? (l ? HALT[l] : 'stand') : gait(b)); if (!stop) b.pace = 0.2; }
      if (stop) { folk.go(w, dt, 0); return; }
    } else if (b.waits) { b.waits = false; folk.doing(w, gait(b)); }
    b.pace = Math.min(1, b.pace + dt * 1.6);
    const v = soul.speed * b.pace, q = l.at((b.s += v * dt));
    if (w.lod < 2) b.dodge += (aside(b, q) - b.dodge) * Math.min(1, dt * 4.5);
    // (No faster than a quick step sideways, also where the way turns.)
    const ax = -q.dz * b.dodge - b.ox, az = q.dx * b.dodge - b.oz, off = Math.hypot(ax, az), by = off > 0 ? Math.min(1, (dt * 1.3) / off) : 0;
    b.ox += ax * by; b.oz += az * by;
    let x = q.x + b.ox, z = q.z + b.oz;
    if (you) {
      const ex = you.x - x, ez = you.z - z, along = Math.abs(ex * q.dx + ez * q.dz), side = ez * q.dx - ex * q.dz;
      if (along < 3.2 && Math.abs(side) < 0.95) { const k = (side > 0 ? -1 : 1) * (0.95 - Math.abs(side)) * Math.min(1, (3.2 - along) / 2); x -= q.dz * k; z += q.dx * k; }
    }
    // (Not into a basin's stone, whoever comes.)
    const clear = w.lod < 2 ? beside([x, z], stones) : null;
    if (clear) [x, z] = clear;
    w.x = x; w.z = z;
    const y = ground.at(w, floor, q.dx, q.dz);
    w.y = dt > 0 && Math.abs(y - w.y) < 1 ? w.y + (y - w.y) * Math.min(1, dt * 9) : y;
    turnTo(w, Math.atan2(q.dx, q.dz), dt);
    folk.go(w, dt, v);
    if (b.s < l.len) return;
    // There.
    const st = soul.stays[b.i];
    if (st.do === 'in') { b.going = true; return; }
    b.lane = null; b.dodge = b.ox = b.oz = 0;
    folk.doing(w, SHOWN[st.do]);
  };
  const stay = (b: Body, dt: number, hour: number) => {
    const w = b.who, soul = b.soul!, st = soul.stays[b.i];
    if (hour >= st.till) {
      if (b.i + 1 >= soul.stays.length) { b.going = true; return; }
      b.i++; b.lane = laneOf(soul, b.i); b.s = 0; b.pace = 0.2; b.met = null;
      folk.doing(w, gait(b));
      return;
    }
    if (st.game !== undefined && play.on(b.who, st.game, st.turn ?? 0, time, dt)) return;
    if (w.clip !== SHOWN[st.do]) folk.doing(w, SHOWN[st.do]);
    // (The last step to their place, if a game or someone in the way had them elsewhere.)
    const dx = st.p[0] - w.x, dz = st.p[1] - w.z, d = Math.hypot(dx, dz), go = Math.min(d, dt * 0.6);
    if (d > 0.01) { w.x += (dx / d) * go; w.z += (dz / d) * go; }
    w.y += (ground.under(w, floor) - w.y) * Math.min(1, dt * 9 || 1);
    turnTo(w, st.yaw, dt);
    folk.go(w, dt, 0);
  };
  /** Two who meet and are both walking stop now and then for a word. */
  let turn = 0;
  const busy = (b: Body) => { const s = b.soul!; return !!s.life || !!s.with || s === view.following?.soul || !!load(b); }; // (their day is told by the minute, or their hands are full)
  const meetings = () => {
    for (let n = 0; n < 12; n++) {
      const a = bodies[turn++ % bodies.length];
      if (!a.soul || busy(a) || !a.lane || a.pause > 0 || a.pace < 1 || a.going || a.s < 4 || a.s > a.lane.len - 4) continue;
      for (const b of bodies) {
        if (b === a || !b.soul || busy(b) || !b.lane || b.pause > 0 || b.pace < 1 || b.going || a.met === b) continue;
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

  /** The lanterns after dark. */
  const lanterns = (dt: number, hour: number) => {
    const all = view.night?.lanterns, star = view.following?.soul;
    if (!all) return;
    all.begin();
    const f = lanternTime(hour, day.plan.rise, day.plan.set) ? view.focus() : null;
    if (f) for (const b of bodies) {
      const s = b.soul;
      if (!s || b.who.here <= 0.5) continue;
      const mine = !!star && (s === star || s.with === star);
      if (!hasLantern(s, s.stays[b.i], !!b.lane, mine)) continue;
      all.carry(folk, b.who, mine, dt, f.x, f.z, (x, z, from) => view.groundAt(x, z, 'then', from));
    }
    if (f) for (const w of all.indoors) all.carry(folk, w, !!star?.life && star.life.id === w.own?.life, dt, f.x, f.z, (x, z, from) => view.groundAt(x, z, 'then', from));
    all.end(dt, view.camera.position);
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
    things.begin();
    for (const b of bodies) if (b.soul && b.who.lod < 2) { const st = b.soul.stays[b.i]; if (b.who.here <= 0.5) continue; if (st.with) things.put(b.who, st.with, b.lane ? null : st, b.lane && b.i ? b.soul.stays[b.i - 1] : null); if (!b.lane && b.who.clip === 'sweep') things.sweep(b.who); }
    things.end();
    lanterns(dt, hour);
  };
}

/** What people carry: water jugs on the shoulder, set down on the fountain's rim while they fill; sacks and jars from the
 * river, on the shoulder too; round loaves; folded cloth. And the stall one of the fullers treads in: a tub between two low walls. */
class Things {
  private readonly of: Record<Load | 'broom', THREE.InstancedMesh>;
  /** Where on the fountain's rim someone sets their jug down, by their place at it. */
  private readonly rims = new Map<Stay, THREE.Vector3>();
  private readonly a = new THREE.Vector3(); private readonly up = new THREE.Vector3(); private readonly quat = new THREE.Quaternion(); private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly m = new THREE.Matrix4();
  private readonly turn = new THREE.Matrix4();
  private readonly other = new THREE.Vector3();
  constructor(private readonly view: City3DView, private readonly folk: Folk) {
    const town = view.townLight!, thing = (g: THREE.BufferGeometry, colour: number, n: number, rough = 0.85, map: THREE.Texture | null = null) => {
      const m = new MeshStandardNodeMaterial({ color: colour, roughness: rough, side: THREE.DoubleSide, map, vertexColors: !!g.getAttribute('color') });
      lightUp(m, town.groundSky('then'), town.bounced('then', false));
      const o = new THREE.InstancedMesh(g, m, n);
      o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; o.visible = false;
      o.layers.set(THEN + PEOPLE);
      view.scene.add(o);
      return o;
    };
    const lathe = (p: [number, number][], n: number) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n);
    // A clay water jug some 37 cm high, with its handle; a loaf like those found in the ovens; a pile of folded wool.
    const jug = merged([lathe([[0.001, 0], [0.055, 0], [0.1, 0.07], [0.125, 0.15], [0.11, 0.22], [0.06, 0.28], [0.045, 0.31], [0.058, 0.36], [0.062, 0.37], [0.05, 0.365], [0.036, 0.31]], 18), new THREE.TorusGeometry(0.062, 0.011, 6, 12, Math.PI * 1.05).rotateZ(-Math.PI / 2).translate(0.075, 0.27, 0)]);
    this.of = { jug: thing(jug, 0xa8653f, 40), bread: thing(lathe([[0.001, 0], [0.09, 0], [0.105, 0.025], [0.1, 0.052], [0.085, 0.06], [0.06, 0.075], [0.001, 0.082]], 16), 0x8d5a2c, 24), cloth: thing(folded(), 0xe9e4d4, 6, 0.95),
      // A stick with a bundle of twigs, 1.3 m long, standing on its end.
      broom: thing(merged([new THREE.CylinderGeometry(0.012, 0.012, 1.1, 6).translate(0, 0.75, 0), new THREE.CylinderGeometry(0.02, 0.085, 0.34, 9).translate(0, 0.17, 0)]), 0x8a6b41, 4),
      sack: thing(SHAPES.sack(), 0xffffff, 6), amphora: thing(SHAPES.amphora(), 0xffffff, 6) };
    // (Both are Pompeii's own.)
    if (view.def.lives !== POMPEII_LIVES) return;
    this.stall(view, thing);
    this.notice(thing);
  }
  /** The candidate's notice, over one of the made-up ones: red letters on fresh whitewash, tall and narrow as the painters'
   * brushes made them. */
  private notice(thing: (g: THREE.BufferGeometry, colour: number, n: number, rough?: number, map?: THREE.Texture | null) => THREE.InstancedMesh) {
    const [w, h] = NOTICE.size, c = document.createElement('canvas'), g = c.getContext('2d');
    if (!g) return;
    c.width = 900; c.height = Math.round((900 * h) / w);
    g.fillStyle = '#efeade'; g.fillRect(0, 0, c.width, c.height);
    g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    [[0.47, 0.5, '#a8271b'], [0.7, 0.2, '#a8271b'], [0.9, 0.16, '#2c2622']].forEach(([y, size, ink], i) => {
      const px = (size as number) * c.height, line = NOTICE.lines[i];
      g.save();
      g.font = `${px}px Georgia, 'Times New Roman', serif`;
      g.translate(c.width / 2, (y as number) * c.height);
      g.scale(Math.min(0.62, (c.width * 0.9) / g.measureText(line).width), 1);
      g.fillStyle = ink as string; g.fillText(line, 0, 0);
      g.restore();
    });
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const nx = Math.cos(NOTICE.face), nz = -Math.sin(NOTICE.face), o = thing(new THREE.PlaneGeometry(w, h), 0xffffff, 1, 0.9, map);
    o.setMatrixAt(0, new THREE.Matrix4().makeRotationY(Math.atan2(nx, nz)).setPosition(NOTICE.at[0] + nx * 0.012, NOTICE.high, -NOTICE.at[1] + nz * 0.012));
    o.count = 1; o.visible = true; o.castShadow = false;
    o.layers.set(THEN);
  }
  private stall(view: City3DView, thing: (g: THREE.BufferGeometry, colour: number, n: number, rough?: number) => THREE.InstancedMesh) {
    const [x, y] = STALL.at, walls = merged([-1, 1].map((s) => new THREE.BoxGeometry(0.16, 0.86, 0.9).translate(s * 0.5, 0.43, 0))), tub = new THREE.LatheGeometry([[0.29, 0.02], [0.36, 0.02], [0.41, 0.3], [0.44, 0.32], [0.43, 0.34], [0.38, 0.33], [0.33, 0.1]].map(([r, h]) => new THREE.Vector2(r, h)), 24);
    const water = new THREE.CircleGeometry(0.37, 20).rotateX(-Math.PI / 2).translate(0, 0.2, 0), at = new THREE.Matrix4().makeRotationY(Math.atan2(Math.cos(STALL.face), -Math.sin(STALL.face))).setPosition(x, view.plan!.floor, -y);
    for (const [g, c, r] of [[walls, 0xb9ad98, 0.95], [tub, 0x9b5f42, 0.8], [water, 0xbdb8a6, 0.35]] as const) { const o = thing(g, c, 1, r); o.setMatrixAt(0, at); o.count = 1; o.visible = true; }
  }
  begin() { for (const o of Object.values(this.of)) o.count = 0; }
  /** What somebody carries: held as they go; or, at a fountain (`at`), its jug set down on the rim. Between the two (`from`: the
   * stay they come from) it goes with the movement. */
  put(w: Who, load: Load, at: Stay | null, from: Stay | null) {
    const o = this.of[load], jug = load === 'jug';
    if (o.count >= o.instanceMatrix.count || (at && !(at.rim && jug))) return;
    if (load === 'sack' || load === 'amphora') { o.setMatrixAt(o.count++, onShoulder(this.folk, w, load, this.m)); return; }
    const { a, other, turn, m } = this, size = jug ? 0.25 + 0.75 * ((this.folk.shoulders[w.kind][1] * w.scale) / 1.341) : 1;
    // How far it is on its way: 1 in their hands, 0 on the rim.
    const f = w.fade * w.fade * (3 - 2 * w.fade), held = at ? f : jug && from?.rim ? 1 - f : 1, rim = at ?? from;
    let tilt = 0;
    if (held > 0) {
      const s = Math.sin(w.yaw), c = Math.cos(w.yaw);
      this.folk.bone(w, 'hand_r', m); a.set(0, -0.09, 0).applyMatrix4(m);
      if (jug) {
        // On the shoulder, against the hand's palm: towards the neck from there, and a little back.
        const d = 0.143 * size, l = 0.78 * d, back = -0.62 * d;
        a.x += c * l + s * back; a.z += -s * l + c * back; a.y = Math.max(w.y + (this.folk.shoulders[w.kind][1] + 0.05) * w.scale, a.y - 0.14 * size);
        tilt = 0.1;
      } else {
        // On both hands, and against the body.
        this.folk.bone(w, 'hand_l', m); a.add(other.set(0, -0.09, 0).applyMatrix4(m)).multiplyScalar(0.5);
        const back = load === 'cloth' ? -0.015 : -0.03;
        a.x += s * back; a.z += c * back; a.y += 0.035;
      }
    }
    if (held < 1) { const r = this.rim(rim!, w.y); if (held > 0) a.lerp(r, 1 - held); else a.copy(r); }
    turn.makeRotationY(w.yaw);
    if (tilt) turn.multiply(m.makeRotationZ(tilt * held));
    if (size !== 1) turn.scale(this.up.setScalar(size));
    o.setMatrixAt(o.count++, m.copy(turn).setPosition(a));
  }
  /** The place on a fountain's rim before somebody at it: by their place, not by where they are just then, or which way they still
   * turn (the jug was left in the air beside the basin). */
  private rim(at: Stay, y: number): THREE.Vector3 {
    let r = this.rims.get(at);
    if (!r) {
      const s = Math.sin(at.yaw), c = Math.cos(at.yaw), high = (d: number) => this.view.groundAt(at.p[0] + s * d, at.p[1] + c * d, 'then', y + 1.3) ?? -9;
      let from = NaN, top = y + 0.8, wide = 0;
      for (let d = 0.3; d < 1.6; d += 0.03) {
        const h = high(d);
        if (!(from === from)) { if (h > y + 0.4 && h < y + 1.2) { from = d; top = h; } } else if (Math.abs(h - top) < 0.04) wide = d - from; else break;
      }
      // (In the middle of a narrow rim, and on a broad one near its edge.)
      const d = from === from ? from + Math.min(wide / 2, 0.14) : 0.72;
      this.rims.set(at, (r = new THREE.Vector3(at.p[0] + s * d, top, at.p[1] + c * d)));
    }
    return r;
  }
  /** The broom of someone sweeping: from between their hands to the floor before them, from side to side with them. */
  sweep(w: Who) {
    const o = this.of.broom, k = w.scale * (this.folk.shoulders[w.kind][1] / 1.4), s = Math.sin(w.yaw), c = Math.cos(w.yaw), side = Math.sin(w.at * Math.PI * 2);
    if (o.count >= o.instanceMatrix.count) return;
    const at = (l: number, u: number, f: number, v: THREE.Vector3) => v.set(w.x + (c * l + s * f) * k, w.y + u * k, w.z + (-s * l + c * f) * k);
    at(0.34 * side, 0.02, 0.78, this.a); at(-0.1 + 0.05 * side, 1.08, 0.3, this.up).sub(this.a).normalize();
    this.quat.setFromUnitVectors(UP, this.up);
    o.setMatrixAt(o.count++, this.m.compose(this.a, this.quat, this.one));
  }
  end() { for (const o of Object.values(this.of)) { o.visible = o.count > 0; if (o.count) o.instanceMatrix.needsUpdate = true; } }
}
const UP = new THREE.Vector3(0, 1, 0);
/** A toga folded up to be carried over both arms: four folds, one on the other, each a soft slab of its own, and the last one's end
 * hanging down before their hands. */
function folded(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const g = new RoundedBoxGeometry(0.4 - i * 0.012, 0.03, 0.25 - (i % 2) * 0.016, 3, 0.0145), p = g.getAttribute('position');
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k);
      // (It sags over the arms at its ends, and no fold lies quite flat.)
      p.setXYZ(k, x + (i % 2 ? 0.006 : -0.005), p.getY(k) + 0.016 + i * 0.027 + 0.004 * Math.sin(x * 23 + i * 2) * Math.cos(z * 17 + i) - 0.55 * Math.max(0, Math.abs(x) - 0.13) ** 2, z + 0.007 * Math.sin(i * 2.3));
    }
    g.computeVertexNormals();
    parts.push(g);
  }
  const hang = new THREE.PlaneGeometry(0.36, 0.3, 18, 10), p = hang.getAttribute('position');
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), u = Math.max(0, (0.15 - p.getY(k)) / 0.3); // (0 at the top, 1 at the hem)
    p.setXYZ(k, x * (1 - 0.1 * u), 0.105 - 0.3 * u * u ** 0.15, 0.115 + 0.02 * Math.sin(Math.min(1, u * 5) * 1.57) + (0.006 + 0.012 * u) * Math.sin(x * 46 + u));
  }
  hang.computeVertexNormals();
  parts.push(hang);
  return merged(parts);
}
/** Several shapes as one. */
function merged(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g)), n = parts.reduce((a, g) => a + g.getAttribute('position').count, 0), out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const size = name === 'uv' ? 2 : 3, a = new Float32Array(n * size);
    let at = 0;
    for (const g of parts) { a.set(g.getAttribute(name).array as Float32Array, at); at += g.getAttribute(name).count * size; }
    out.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  return out;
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
