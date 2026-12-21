// People in the 3D city (v0.82.0): in AD 79 townspeople walking the pavements, stopping at shops and bars, shopkeepers
// at their counters; today tourists in small groups behind a guide. Simple figures, all drawn at once (one instanced
// mesh per time), their legs and arms swung by the shader. Their clothes follow what Roman paintings and writers
// show: tunics of undyed wool, brown, red, ochre or blue-green; women in long dresses (stola) with a mantle; a few
// citizens in the white toga; workers in short brown tunics; children.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { lightUp } from './materials';
import type { TownLight } from './townlight';
import { Fn, abs, attribute, buffer, cos, float, instanceIndex, instancedDynamicBufferAttribute, mat4, positionGeometry, select, sin, uniform, varying, vec3, vec4 } from 'three/tsl';
import { THEN, NOW, type City3DView, type XY } from './viewer';

type RGB = [number, number, number];
const lin = (c: RGB): RGB => c.map((v) => Math.pow(v, 2.2)) as RGB;
const pick = <T>(r: () => number, a: T[]) => a[Math.floor(r() * a.length)];
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// A figure 1.66 m tall facing +z: legs, a garment from the knees to the shoulders, arms and a head. Each vertex knows
// its part (0 garment, 1 head, 2 and 3 the legs, 4 and 5 the arms) and the height its part swings from.
function figure(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, part: number, pivot: number) => {
    const n = g.getAttribute('position').count;
    g.setAttribute('part', new THREE.Float32BufferAttribute(new Array(n).fill(part), 1));
    g.setAttribute('pivot', new THREE.Float32BufferAttribute(new Array(n).fill(pivot), 1));
    g.deleteAttribute('uv');
    parts.push(g);
  };
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.06, 0.05, 0.86, 6).translate(s * 0.085, 0.43, 0), s < 0 ? 2 : 3, 0.86);
  add(new THREE.CylinderGeometry(0.16, 0.22, 0.86, 9).scale(1, 1, 0.72).translate(0, 0.98, 0), 0, 0);
  add(new THREE.SphereGeometry(0.105, 9, 7).scale(0.92, 1.05, 1).translate(0, 1.54, 0.01), 1, 0);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.045, 0.038, 0.62, 5).translate(s * 0.21, 1.08, 0), s < 0 ? 4 : 5, 1.38);
  return mergeGeometries(parts)!;
}

/** The figures' material (Look 1): the limbs' swing and the bob in TSL (each swings from its pivot by a sine of the
 * time, with the figure's phase, stride and pace in iAnim), the clothes' colours from the instances. Its position is worked out whole (the instance's matrix applied here), since the material's position is
 * set after the instancing; the normals turn with the instance but not with the swing of a limb. WebGPU allows 8
 * vertex buffers: the part and the pivot share one (pp), and the matrices are read from a uniform buffer, as three
 * does, while a crowd's fit in 16 KB (256 figures). */
const clock = () => uniform(0);
function crowdNodeMaterial(mesh: THREE.InstancedMesh, t: ReturnType<typeof clock>, town: TownLight, time: 'then' | 'now') {
  const pp = attribute('pp', 'vec2'), part = pp.x, pivot = pp.y;
  const iCol = attribute('iCol', 'vec3'), iSkin = attribute('iSkin', 'vec3'), iLeg = attribute('iLeg', 'vec3'), iAnim = attribute('iAnim', 'vec4');
  const im = mesh.instanceMatrix as unknown as THREE.InterleavedBuffer;
  const n = mesh.instanceMatrix.count;
  const iM = n <= 256 ? (buffer(mesh.instanceMatrix.array, 'mat4', Math.max(n, 1)) as unknown as { element(i: typeof instanceIndex): ReturnType<typeof mat4> }).element(instanceIndex)
    : mat4(...([0, 4, 8, 12].map((o) => instancedDynamicBufferAttribute(new THREE.InterleavedBufferAttribute(im, 4, o))) as [never, never, never, never]));
  const m = new MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.85 });
  // Someone in a street gets the light its paving gets.
  lightUp(m, town.groundSky(time), town.bounced(time, false));
  m.positionNode = Fn(() => {
    const ph = t.mul(iAnim.z).add(iAnim.x);
    const s = sin(ph).mul(iAnim.y);
    const a = select(part.equal(2), s.mul(0.42), select(part.equal(3), s.mul(-0.42), select(part.equal(4), s.mul(-0.32), select(part.equal(5), s.mul(0.32), float(0)))));
    const y = positionGeometry.y.sub(pivot), z = positionGeometry.z;
    const p = vec3(positionGeometry.x, cos(a).mul(y).sub(sin(a).mul(z)).add(pivot), sin(a).mul(y).add(cos(a).mul(z)));
    const bob = abs(cos(ph)).mul(0.03).mul(iAnim.y);
    return iM.mul(vec4(p.add(vec3(0, bob, 0)), 1)).xyz;
  })();
  const py = positionGeometry.y, pz = positionGeometry.z;
  const head = py.greaterThan(1.565).or(pz.lessThan(-0.03).and(py.greaterThan(1.47)));
  const hair = select(iAnim.w.greaterThan(1.5), vec3(0.86, 0.82, 0.7), vec3(0.05, 0.035, 0.03));
  m.colorNode = varying(select(part.equal(0), iCol, select(part.equal(1), select(head, hair, iSkin), select(part.lessThan(3.5), iLeg, iSkin))));
  return m;
}

/** The figures of one time, as one instanced mesh, and how to move them. */
class Crowd {
  readonly mesh: THREE.InstancedMesh;
  private col: THREE.InstancedBufferAttribute; private skin: THREE.InstancedBufferAttribute; private leg: THREE.InstancedBufferAttribute; private anim: THREE.InstancedBufferAttribute;
  readonly time = clock();
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private up = new THREE.Vector3(0, 1, 0); private v = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(geo: THREE.BufferGeometry, n: number, layer: number, town: TownLight) {
    const g = geo.clone();
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.skin = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.leg = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute('iCol', this.col); g.setAttribute('iSkin', this.skin); g.setAttribute('iLeg', this.leg); g.setAttribute('iAnim', this.anim);
    // The part and the pivot in one buffer (WebGPU allows 8).
    const part = g.getAttribute('part'), pivot = g.getAttribute('pivot'), pp = new Float32Array(part.count * 2);
    for (let i = 0; i < part.count; i++) { pp[i * 2] = part.getX(i); pp[i * 2 + 1] = pivot.getX(i); }
    g.setAttribute('pp', new THREE.BufferAttribute(pp, 2)); g.deleteAttribute('part'); g.deleteAttribute('pivot');
    this.mesh = new THREE.InstancedMesh(g, undefined, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.material = crowdNodeMaterial(this.mesh, this.time, town, layer === THEN ? 'then' : 'now');
    this.mesh.layers.set(layer);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
  }
  dress(i: number, cloth: RGB, skin: RGB, leg: RGB, hat: boolean) {
    this.col.setXYZ(i, ...lin(cloth)); this.skin.setXYZ(i, ...lin(skin)); this.leg.setXYZ(i, ...lin(leg));
    this.anim.setW(i, hat ? 2 : 1);
  }
  pose(i: number, x: number, y: number, z: number, yaw: number, scale: number, walk: number, phase: number, speed: number) {
    this.q.setFromAxisAngle(this.up, yaw);
    this.m.compose(this.v.set(x, y, z), this.q, this.s.set(scale, scale, scale));
    this.mesh.setMatrixAt(i, this.m);
    this.anim.setX(i, phase); this.anim.setY(i, walk); this.anim.setZ(i, (Math.PI * 2 * speed) / (1.35 * scale));
  }
  flush(all = false) {
    this.mesh.instanceMatrix.needsUpdate = true; this.anim.needsUpdate = true;
    if (all) { this.col.needsUpdate = true; this.skin.needsUpdate = true; this.leg.needsUpdate = true; }
  }
}

/** A path along a street, in three.js coordinates (x, z), with its length. */
class Lane {
  readonly cum: number[] = [0];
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

interface Walker { lane: Lane; s: number; dir: number; speed: number; phase: number; scale: number; stop: number; stops: { s: number; yaw: number }[]; done: Set<number>; group?: { lead: Walker; off: number; side: number } }

export function addPeople(view: City3DView) {
  const plan = view.plan;
  if (!plan) return;
  const r = rng(79);
  const geo = figure();
  const FLOOR = plan.floor;
  // Lanes: both pavements of every street, and the middle of the main streets (for today's groups).
  const walks: Lane[] = [], middles: Lane[] = [];
  for (const s of plan.streets) for (const l of s.lines) {
    if (l.length < 2) continue;
    const side = (s.c + s.f) / 2;
    for (const d of [side, -side]) { const ln = new Lane(offset(l, d), FLOOR); if (ln.len > 8) walks.push(ln); }
    if (s.cls === 'main') { const ln = new Lane(offset(l, 0), 0.02); if (ln.len > 8) middles.push(ln); }
  }
  if (!walks.length) return;
  // Where a lane passes a shop's front: a place to stop and look in.
  const stopsOf = (ln: Lane) => {
    const out: { s: number; yaw: number }[] = [];
    for (const sh of plan.shops) {
      const p = [sh.at[0], -sh.at[1]];
      let best = { d: Infinity, s: 0 };
      for (let s = 0; s <= ln.len; s += 0.5) { const q = ln.at(s); const d = Math.hypot(q.x - p[0], q.z - p[1]); if (d < best.d) best = { d, s }; }
      // Face the shop: `face` points from the pavement into it.
      if (best.d < 1.6) out.push({ s: best.s, yaw: Math.atan2(Math.cos(sh.face), -Math.sin(sh.face)) });
    }
    return out;
  };
  const laneStops = new Map(walks.map((l) => [l, stopsOf(l)]));
  const lenSum = walks.reduce((a, l) => a + l.len, 0);
  const randomLane = () => { let x = r() * lenSum; for (const l of walks) { if ((x -= l.len) <= 0) return l; } return walks[0]; };

  // ---- AD 79
  const CLOTH: RGB[] = [[0.86, 0.82, 0.72], [0.8, 0.75, 0.62], [0.55, 0.42, 0.3], [0.66, 0.22, 0.16], [0.84, 0.65, 0.3], [0.38, 0.52, 0.56], [0.32, 0.29, 0.27], [0.72, 0.5, 0.4]];
  const RICH: RGB[] = [[0.44, 0.2, 0.36], [0.66, 0.22, 0.16], [0.38, 0.52, 0.56], [0.84, 0.65, 0.3]];
  const SKIN: RGB[] = [[0.8, 0.62, 0.47], [0.7, 0.52, 0.38], [0.58, 0.41, 0.29], [0.86, 0.7, 0.55], [0.45, 0.31, 0.22]];
  const nWalk = 72, standing = plan.shops.filter((s) => s.kind !== 'shrine');
  const nStand = Math.min(26, standing.length), nKeep = Math.min(18, standing.length);
  const then = new Crowd(geo, nWalk + nStand + nKeep, THEN, view.townLight!);
  const dressThen = (i: number, crowd = then) => {
    const then = crowd;
    const roll = r(), skin = pick(r, SKIN);
    let scale = 0.94 + r() * 0.12;
    if (roll < 0.36) then.dress(i, pick(r, CLOTH), skin, skin, false); // a man in a tunic
    else if (roll < 0.66) { const c = pick(r, r() < 0.3 ? RICH : CLOTH); then.dress(i, c, skin, c, false); scale *= 0.94; } // a woman in a long dress
    else if (roll < 0.72) then.dress(i, [0.93, 0.92, 0.87], skin, [0.93, 0.92, 0.87], false); // a citizen in a toga
    else if (roll < 0.88) then.dress(i, pick(r, [[0.5, 0.38, 0.27], [0.45, 0.4, 0.33], [0.58, 0.47, 0.34]] as RGB[]), skin, skin, r() < 0.3); // a worker, some in a felt cap
    else { then.dress(i, pick(r, CLOTH), skin, skin, false); scale = 0.58 + r() * 0.14; } // a child
    return scale;
  };
  const walkers: Walker[] = [];
  for (let i = 0; i < nWalk; i++) {
    const lane = randomLane();
    walkers.push({ lane, s: r() * lane.len, dir: r() < 0.5 ? 1 : -1, speed: 1.0 + r() * 0.5, phase: r() * 6.28, scale: dressThen(i), stop: 0, stops: laneStops.get(lane) ?? [], done: new Set() });
  }
  // People at the shops: customers on the pavement facing in (`face` points from the pavement into the shop), the
  // shopkeeper inside behind the counter, facing out.
  const shuffled = [...standing].sort(() => r() - 0.5);
  for (let k = 0; k < nStand; k++) {
    const sh = shuffled[k], i = nWalk + k, sc = dressThen(i);
    const nx = Math.cos(sh.face), ny = Math.sin(sh.face), side = (r() - 0.5) * Math.min(1.6, sh.w * 0.6);
    then.pose(i, sh.at[0] - ny * side, FLOOR, -(sh.at[1] + nx * side), Math.atan2(nx, -ny), sc, 0, r() * 6, 0);
  }
  for (let k = 0; k < nKeep; k++) {
    const sh = shuffled[k], i = nWalk + nStand + k, sc = dressThen(i);
    const nx = Math.cos(sh.face), ny = Math.sin(sh.face), back = sh.kind === 'bar' ? 2.9 : 2.6;
    then.pose(i, sh.at[0] + nx * back, FLOOR, -(sh.at[1] + ny * back), Math.atan2(-nx, ny), sc, 0, r() * 6, 0);
  }

  // ---- today: groups behind a guide, and a few on their own
  const TSHIRT: RGB[] = [[0.95, 0.95, 0.95], [0.85, 0.2, 0.22], [0.2, 0.4, 0.75], [0.95, 0.8, 0.25], [0.3, 0.6, 0.35], [0.95, 0.55, 0.7], [0.12, 0.12, 0.14], [0.55, 0.75, 0.9], [0.95, 0.5, 0.2]];
  const LEGS: RGB[] = [[0.25, 0.32, 0.47], [0.72, 0.64, 0.47], [0.15, 0.15, 0.17], [0.3, 0.38, 0.55]];
  const nowWalkers: Walker[] = [];
  const nGroups = 4, groupSize = 6, nSolo = 10;
  const now = new Crowd(geo, nGroups * (groupSize + 1) + nSolo, NOW, view.townLight!);
  let idx = 0;
  const dressNow = (i: number, guide = false, crowd = now) => {
    const now = crowd;
    const skin = pick(r, SKIN), shorts = r() < 0.4;
    if (guide) now.dress(i, [0.12, 0.3, 0.55], skin, [0.15, 0.15, 0.17], false);
    else now.dress(i, pick(r, TSHIRT), skin, shorts ? skin : pick(r, LEGS), r() < 0.3);
    return (0.92 + r() * 0.14) * (r() < 0.1 ? 0.7 : 1);
  };
  const groupLanes = middles.length ? middles : walks;
  for (let g = 0; g < nGroups; g++) {
    const lane = groupLanes[g % groupLanes.length];
    const lead: Walker = { lane, s: r() * lane.len, dir: r() < 0.5 ? 1 : -1, speed: 0.75, phase: r() * 6.28, scale: dressNow(idx++, true), stop: 0, stops: [], done: new Set() };
    nowWalkers.push(lead);
    for (let k = 0; k < groupSize; k++) nowWalkers.push({ ...lead, phase: r() * 6.28, scale: dressNow(idx++), speed: 0.75, stops: [], done: new Set(), group: { lead, off: 1.2 + k * 0.55 + r() * 0.4, side: (k % 3 - 1) * 0.65 + (r() - 0.5) * 0.3 } });
  }
  for (let k = 0; k < nSolo; k++) { const lane = randomLane(); nowWalkers.push({ lane, s: r() * lane.len, dir: r() < 0.5 ? 1 : -1, speed: 0.9 + r() * 0.4, phase: r() * 6.28, scale: dressNow(idx++), stop: 0, stops: [], done: new Set() }); }

  const step = (crowd: Crowd, ws: Walker[], dt: number, first = 0) => {
    ws.forEach((w, k) => {
      if (w.group) {
        const L = w.group.lead, q = L.lane.at(L.s - L.dir * w.group.off);
        const nx = -q.dz, nz = q.dx;
        crowd.pose(first + k, q.x + nx * w.group.side, L.lane.y, q.z + nz * w.group.side, Math.atan2(q.dx * L.dir, q.dz * L.dir), w.scale, L.stop > 0 ? 0 : 1, w.phase, L.speed);
        return;
      }
      if (w.stop > 0) { w.stop -= dt; return; }
      const before = w.s;
      w.s += w.dir * w.speed * dt;
      if (w.s < 0 || w.s > w.lane.len) { w.dir = -w.dir; w.s = Math.max(0, Math.min(w.lane.len, w.s)); w.done.clear(); }
      for (let j = 0; j < w.stops.length; j++) {
        const st = w.stops[j];
        if (!w.done.has(j) && (before - st.s) * (w.s - st.s) <= 0) {
          w.done.add(j);
          if (r() < 0.2) {
            w.stop = 3 + r() * 6;
            const q = w.lane.at(w.s);
            crowd.pose(first + k, q.x, w.lane.y, q.z, st.yaw, w.scale, 0, w.phase, 0);
            return;
          }
        }
      }
      const q = w.lane.at(w.s);
      crowd.pose(first + k, q.x, w.lane.y, q.z, Math.atan2(q.dx * w.dir, q.dz * w.dir), w.scale, 1, w.phase, w.speed);
    });
  };
  step(then, walkers, 0); step(now, nowWalkers, 0);
  then.flush(true); now.flush(true);
  view.scene.add(then.mesh, now.mesh);
  view.info.people = nWalk + nStand + nKeep;
  const town = townPeople(view, geo, r, dressThen, dressNow, step);
  view.tickers.push((dt, t) => {
    then.time.value = t; now.time.value = t;
    const e = view.info.epoch;
    if (e !== 'now') { step(then, walkers, dt); then.flush(); }
    if (e !== 'then') { step(now, nowWalkers, dt); now.flush(); }
    town?.(dt, t);
  });
}

/** The whole town's people (v0.84.0): a few hundred walkers on its pavements, always around where you look or walk;
 * one who falls far behind comes back on a street near you. In AD 79 every street; today the excavated ones only. */
function townPeople(view: City3DView, geo: THREE.BufferGeometry, r: () => number, dressThen: (i: number, c?: Crowd) => number,
  dressNow: (i: number, guide?: boolean, c?: Crowd) => number, step: (crowd: Crowd, ws: Walker[], dt: number) => void) {
  const town = view.town;
  if (!town?.walks?.length) return null;
  const FLOOR = town.floor;
  const inDug = (p: XY) => town.dug.some((ring) => { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside; } return inside; });
  const lanes: { lane: Lane; dug: boolean }[] = [];
  for (const w of town.walks) {
    if (w.line.length < 2) continue;
    const mid = w.line[Math.floor(w.line.length / 2)];
    const dug = inDug(mid);
    for (const d of [w.w, -w.w]) { const ln = new Lane(offset(w.line, d), FLOOR); if (ln.len > 6) lanes.push({ lane: ln, dug }); }
  }
  // Places to start from, every 7 metres along every lane, by 40-metre cells.
  const CELL = 40, cells = new Map<string, { l: number; s: number }[]>();
  const key = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  lanes.forEach((L, l) => { for (let s = 2; s < L.lane.len - 2; s += 7) { const q = L.lane.at(s); if (view.inCrossroads([q.x, -q.z])) continue; const k = key(q.x, q.z); let a = cells.get(k); if (!a) cells.set(k, (a = [])); a.push({ l, s }); } });
  const place = (w: Walker, cx: number, cz: number, R: number, dugOnly: boolean, near = 0.3) => {
    for (let tries = 0; tries < 16; tries++) {
      const a = r() * Math.PI * 2, d = R * (near + (1 - near) * r());
      const list = cells.get(key(cx + Math.cos(a) * d, cz + Math.sin(a) * d));
      if (!list?.length) continue;
      const sm = list[Math.floor(r() * list.length)];
      if (dugOnly && !lanes[sm.l].dug) continue;
      w.lane = lanes[sm.l].lane; w.s = sm.s; w.dir = r() < 0.5 ? 1 : -1; w.stop = 0;
      return true;
    }
    return false;
  };
  const make = (n: number, layer: number, dress: (i: number, c: Crowd) => number, dugOnly: boolean) => {
    const crowd = new Crowd(geo, n, layer, view.townLight!);
    const ws: Walker[] = [];
    const f = view.focus();
    for (let i = 0; i < n; i++) {
      const w: Walker = { lane: lanes[0].lane, s: 0, dir: 1, speed: 0.95 + r() * 0.5, phase: r() * 6.28, scale: dress(i, crowd), stop: 0, stops: [], done: new Set() };
      place(w, f.x, f.z, 160, dugOnly, 0);
      ws.push(w);
    }
    step(crowd, ws, 0);
    crowd.flush(true);
    view.scene.add(crowd.mesh);
    return { crowd, ws, dugOnly };
  };
  const then = make(150, THEN, (i, c) => dressThen(i, c), false);
  const now = make(45, NOW, (i, c) => dressNow(i, false, c), true);
  view.info.people += then.ws.length;
  return (dt: number, t: number) => {
    const e = view.info.epoch, f = view.focus();
    // Around where you are: nearer when walking, wider from high up.
    const R = f.dist ? Math.max(70, Math.min(240, f.dist * 0.55)) : 75;
    for (const g of [then, now]) {
      if ((g === then && e === 'now') || (g === now && e === 'then')) continue;
      g.crowd.time.value = t;
      // A few each frame: those far behind come back near you, out of the way ahead.
      let moved = 0;
      for (const w of g.ws) {
        if (moved > 6) break;
        const q = w.lane.at(w.s);
        if (Math.hypot(q.x - f.x, q.z - f.z) > R * 1.3) { place(w, f.x, f.z, R, g.dugOnly, 0.45); moved++; }
      }
      step(g.crowd, g.ws, dt);
      g.crowd.flush();
    }
  };
}
