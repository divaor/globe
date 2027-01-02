// The houses, the yards' walls and the crops of Tenochtitlan (Phase 7, step 2, docs/pompeii-3d-plan.md): a hundred and fifty thousand
// pieces, each a place, a size and a kind (scripts/data/city3d/tenochtitlan/homes.mjs), drawn from a few shapes stretched to fit. Near
// the eye each is a shape with its door, its beams and its eaves; further off a plain one with these painted on.
import * as THREE from 'three';
import { renderGroup, uniform } from 'three/tsl';
import type { MeshStandardNodeMaterial } from 'three/webgpu';
import { cropMaterial, homeMaterial } from './homes-look';
import { IS, ROOF, bath, bin, hall, hut, plain, room } from './homes-shapes';
import type { Scans } from './scans';
import type { TownLight } from './townlight';

/** What city.json says of the file: its name, how many pieces of each list, and for every tile its middle (x, y) and how many of each. */
export interface HomesIdx { bin: string; n: [number, number, number]; tiles: [number, number, number, number, number][] }

/** How far off the yards' walls and small things are drawn (m): on the full tier and on the light one. */
const SMALL_TO = { full: 1500, light: 800 };
const TILE = 400;
/** How far off a house is drawn with all there is to it (m), and how many of a shape there is room for. */
const NEAR = { full: 120, light: 70 }, ROOM = 260;
/** Further off than this nothing small and no crop throws a shadow (m). */
const SHADE_TO = 650;
/** The cards (texts.mjs) of what stands there, numbered as IS has it, and of the crops. */
const BUILT = ['adobe', 'lime', 'lord', 'hut', 'wall', 'wall', 'bath', 'bin'], GROWN = ['maize', 'amaranth', 'beans', 'flowers', 'chillies', 'greens'];
/** From higher up than this the whole city is drawn in one go: nearly all of it is in the picture, and two hundred draws are saved (m). */
const HIGH = 380;
/** The eye moves this far before the nearest are picked again (m). */
const AGAIN = 2;

/** One shape, for the pieces near enough. */
class Close {
  readonly mesh: THREE.Mesh;
  private readonly g = new THREE.InstancedBufferGeometry();
  private readonly lists: THREE.InstancedBufferAttribute[];
  private n = 0;
  constructor(shape: THREE.BufferGeometry, material: THREE.Material, layer: number) {
    for (const a of SHAPE) this.g.setAttribute(a, shape.getAttribute(a));
    this.g.setIndex(shape.index);
    this.lists = EACH.map((a) => { const l = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4); l.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute(a, l); return l; });
    this.g.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.g, material);
    this.mesh.layers.set(layer);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }
  start() { this.n = 0; }
  get full() { return this.n >= ROOM; }
  add(h: Homes, i: number) { this.lists.forEach((l, k) => { (l.array as Float32Array).set(h[EACH[k]].subarray(i * 4, i * 4 + 4), this.n * 4); }); this.n++; }
  end() {
    this.g.instanceCount = this.n; this.mesh.visible = this.n > 0;
    for (const l of this.lists) { l.clearUpdateRanges(); l.addUpdateRange(0, this.n * 4); l.needsUpdate = true; }
  }
}
const SHAPE = ['position', 'normal', 'frac', 'off', 'part'], EACH = ['spot', 'size', 'look'] as const;

interface Tile { x: number; z: number; /** of each list: from which piece, and how many */ from: [number, number, number]; n: [number, number, number]; houses: THREE.Mesh | null; small: THREE.Mesh | null; crops: THREE.Mesh | null }

export class Homes {
  readonly objects: THREE.Mesh[] = [];
  readonly tiles: Tile[] = [];
  readonly n: number;
  /** Of every piece: foot and turn; width, height, depth and the roof's slope; kind, seed, one thing more and the eaves. */
  readonly spot: Float32Array; readonly size: Float32Array; readonly look: Float32Array;
  readonly u = { eye: uniform(new THREE.Vector3(NaN, 0, 0)).setGroup(renderGroup), near: uniform(0).setGroup(renderGroup), /** how far from the eye the crops are grown plants (beds.ts) */ beds: uniform(0).setGroup(renderGroup), /** where that was last worked out from */ bedsAt: uniform(new THREE.Vector3(NaN, 0, 0)).setGroup(renderGroup), sun: uniform(new THREE.Vector3(0, 1, 0)).setGroup(renderGroup) };

  private readonly close: Close[];
  private readonly whole: THREE.Mesh[];
  private readonly picked = new THREE.Vector3(NaN, 0, 0);
  /** For the tests: how many are drawn with all there is to them. */
  readonly info = { near: 0 };

  constructor(file: ArrayBuffer, idx: HomesIdx, scans: Scans, town: TownLight, layer: number) {
    const N = (this.n = idx.n[0] + idx.n[1] + idx.n[2]);
    if (file.byteLength !== N * 17) throw new Error('not the houses’ file');
    const w = new Int16Array(file, 0, N * 7), b = new Uint8Array(file, N * 14, N * 3);
    this.spot = new Float32Array(N * 4); this.size = new Float32Array(N * 4); this.look = new Float32Array(N * 4);
    let at = 0;
    const starts: [number, number, number][] = idx.tiles.map(() => [0, 0, 0]);
    for (let l = 0; l < 3; l++) idx.tiles.forEach(([x, y, ...n], t) => {
      starts[t][l] = at;
      for (const end = at + n[l]; at < end; at++) {
        const i = at, kind = b[i] + (l === 1 ? IS.wall : 0), [steep, eaves] = (l < 2 && ROOF[kind]) || [0, 0];
        this.spot.set([x + w[i] / 100, w[2 * N + i] / 100, -y + w[N + i] / 100, (w[6 * N + i] / 32768) * Math.PI], i * 4);
        this.size.set([w[3 * N + i] / 100, w[5 * N + i] / 100, w[4 * N + i] / 100, steep], i * 4);
        this.look.set([kind, b[N + i] / 255, b[2 * N + i], eaves], i * 4);
      }
    });
    const shape = plain(), built = homeMaterial(scans, town, this.u, false) as MeshStandardNodeMaterial, grown = cropMaterial(scans, town, this.u) as THREE.Material;
    idx.tiles.forEach(([x, y, ...n], t) => {
      const tile: Tile = { x, z: -y, from: starts[t], n: n as [number, number, number], houses: null, small: null, crops: null };
      for (let l = 0; l < 3; l++) if (n[l]) {
        const m = new THREE.Mesh(this.some(shape, starts[t][l], n[l], x, -y), l === 2 ? grown : built);
        m.layers.set(layer);
        m.castShadow = m.receiveShadow = true;
        m.matrixAutoUpdate = false;
        if (l === 0) tile.houses = m; else if (l === 1) tile.small = m; else tile.crops = m;
        this.objects.push(m);
      }
      this.tiles.push(tile);
    });
    // All the houses, and all the crops.
    const first = [0, idx.n[0] + idx.n[1]];
    this.whole = [0, 2].map((l, k) => {
      const g = this.some(shape, first[k], idx.n[l], 0, 0), m = new THREE.Mesh(g, l ? grown : built);
      g.boundingSphere!.radius = 1e5;
      m.layers.set(layer); m.receiveShadow = true; m.castShadow = !l; m.matrixAutoUpdate = false; m.visible = false;
      this.objects.push(m);
      return m;
    });
    // The near ones: six houses, two halls, four huts, a bath, a bin.
    const whole = homeMaterial(scans, town, this.u, true) as THREE.Material;
    this.close = [room(-1, 0), room(1, 0), room(-1, 1), room(1, 1), room(-1, 2), room(1, 2), hall(true), hall(false), hut(-1, 0), hut(1, 0), hut(-1, 1), hut(1, 1), bath(), bin()].map((g) => new Close(g, whole, layer));
    this.objects.push(...this.close.map((c) => c.mesh));
  }
  /** Which shape a piece has near by (walls are the same at any distance). */
  private shapeOf(i: number) {
    const kind = this.look[i * 4], seed = this.look[i * 4 + 1], right = (seed * 13.7) % 1 < 0.5 ? 0 : 1, more = (seed * 29.3) % 1;
    return kind <= IS.lime ? Math.floor(more * 3) * 2 + right : kind === IS.lord ? (this.look[i * 4 + 2] ? 7 : 6) : kind === IS.hut ? 8 + (more < 0.5 ? 0 : 2) + right : kind === IS.bath ? 12 : kind === IS.bin ? 13 : -1;
  }

  /** A shape for some of the pieces, one after another in the file. */
  private some(shape: THREE.BufferGeometry, from: number, n: number, x: number, z: number) {
    const g = new THREE.InstancedBufferGeometry();
    for (const a of SHAPE) g.setAttribute(a, shape.getAttribute(a));
    g.setIndex(shape.index);
    for (const a of EACH) g.setAttribute(a, new THREE.InstancedBufferAttribute(this[a].subarray(from * 4, (from + n) * 4), 4));
    g.instanceCount = n;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, 4, z), TILE * 0.75);
    return g;
  }

  /** Each frame, before drawing. */
  update(eye: THREE.Vector3, sun: THREE.Vector3, light: boolean) {
    this.u.sun.value.copy(sun);
    if (eye.distanceTo(this.picked) < AGAIN && this.u.near.value === (light ? NEAR.light : NEAR.full)) return;
    this.picked.copy(eye); this.u.eye.value.copy(eye);
    const to = light ? SMALL_TO.light : SMALL_TO.full, near = (this.u.near.value = light ? NEAR.light : NEAR.full), { spot } = this;
    for (const c of this.close) c.start();
    const high = eye.y > HIGH;
    for (const m of this.whole) m.visible = high;
    this.info.near = 0;
    for (const t of this.tiles) {
      const off = Math.hypot(Math.max(0, Math.abs(eye.x - t.x) - TILE / 2), eye.y, Math.max(0, Math.abs(eye.z - t.z) - TILE / 2));
      if (t.small) { t.small.visible = off < to; t.small.castShadow = off < SHADE_TO; }
      if (t.houses) t.houses.visible = !high;
      if (t.crops) { t.crops.visible = !high; t.crops.castShadow = off < SHADE_TO; }
      if (off < near) for (const l of [0, 1]) for (let i = t.from[l], end = i + t.n[l]; i < end; i++) {
        const dx = spot[i * 4] - eye.x, dz = spot[i * 4 + 2] - eye.z;
        if (Math.abs(dx) > near || Math.abs(dz) > near || Math.hypot(dx, spot[i * 4 + 1] - eye.y, dz) >= near) continue;
        const k = this.shapeOf(i);
        if (k >= 0 && !this.close[k].full) { this.close[k].add(this, i); this.info.near++; }
      }
    }
    for (const c of this.close) c.end();
  }

  /** The first piece a ray meets before `far`: its card, where it is, and how far off. */
  hit(ray: THREE.Ray, far: number): { card: string; at: THREE.Vector3; d: number } | null {
    const { origin: o, direction: v } = ray, { spot, size, look } = this;
    let best = far, which = -1, list = 0;
    // (A piece as a box standing on its foot, turned with it; a roof's slopes count as half their height.)
    const box = new THREE.Box3(), p = new THREE.Vector3();
    for (const t of this.tiles) {
      box.min.set(t.x - TILE / 2 - 20, -3, t.z - TILE / 2 - 20); box.max.set(t.x + TILE / 2 + 20, 14, t.z + TILE / 2 + 20);
      if (!box.containsPoint(o) && (!ray.intersectBox(box, p) || p.distanceTo(o) > best)) continue;
      for (let l = 0; l < 3; l++) if (l !== 1 || t.small?.visible) for (let i = t.from[l], end = i + t.n[l]; i < end; i++) {
        const k = i * 4, dx = o.x - spot[k], dy = o.y - spot[k + 1], dz = o.z - spot[k + 2], r = (size[k] + size[k + 2]) / 2 + 1, along = -(dx * v.x + dy * v.y + dz * v.z);
        if (along < -r - 4 || along > best + r + 4 || dx * dx + dy * dy + dz * dz - along * along > (r + 5) ** 2) continue;
        const c = Math.cos(spot[k + 3]), s = Math.sin(spot[k + 3]), O = [dx * c - dz * s, dy, dz * c + dx * s], D = [v.x * c - v.z * s, v.y, v.z * c + v.x * s], lo = [-size[k] / 2, 0, -size[k + 2] / 2], hi = [size[k] / 2, size[k + 1] + (size[k + 3] * size[k + 2]) / 2, size[k + 2] / 2];
        let a = 0, b = best;
        for (let e = 0; e < 3 && a <= b; e++) {
          if (Math.abs(D[e]) < 1e-9) { if (O[e] < lo[e] || O[e] > hi[e]) a = Infinity; continue; }
          const q = (lo[e] - O[e]) / D[e], w = (hi[e] - O[e]) / D[e];
          a = Math.max(a, Math.min(q, w)); b = Math.min(b, Math.max(q, w));
        }
        if (a <= b && a < best) { best = a; which = i; list = l; }
      }
    }
    return which < 0 ? null : { card: `piece-${(list === 2 ? GROWN : BUILT)[look[which * 4]]}`, at: ray.at(best, new THREE.Vector3()), d: best };
  }

  dispose() { for (const m of this.objects) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}
