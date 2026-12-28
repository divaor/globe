// What the people at work outside the walls have in their hands, on their shoulders and beside them (Phase 4, step 4; country.ts
// says who and where): made here from simple shapes, after finds from the farms round Vesuvius (hoes, sickles, pruning knives)
// and Roman pictures of ploughs, boats and porters. Tools go where the hands are (folk.ts, `bone`).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import type { Folk, RGB, Who } from './folk';
import { lightUp } from './materials';
import { SEA } from './site';
import { THEN, PEOPLE, type City3DView } from './viewer';
import type { Act, Boat, Burden, Hand, Prop, Tool } from './work';

type Thing = Tool | Burden | 'basket' | 'stool' | 'mat' | 'cover' | 'mending' | 'crust' | 'plank' | 'vat' | 'boat' | 'oar' | 'ard';
/** How many of each there is room for. */
const ROOM: Record<Thing, number> = { hoe: 24, sickle: 10, knife: 14, staff: 8, rod: 5, tablet: 8, amphora: 14, sack: 18, grapes: 12, sheaf: 3, basket: 26, stool: 26, broom: 4, jug: 6, mat: 8, cover: 12, mending: 6, crust: 8, plank: 40, vat: 1, boat: 5, oar: 10, ard: 5 };
/** How high the yoke lies on the oxen's necks, and how far each is from the pole (m). */
const YOKE = 1.23, APART = 0.47;
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
type XYZ = [number, number, number];
type Part = [THREE.BufferGeometry, RGB];

/** Several shapes as one, each in its own colour (linear light). */
function made(list: Part[]): THREE.BufferGeometry {
  const parts = list.map(([g, c]) => [g.index ? g.toNonIndexed() : g, c] as const), n = parts.reduce((a, [g]) => a + g.getAttribute('position').count, 0), out = new THREE.BufferGeometry();
  const all = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), color: new Float32Array(n * 3) };
  let at = 0;
  for (const [g, c] of parts) {
    for (const k of ['position', 'normal'] as const) all[k].set(g.getAttribute(k).array as Float32Array, at * 3);
    const m = g.getAttribute('position').count;
    for (let i = 0; i < m; i++) all.color.set(c, (at + i) * 3);
    at += m;
  }
  for (const k of ['position', 'normal', 'color'] as const) out.setAttribute(k, new THREE.BufferAttribute(all[k], 3));
  return out;
}

const WOOD: RGB = [0.078, 0.046, 0.026], PALE: RGB = [0.185, 0.125, 0.07], IRON: RGB = [0.035, 0.032, 0.03], CLAY: RGB = [0.27, 0.115, 0.058], CLOTH: RGB = [0.27, 0.2, 0.12], WICKER: RGB = [0.165, 0.098, 0.042], GRAPE: RGB = [0.024, 0.008, 0.03], STRAW: RGB = [0.37, 0.255, 0.095], MUST: RGB = [0.07, 0.012, 0.03], STONE: RGB = [0.22, 0.195, 0.16], WAX: RGB = [0.02, 0.012, 0.009];
/** A round bar from one place to another. */
function bar(a: XYZ, b: XYZ, r0: number, r1 = r0, n = 7) {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), L = d.length(), mid = p.add(q).multiplyScalar(0.5);
  return new THREE.CylinderGeometry(r1, r0, L, n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(mid.x, mid.y, mid.z);
}
const lathe = (p: [number, number][], n: number) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n);
/** A curved blade, pointed at its end, in the plane of x and y. */
function blade(r: number, from: number, to: number, wide: number, n = 9) {
  const s = new THREE.Shape(), at = (k: number, w: number): [number, number] => [Math.cos(k) * (r + w), Math.sin(k) * (r + w)], turn = (i: number) => from + ((to - from) * i) / n;
  for (let i = 0; i <= n; i++) if (i) s.lineTo(...at(turn(i), 0)); else s.moveTo(...at(from, 0));
  for (let i = n; i >= 0; i--) s.lineTo(...at(turn(i), -wide * (1 - (i / n) ** 3)));
  return new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false });
}
/** An amphora for wine, 0.92 m from foot to lip, lying along z with its mouth ahead. */
function amphora() {
  const body = lathe([[0.001, 0], [0.026, 0.01], [0.03, 0.09], [0.07, 0.17], [0.125, 0.32], [0.138, 0.46], [0.125, 0.58], [0.062, 0.66], [0.045, 0.72], [0.045, 0.88], [0.062, 0.89], [0.062, 0.92], [0.04, 0.92]], 14);
  return made([[body, CLAY], ...[-1, 1].map((s): Part => [bar([s * 0.05, 0.86, 0], [s * 0.115, 0.6, 0], 0.013), CLAY])]).rotateX(Math.PI / 2).translate(0, 0, -0.46);
}
/** A basket as large as a man carries, wide at the top; heaped with grapes, or half full. */
function basket(full: boolean) {
  const n = full ? 34 : 15, heap = Array.from({ length: n }, (_, i): Part => { const a = i * 2.4, r = 0.165 * Math.sqrt((i + 0.5) / n); return [new THREE.IcosahedronGeometry(0.036, 0).translate(Math.cos(a) * r, (full ? 0.36 : 0.2) + 0.05 * (1 - (r / 0.17) ** 2), Math.sin(a) * r), GRAPE]; });
  return made([[lathe([[0.001, 0.012], [0.125, 0.012], [0.135, 0], [0.205, 0.35], [0.212, 0.36], [0.2, 0.36], [0.13, 0.03], [0.001, 0.03]], 16), WICKER], [new THREE.TorusGeometry(0.207, 0.012, 5, 18).rotateX(Math.PI / 2).translate(0, 0.355, 0), WICKER], ...heap]);
}
/** A rowing boat 5.2 m long, its bow towards z: planks, three benches, a pin for each oar. The water is at height 0. */
function skiff() {
  const S = 16, K = 5, pos: number[] = [], L = 5.2, B = 0.74, D = 0.62;
  const at = (i: number, k: number, side: number, inn: number): XYZ => {
    const t = -1 + (2 * i) / S, q = k / K, w = Math.max(0, B * Math.max(0.02, 1 - Math.abs(t) ** 2.3) ** 0.7 - inn), keel = -0.2 + 0.3 * t ** 4 + inn, rail = -0.2 + D * (1 + 0.42 * t * t);
    return [side * w * Math.sin((Math.min(1, 0.1 + q) * Math.PI) / 2) * (k ? 1 : 0.06), keel + (rail - keel) * q ** 1.4, (t * L) / 2];
  };
  for (const inn of [0, 0.035]) for (const side of [-1, 1]) for (let i = 0; i < S; i++) for (let k = 0; k < K; k++) { const [a, b, c, d] = [at(i, k, side, inn), at(i + 1, k, side, inn), at(i + 1, k + 1, side, inn), at(i, k + 1, side, inn)]; pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const hull = new THREE.BufferGeometry(), parts: Part[] = [[hull, WOOD]];
  hull.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  hull.computeVertexNormals();
  for (const z of [-1.35, -0.2, 1.3]) parts.push([new THREE.BoxGeometry(1.24 - Math.abs(z) * 0.14, 0.035, 0.24).translate(0, 0.24, z), PALE]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < S; i++) parts.push([bar(at(i, K, s, 0.015), at(i + 1, K, s, 0.015), 0.03, 0.03, 5), PALE]);
    parts.push([bar([s * 0.72, 0.4, 0.42], [s * 0.74, 0.56, 0.42], 0.018), PALE]);
  }
  return made(parts);
}
/** The yoke across both necks, the beam back to the share, the handle: an ard, which scores the ground and turns nothing over. Its place
 * is the yoke's, `YOKE` above the ground. */
const ard = () => made([[bar([-0.82, 0.03, 0], [0.82, 0.03, 0], 0.04, 0.04, 9), WOOD], ...[-1, 1].flatMap((s) => [-0.16, 0.16].map((o): Part => [bar([s * APART + o, 0.02, 0], [s * APART + o * 0.75, -0.44, 0.02], 0.014), PALE])),
  [bar([0, -0.02, 0.12], [0, -0.42, -1.45], 0.032, 0.04), WOOD], [bar([0, -0.42, -1.45], [0, -0.98, -2.42], 0.04, 0.05), WOOD], [bar([0, 0.02 - YOKE, -2.2], [0, 0.1 - YOKE, -3], 0.03, 0.055), WOOD], [new THREE.ConeGeometry(0.06, 0.34, 6).rotateX(Math.PI / 2).scale(1.3, 0.5, 1).translate(0, -YOKE, -2.12), IRON],
  [bar([0, 0.08 - YOKE, -2.95], [0, -0.3, -3.3], 0.03, 0.022), WOOD], [bar([-0.12, -0.3, -3.3], [0.12, -0.3, -3.3], 0.017), PALE]]);
/** Grapes under the treaders' feet, 2.5 m by 2, on the treading floor of a farm, with a low kerb round them. */
const vat = () => made([...[[0, 1.03, 2.62, 0.1], [0, -1.03, 2.62, 0.1], [1.26, 0, 0.1, 1.96], [-1.26, 0, 0.1, 1.96]].map(([x, z, w, d]): Part => [new THREE.BoxGeometry(w, 0.13, d).translate(x, 0.065, z), STONE]), [new THREE.BoxGeometry(2.44, 0.02, 1.98).translate(0, 0.045, 0), MUST],
  ...Array.from({ length: 260 }, (_, i): Part => [new THREE.IcosahedronGeometry(0.036, 0).translate((((i * 0.56984) % 1) - 0.5) * 2.36, 0.055 + 0.02 * ((i * 0.37) % 1), (((i * 0.754878) % 1) - 0.5) * 1.9), GRAPE])]);

/** A piece of cloth laid over something: `over` gives its height and its colour at a place on it (-1 to 1 across, 0 to 1 along). */
function draped(wide: number, long: number, n: number, m: number, over: (u: number, v: number) => [XYZ, RGB]) {
  const g = new THREE.PlaneGeometry(wide, long, n, m), p = g.getAttribute('position'), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const [q, c] = over((i % (n + 1)) / n * 2 - 1, Math.floor(i / (n + 1)) / m); p.setXYZ(i, ...q); col.set(c, i * 3); }
  // (Seen from above, whichever way it was laid.)
  const ix = g.getIndex()!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
  g.computeVertexNormals();
  if (g.getAttribute('normal').getY(Math.floor(p.count / 2)) < 0) { for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } g.computeVertexNormals(); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}
/** Who wears a long dress. */
const LONG = new Set(['woman', 'matron', 'veiled']);
const RUG: RGB = [0.3, 0.235, 0.16], BAND: RGB = [0.2, 0.05, 0.035];
/** A light woollen blanket over someone asleep, from the waist to past the feet: their middle is at 0, their feet towards z. Its
 * height is for a tunic, about 1 for `put`'s scale; a long dress needs more. */
const cover = () => draped(1, 1.14, 26, 28, (u, v) => {
  const z = -0.08 + 1.14 * v, x = 0.5 * u, a = Math.abs(u), bump = (at: number, w: number) => Math.exp(-(((z - at) / w) ** 2));
  const high = 0.255 + 0.045 * bump(0.42, 0.17) * (u < 0 ? 1.3 : 0.5) + 0.05 * bump(0.9, 0.12) + 0.035 * bump(-0.04, 0.12) - 0.035 * bump(0.68, 0.14), side = Math.min(1, a / 0.82), end = v > 0.93 ? Math.sqrt(Math.max(0, 1 - ((v - 0.93) / 0.07) ** 2)) : 1;
  // (Over the sides of the bed, or on to the floor beside a mat.)
  const over = Math.max(0, a - 0.82) / 0.18, y = high * Math.sqrt(Math.max(0, 1 - side ** 3.2)) * end - 0.075 * over + 0.012;
  return [[x, y + 0.007 * Math.sin(z * 21 + u * 5) * (1 - a) + 0.005 * Math.sin(u * 15 + z * 7), z], (v > 0.05 && v < 0.11) || (v > 0.15 && v < 0.18) || (v > 0.84 && v < 0.9) ? BAND : RUG];
});
/** What is being mended, over the knees of someone on a low stool. */
const mending = () => draped(0.46, 0.62, 12, 14, (u, v) => {
  const z = 0.1 + Math.min(0.44, v * 0.62) + Math.max(0, v * 0.62 - 0.44) * 0.12, down = Math.max(0, v * 0.62 - 0.44);
  return [[0.25 * u, 0.575 - 0.05 * Math.abs(u) ** 3 - 0.02 * v - down * 1.1 + 0.007 * Math.sin(u * 9 + v * 6) + 0.006 * Math.sin(v * 19), z + 0.006 * Math.sin(u * 13)], v > 0.9 ? BAND : [0.36, 0.33, 0.27]];
});

export const SHAPES: Record<Thing, () => THREE.BufferGeometry> = {
  // (Along y from the upper hand down to the blade, which points to z.)
  hoe: () => made([[bar([0, -0.18, 0], [0, 1.24, 0], 0.015, 0.018), PALE], [new THREE.BoxGeometry(0.15, 0.018, 0.2).rotateX(0.24).translate(0, 1.2, 0.11), IRON], [new THREE.CylinderGeometry(0.028, 0.028, 0.07, 8).translate(0, 1.22, 0), IRON]]),
  // (In the hand's own frame: the handle along z.)
  sickle: () => made([[bar([0, 0, -0.05], [0, 0, 0.09], 0.014), WOOD], [blade(0.15, -1.45, 1.6, 0.03).rotateX(Math.PI / 2).translate(0, 0, 0.24), IRON]]),
  knife: () => made([[bar([0, 0, -0.05], [0, 0, 0.08], 0.013), WOOD], [new THREE.BoxGeometry(0.006, 0.045, 0.12).translate(0, 0, 0.135), IRON], [blade(0.045, -1.5, 1.2, 0.022, 6).rotateY(-Math.PI / 2).translate(0, -0.03, 0.2), IRON]]),
  staff: () => made([[bar([0, 0, 0], [0.01, 1.42, 0], 0.016, 0.014), WOOD], [new THREE.TorusGeometry(0.075, 0.013, 6, 12, Math.PI * 1.15).translate(0.085, 1.42, 0), WOOD]]),
  rod: () => made([[bar([0, 0, -0.2], [0, 0.55, 1.45], 0.011, 0.004), PALE]]),
  tablet: () => made([[new THREE.BoxGeometry(0.15, 0.014, 0.2), WOOD], [new THREE.BoxGeometry(0.12, 0.016, 0.17), WAX]]),
  amphora, ard, vat, boat: skiff, grapes: () => basket(true), basket: () => basket(false),
  sack: () => made([[new THREE.SphereGeometry(1, 14, 10).scale(0.19, 0.165, 0.42), CLOTH], [new THREE.SphereGeometry(1, 8, 6).scale(0.07, 0.06, 0.09).translate(0, 0.02, 0.43), CLOTH]]),
  sheaf: () => made([[lathe([[0.001, -0.5], [0.13, -0.48], [0.075, 0.02], [0.17, 0.44], [0.12, 0.56], [0.001, 0.52]], 11).rotateX(Math.PI / 2), STRAW], [new THREE.TorusGeometry(0.082, 0.014, 5, 12).translate(0, 0, 0.02), PALE]]),
  stool: () => made([[new THREE.BoxGeometry(0.42, 0.05, 0.3).translate(0, 0.375, 0), PALE], ...[[-0.16, -0.1], [0.16, -0.1], [-0.16, 0.1], [0.16, 0.1]].map(([x, z]): Part => [bar([x * 1.1, 0, z * 1.1], [x * 0.9, 0.36, z * 0.9], 0.02), WOOD])]),
  // A stick with a bundle of twigs, 1.3 m long, standing on its end; a clay water jug, as those from the fountains carry (crowd.ts).
  broom: () => made([[new THREE.CylinderGeometry(0.012, 0.012, 1.1, 6).translate(0, 0.75, 0), PALE], [new THREE.CylinderGeometry(0.02, 0.085, 0.34, 9).translate(0, 0.17, 0), STRAW]]),
  jug: () => made([[lathe([[0.001, 0], [0.055, 0], [0.1, 0.07], [0.125, 0.15], [0.11, 0.22], [0.06, 0.28], [0.045, 0.31], [0.058, 0.36], [0.062, 0.37], [0.05, 0.365], [0.036, 0.31]], 18), CLAY], [new THREE.TorusGeometry(0.062, 0.011, 6, 12, Math.PI * 1.05).rotateZ(-Math.PI / 2).translate(0.075, 0.27, 0), CLAY]]),
  cover, mending,
  // A piece of bread, in the hand's own frame.
  crust: () => made([[new THREE.IcosahedronGeometry(1, 2).scale(0.036, 0.024, 0.05).translate(0, -0.1, 0.035), [0.24, 0.135, 0.06]]]),
  // A sack of straw to sleep on, a metre long along z (stretched to its length), and what is rolled up at its head.
  mat: () => made([[new RoundedBoxGeometry(0.68, 0.09, 1, 3, 0.04).translate(0, 0.045, 0), CLOTH], [new THREE.CylinderGeometry(0.065, 0.065, 0.5, 10).rotateZ(Math.PI / 2).scale(1, 0.75, 0.55).translate(0, 0.12, -0.42), PALE]]),
  // (A metre long, along z, stretched to its length: cleats across it to keep the foot from slipping.)
  plank: () => made([[new THREE.BoxGeometry(0.48, 0.05, 1).translate(0, -0.025, 0), PALE], ...[-0.4, -0.2, 0, 0.2, 0.4].map((z): Part => [new THREE.BoxGeometry(0.44, 0.025, 0.018).translate(0, 0.012, z), WOOD])]),
  oar: () => made([[bar([-0.62, 0, 0], [1.75, 0, 0], 0.02, 0.022), PALE], [new THREE.BoxGeometry(0.62, 0.02, 0.13).translate(1.98, 0, 0), PALE]]),
};

const tip = new THREE.Matrix4();
/** Where something carried over the right shoulder is, the hand up to steady it. */
export function onShoulder(folk: Folk, w: Who, burden: Burden, m: THREE.Matrix4): THREE.Matrix4 {
  const s = Math.sin(w.yaw), co = Math.cos(w.yaw), [sx, sy, sz] = folk.shoulders[w.kind], bob = 0.012 * Math.cos(w.at * Math.PI * 4), upright = burden === 'grapes', up = upright ? 0.045 : burden === 'sack' ? 0.18 : 0.17, l = sx + (upright ? -0.05 : 0.02), f = sz + (upright ? 0 : 0.05);
  return m.makeRotationY(w.yaw).multiply(tip.makeRotationX(burden === 'amphora' ? -0.22 : burden === 'sheaf' ? -0.12 : 0)).setPosition(w.x + (co * l + s * f) * w.scale, w.y + (sy + up + bob) * w.scale, w.z + (-s * l + co * f) * w.scale);
}

export class Tools {
  private readonly all = {} as Record<Thing, THREE.InstancedMesh>;
  private readonly m = new THREE.Matrix4(); private readonly k = new THREE.Matrix4(); private readonly base = new THREE.Matrix4();
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly c = new THREE.Vector3(); private readonly d = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion(); private readonly euler = new THREE.Euler();
  constructor(view: City3DView, private readonly folk: Folk) {
    const town = view.townLight!;
    for (const name of Object.keys(ROOM) as Thing[]) {
      const m = new MeshStandardNodeMaterial({ vertexColors: true, roughness: name === 'sickle' || name === 'knife' ? 0.5 : 0.86, side: THREE.DoubleSide });
      lightUp(m, town.groundSky('then'), town.bounced('then', false));
      const o = new THREE.InstancedMesh(SHAPES[name](), m, ROOM[name]);
      o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; o.visible = false;
      o.layers.set(THEN + PEOPLE);
      view.scene.add(o);
      this.all[name] = o;
    }
  }
  begin() { for (const o of Object.values(this.all)) o.count = 0; }
  end() { for (const o of Object.values(this.all)) { o.visible = o.count > 0; if (o.count) o.instanceMatrix.needsUpdate = true; } }
  private put(name: Thing, m: THREE.Matrix4) { const o = this.all[name]; if (o.count < o.instanceMatrix.count) o.setMatrixAt(o.count++, m); }

  /** What somebody has on their shoulder, in their hands, beside them. */
  of(w: Who, h: Hand, laden: boolean, clip: string, act?: Act) {
    const { m, k, a, b, c, d } = this, s = Math.sin(w.yaw), co = Math.cos(w.yaw);
    const load = h.day ? act?.burden : h.burden, tool = h.day ? act?.tool : h.tool;
    if (laden && load) { this.put(load, load === 'jug' ? this.jug(w) : onShoulder(this.folk, w, load, m)); return; }
    if (h.basket) this.put('basket', m.makeRotationY(w.yaw).setPosition(w.x - co * 0.52 + s * 0.2, w.y, w.z + s * 0.52 + co * 0.2));
    if (h.day) {
      // Indoors: a blanket over whoever is asleep, what is being mended on the lap, bread in the hand.
      if (clip === 'lie') { this.put('cover', m.makeRotationY(w.yaw).scale(c.set(w.scale, w.scale * (LONG.has(h.kind) ? 1.42 : h.kind === 'girl' ? 1.06 : 1.2), w.scale)).setPosition(w.x, w.y, w.z)); return; }
      if (w.lod < 2 && clip === 'mend') { this.put('mending', m.makeRotationY(w.yaw).scale(c.setScalar(w.scale)).setPosition(w.x, w.y, w.z)); return; }
      if (w.lod < 1 && clip === 'eat') { this.folk.bone(w, 'hand_r', m); this.put('crust', m); return; }
    }
    if (!tool || w.lod > 1) return;
    if (tool === 'broom') {
      // From between the hands to the floor before them, from side to side with them.
      if (clip !== 'sweep') return;
      const r = w.scale * (this.folk.shoulders[w.kind][1] / 1.4), side = Math.sin(w.at * Math.PI * 2), at = (l: number, u: number, f: number, v: THREE.Vector3) => v.set(w.x + (co * l + s * f) * r, w.y + u * r, w.z + (-s * l + co * f) * r);
      at(0.34 * side, 0.02, 0.78, a); at(-0.1 + 0.05 * side, 1.08, 0.3, b).sub(a).normalize();
      this.put('broom', m.compose(a, this.turn.setFromUnitVectors(UP, b), c.set(1, 1, 1)));
      return;
    }
    if (tool === 'hoe') {
      // From the right hand through the left one, its blade towards the ground.
      this.folk.bone(w, 'hand_r', m); a.set(0, -0.085, 0.02).applyMatrix4(m);
      this.folk.bone(w, 'hand_l', m); b.set(0, -0.085, 0.02).applyMatrix4(m);
      b.sub(a).normalize(); c.copy(DOWN).addScaledVector(b, -DOWN.dot(b)).normalize(); d.crossVectors(b, c);
      this.put('hoe', m.makeBasis(d, b, c).setPosition(a));
      return;
    }
    if (h.tool === 'staff') { this.folk.bone(w, 'hand_r', m); a.set(0, -0.085, 0.03).applyMatrix4(m); this.put('staff', m.makeRotationY(w.yaw + 0.4).setPosition(a.x, w.y, a.z)); return; }
    this.folk.bone(w, tool === 'rod' || tool === 'tablet' ? 'hand_l' : 'hand_r', m);
    if (tool === 'tablet') m.multiply(k.makeRotationX(Math.PI / 2).setPosition(-0.03, -0.12, 0.05)); else m.multiply(k.makeTranslation(0, -0.085, 0.02));
    this.put(tool, m);
  }
  /** A water jug on the shoulder, against the palm of the hand. */
  private jug(w: Who): THREE.Matrix4 {
    const { m, a } = this, s = Math.sin(w.yaw), co = Math.cos(w.yaw), high = this.folk.shoulders[w.kind][1], size = 0.25 + (0.75 * high * w.scale) / 1.341, l = 0.112 * size, back = -0.089 * size;
    this.folk.bone(w, 'hand_r', m); a.set(0, -0.09, 0).applyMatrix4(m);
    a.x += co * l + s * back; a.z += -s * l + co * back; a.y = Math.max(w.y + (high + 0.05) * w.scale, a.y - 0.14 * size);
    return m.makeRotationY(w.yaw).multiply(this.k.makeRotationZ(0.1)).scale(this.b.setScalar(size)).setPosition(a);
  }
  stool(w: Who) { this.put('stool', this.m.makeRotationY(w.yaw).setPosition(w.x, w.y, w.z)); }

  prop(p: Prop) {
    const { m, a, b, c, d } = this;
    a.set(p.a[0], p.ha, p.a[1]); b.set(p.b[0], p.hb, p.b[1]);
    if (p.what === 'vat') { this.put('vat', m.makeRotationY(Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2).setPosition((a.x + b.x) / 2, p.ha, (a.z + b.z) / 2)); return; }
    const L = d.copy(b).sub(a).length();
    // (A stool looks from a to b; a mat lies from the head, a, to the feet.)
    if (p.what === 'stool' || p.what === 'mat') { m.makeRotationY(Math.atan2(d.x, d.z)); if (p.what === 'stool') m.setPosition(a); else m.scale(c.set(1, 1, L)).setPosition((a.x + b.x) / 2, p.ha, (a.z + b.z) / 2); this.put(p.what, m); return; }
    this.turn.setFromRotationMatrix(this.k.lookAt(d.normalize(), c.set(0, 0, 0), UP));
    this.put('plank', m.compose(a.add(b).multiplyScalar(0.5), this.turn, c.set(1, 1, L + 0.12)));
  }

  /** The plough, from the yoke to where the share cuts: tipped as the ground lies. */
  plough(yoke: { x: number; z: number }, share: { x: number; z: number }, land: (x: number, z: number) => number) {
    const y0 = land(yoke.x, yoke.z), y1 = land(share.x, share.z), dx = yoke.x - share.x, dz = yoke.z - share.z, L = Math.hypot(dx, dz) || 1;
    this.put('ard', this.m.makeRotationY(Math.atan2(dx, dz)).multiply(this.k.makeRotationX(-Math.atan2(y0 - y1, L))).setPosition(yoke.x, y0 + YOKE, yoke.z));
  }

  /** Where a boat is, which way it goes, and how far through a stroke its oars are. */
  boat(o: Boat, t: number) {
    const n = o.round.length, len = (i: number) => { const a = o.round[i % n], b = o.round[(i + 1) % n]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
    let whole = 0;
    for (let i = 0; i < n; i++) whole += len(i);
    let s = (((t * o.speed + o.phase) % whole) + whole) % whole, i = 0;
    while (i < n - 1 && s > len(i)) { s -= len(i); i++; }
    const f = Math.min(1, s / len(i)), at = (j: number) => { const a = o.round[j % n], b = o.round[(j + 1) % n]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }, [x, z] = at(i), [x1, z1] = at(i + 1);
    return { x, z, y: (o.y ?? SEA.then) + 0.03 * Math.sin(t * 1.1 + o.id), yaw: Math.atan2(x1 - x, z1 - z), stroke: (((t / 2.7 + o.id * 0.37) % 1) + 1) % 1 };
  }
  launch(o: Boat, t: number) {
    const { m, k, base, euler } = this, q = this.boat(o, t);
    base.makeRotationFromEuler(euler.set(0.012 * Math.sin(t * 1.3), q.yaw, 0.02 * Math.sin(t * 0.9 + 1), 'YXZ')).setPosition(q.x, q.y, q.z);
    this.put('boat', base);
    // The oars on their pins: dipped and drawn as he leans back, lifted and carried back again.
    const p = q.stroke * Math.PI * 2, pull = 0.5 - 0.5 * Math.cos(p), dip = Math.sin(p);
    for (const side of [-1, 1]) this.put('oar', m.copy(base).multiply(k.makeTranslation(side * 0.74, 0.55, 0.42)).multiply(k.makeRotationY((side < 0 ? Math.PI : 0) + side * (0.55 - 1.05 * pull))).multiply(k.makeRotationZ(-0.17 - 0.1 * dip)));
  }
}
