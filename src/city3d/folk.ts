// The people of the 3D cities (Phase 3, docs/pompeii-3d-plan.md): bodies and clothes made in Blender
// (scripts/data/city3d/townsfolk.py), each in three versions, near, middle and far, moved by the graphics card
// (gait.ts, folk-look.ts). A `Folk` holds everyone of one time; each frame it draws those in view, each in the version its
// distance asks for, one drawing for each kind of person and version.
import * as THREE from 'three';
import { dataUrl } from '../data/store';
import { EACH, folkMaterial } from './folk-look';
import { BONES, CLIPS, MIDDLE, START, bake, type Clip, type Manner } from './gait';
import type { Scans } from './scans';
import type { Time, TownLight } from './townlight';
import type { WorkRole } from './roles';
import type { Act, Tenant } from './work';

export type RGB = [number, number, number];
/** What someone wears, in linear light: their first cloth and second, skin, hair, a border or stripes, shoes and belt. */
export interface Look { cloth: RGB; cloth2: RGB; skin: RGB; hair: RGB; trim: RGB; leather: RGB; /** the tunic's stripes */ stripes?: boolean }
/** One person: where, which way (0: facing +z), what they are doing. */
export interface Who { /** 0 (not there) to 1: coming and going at a door */ here: number; kind: number; x: number; y: number; z: number; yaw: number; scale: number; look: Float32Array; clip: Clip; /** how far through it, 0 to 1 */ at: number; was: Clip; wasAt: number; /** 1 to 0 while changing from one to the other */ fade: number; lod: number; on: boolean; /** what they do with the animals (animals.ts), who have no day of their own */ part?: 'miller' | 'leader' | 'driver' | WorkRole; /** someone with a whole day indoors (tenants.ts), and what they are at */ own?: Tenant; act?: Act }

interface File { bones: string[]; people: { name: string; height: number; child: boolean; joints: number[][]; lods: { v: number; i: number; at: number[] }[] }[] }

const FLOATS = EACH.length * 4;
/** Up to how far each version is drawn (m), on the full and the light tier; and past the last, no one. */
const REACH = { full: [7.5, 24, 170], light: [4.5, 15, 120] };
/** How many of one kind there is room for in each version. */
const ROOM = [6, 24, 64];
/** Those out of view still throw shadows into it from this far (m). */
const SHADOWS = 9;

const MANNER: Record<string, Manner> = {
  worker: { stride: 1, arms: 1, stoop: 2 }, porter: { stride: 0.95, arms: 0.9, stoop: 5 }, citizen: { stride: 0.94, arms: 0.8, stoop: 1 }, old: { stride: 0.72, arms: 0.6, stoop: 13 },
  toga: { stride: 0.82, arms: 0.3, stoop: 0 }, boy: { stride: 1.02, arms: 1.15, stoop: 0 }, woman: { stride: 0.8, arms: 0.75, stoop: 0 }, matron: { stride: 0.74, arms: 0.55, stoop: 1 },
  veiled: { stride: 0.76, arms: 0.22, stoop: 2 }, girl: { stride: 0.92, arms: 1, stoop: 0 },
  shorts: { stride: 0.85, arms: 0.8, stoop: 4 }, sundress: { stride: 0.86, arms: 0.8, stoop: 0 }, kid: { stride: 1.02, arms: 1.1, stoop: 0 },
};
const PLAIN: Manner = { stride: 0.95, arms: 0.9, stoop: 1 };

/** The people of one kind in one version (and the animals, beasts.ts); `each`: what comes with every one, in fours. */
export class Few {
  readonly mesh: THREE.Mesh;
  private readonly g = new THREE.InstancedBufferGeometry();
  readonly each: THREE.InstancedInterleavedBuffer;
  n = 0;
  constructor(from: THREE.BufferGeometry, material: THREE.Material, readonly room: number, layer: number, each: readonly string[] = EACH) {
    for (const a of Object.keys(from.attributes)) this.g.setAttribute(a, from.getAttribute(a));
    this.g.setIndex(from.index);
    this.each = new THREE.InstancedInterleavedBuffer(new Float32Array(room * each.length * 4), each.length * 4);
    this.each.setUsage(THREE.DynamicDrawUsage);
    each.forEach((name, i) => this.g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.each, 4, i * 4)));
    this.g.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.g, material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.layers.set(layer);
    this.mesh.visible = false;
  }
  end() {
    this.g.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.each.clearUpdateRanges();
    this.each.addUpdateRange(0, this.n * this.each.stride);
    this.each.needsUpdate = true;
  }
}

/** The movements that go by the ground covered. */
const STEPS = new Set<Clip>(['walk', 'run', 'push', 'carry', 'hold', 'plough']);
const ROWS3 = new Float32Array(12);
/** The row of the movements' picture for a moment of a movement. */
const rowOf = (c: Clip, at: number) => START[c] + (at - Math.floor(at)) * CLIPS[c].rows;

export class Folk {
  readonly objects: THREE.Mesh[] = [];
  readonly names: string[];
  readonly people: Who[] = [];
  /** How far each kind goes in one whole walk, for a person of the file's own size. */
  private readonly strides: number[];
  /** Each kind's right shoulder, where a jug is carried, from where they stand (m, for a person of the file's own size). */
  readonly shoulders: number[][];
  private readonly bounds: number[];
  /** Every kind's joints as they stand in the file, and all their movements as numbers (gait.ts): to put a tool in a hand. */
  private readonly joints: number[][][];
  private readonly moves: Uint16Array;
  private readonly few: Few[][];
  private readonly sphere = new THREE.Sphere(new THREE.Vector3(), 1.25);
  private readonly frustum = new THREE.Frustum();
  private readonly m = new THREE.Matrix4();
  /** How many are drawn in each version, for tests. */
  readonly drawn = [0, 0, 0];

  static async load(time: Time, loadBin: (url: string) => Promise<ArrayBuffer>, picture: Promise<THREE.Texture>, scans: Scans, town: TownLight, layer: number): Promise<Folk> {
    const [buf, skins] = await Promise.all([loadBin(dataUrl(`city3d/people/${time}.bin`)), picture]);
    return new Folk(time, buf, skins, scans, town, layer);
  }

  /** The skins' picture, for both times. */
  static async picture(anisotropy: number): Promise<THREE.Texture> {
    const r = await fetch(dataUrl('city3d/people/skins.jpg'));
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const t = new THREE.Texture(await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', imageOrientation: 'flipY' }));
    t.flipY = false; // turned over already
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    t.needsUpdate = true;
    return t;
  }

  private constructor(time: Time, buf: ArrayBuffer, skins: THREE.Texture, scans: Scans, town: TownLight, layer: number) {
    const head = new Uint32Array(buf, 0, 4);
    if (head[0] !== 0x4b4c4f46 || head[1] !== 1) throw new Error('not the people\u2019s file');
    const file = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 16, head[2]))) as File, from = 16 + head[2];
    if (file.bones.some((b, i) => b !== BONES[i])) throw new Error('other bones');
    this.names = file.people.map((p) => p.name);
    this.shoulders = file.people.map((p) => p.joints[BONES.indexOf('upperarm_r')]);
    const { map, stride, bound } = bake(file.people.map((p) => ({ joints: p.joints, manner: MANNER[p.name] ?? PLAIN })));
    this.strides = stride; this.bounds = bound;
    this.joints = file.people.map((p) => p.joints); this.moves = map.image.data as unknown as Uint16Array;
    const near = folkMaterial(true, skins, map, scans, town, time) as THREE.Material, far = folkMaterial(false, skins, map, scans, town, time) as THREE.Material;
    this.few = file.people.map((p, k) => p.lods.map((l, i) => {
      const g = new THREE.BufferGeometry(), [a, b, c, d, e, f] = l.at.map((o) => o + from);
      const place = new THREE.BufferAttribute(new Int16Array(buf, a, l.v * 4), 4, true), way = new THREE.BufferAttribute(new Int8Array(buf, b, l.v * 4), 4, true);
      // Each bone's place in the picture that holds everyone's.
      const bone = new Uint8Array(buf, d, l.v * 4).map((x) => x + k * BONES.length);
      g.setAttribute('position', place); g.setAttribute('place', place);
      g.setAttribute('normal', way); g.setAttribute('way', way);
      g.setAttribute('uv', new THREE.BufferAttribute(new Int16Array(buf, c, l.v * 2), 2, true));
      g.setAttribute('bone', new THREE.BufferAttribute(bone, 4, true));
      g.setAttribute('weight', new THREE.BufferAttribute(new Uint8Array(buf, e, l.v * 4), 4, true));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, f, l.i), 1));
      const few = new Few(g, i === 0 ? near : far, ROOM[i], layer);
      this.objects.push(few.mesh);
      return few;
    }));
  }

  /** Someone new: which kind, dressed how, how tall against the file's own. */
  add(name: string, look: Look, scale: number, at: number): Who {
    const w: Who = { here: 1, kind: 0, x: 0, y: 0, z: 0, yaw: 0, scale, look: new Float32Array(20), clip: 'stand', at, was: 'stand', wasAt: 0, fade: 0, lod: 2, on: true };
    this.dress(w, name, look, scale);
    this.people.push(w);
    return w;
  }
  /** Makes someone someone else. */
  dress(w: Who, name: string, l: Look, scale: number) {
    w.kind = Math.max(0, this.names.indexOf(name)); w.scale = scale;
    w.look.set([...l.cloth, l.stripes ? 1 : 0, ...l.cloth2, l.leather[0], ...l.skin, 0, ...l.hair, l.leather[1], ...l.trim, l.leather[2]]);
  }

  /** What they do from now on, blending from what they did. */
  doing(w: Who, clip: Clip) {
    if (w.clip === clip) return;
    w.was = w.clip; w.wasAt = w.at; w.fade = 1;
    w.clip = clip;
    if (STEPS.has(clip)) w.at = 0.12; // a foot already under them
  }

  /** Someone's movement goes on: `speed` (m/s) for a walk or a run, whose steps go with the ground covered. */
  go(w: Who, dt: number, speed: number) {
    w.at += STEPS.has(w.clip) ? (speed * dt) / ((w.clip === 'run' ? this.bounds[w.kind] : this.strides[w.kind] * (w.clip === 'push' ? 0.74 : 1)) * w.scale) : dt / CLIPS[w.clip].seconds;
    if (w.fade > 0) w.fade = Math.max(0, w.fade - dt / 0.45);
  }

  /** One of somebody's bones just now, as a tool held by it needs it: its origin at the joint, its axes the ones they stand with in
   * the file (x their left, y up, z ahead, the arms hanging). */
  bone(w: Who, name: string, out: THREE.Matrix4): THREE.Matrix4 {
    const i = BONES.indexOf(name), N = BONES.length, W = N * 3 * this.names.length * 4, d = this.moves, e = ROWS3.fill(0), real = THREE.DataUtils.fromHalfFloat, j = this.joints[w.kind][i];
    const add = (row: number, k: number) => {
      if (k <= 0) return;
      const r = Math.floor(row), f = row - r;
      for (let c = 0; c < 12; c++) { const o = r * W + (w.kind * N + i) * 12 + c; e[c] += k * ((1 - f) * real(d[o]) + f * real(d[o + W])); }
    };
    const was = w.fade * w.fade * (3 - 2 * w.fade), x = j[0], y = j[1] - MIDDLE, z = j[2], at = (c: number) => e[c] * x + e[c + 1] * y + e[c + 2] * z + e[c + 3];
    add(rowOf(w.clip, w.at), 1 - was); add(rowOf(w.was, w.wasAt), was);
    out.set(e[0], e[1], e[2], at(0), e[4], e[5], e[6], at(4) + MIDDLE, e[8], e[9], e[10], at(8), 0, 0, 0, 1);
    return out.premultiply(this.m.makeRotationY(w.yaw).scale(this.scale.setScalar(w.scale)).setPosition(w.x, w.y, w.z));
  }
  private readonly scale = new THREE.Vector3();

  private readonly lain = new THREE.Vector3();

  /** Whoever a ray (a tap) meets first, nearer than `far`: a post a little wider than they are, wider still far off. */
  hit(ray: THREE.Ray, far: number): { who: Who; d: number } | null {
    let best: { who: Who; d: number } | null = null;
    const o = ray.origin, r = ray.direction, a = r.x * r.x + r.z * r.z;
    for (const w of this.people) {
      if (!w.on || w.here < 0.5) continue;
      if (w.clip === 'lie') {
        // Lying in bed: from the head, behind the middle, to the feet.
        for (let k = -2; k <= 2; k++) {
          this.lain.set(w.x + Math.sin(w.yaw) * k * 0.37 * w.scale, w.y + 0.16, w.z + Math.cos(w.yaw) * k * 0.37 * w.scale);
          const t = this.lain.clone().sub(o).dot(r) - 0.15;
          if (t > 0.2 && t < (best?.d ?? far) && ray.distanceToPoint(this.lain) < 0.27) best = { who: w, d: t };
        }
        continue;
      }
      const x = w.x - o.x, z = w.z - o.z, t = a > 1e-6 ? (x * r.x + z * r.z) / a : 0;
      if (t <= 0.3 || t > (best?.d ?? far)) continue;
      const wide = 0.27 + t * 0.006, y = o.y + r.y * t - w.y;
      if (Math.hypot(x - r.x * t, z - r.z * t) < wide && y > -0.05 && y < 1.75 * w.scale + t * 0.004) best = { who: w, d: t };
    }
    return best;
  }

  /** Those in view, in the versions their distances ask for. */
  draw(camera: THREE.PerspectiveCamera, light: boolean) {
    const reach = REACH[light ? 'light' : 'full'], eye = camera.position;
    // Looking through a longer lens brings them nearer.
    const k = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom / 0.55;
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    for (const f of this.few) for (const v of f) v.n = 0;
    this.drawn.fill(0);
    for (const w of this.people) {
      if (!w.on || w.here <= 0) continue;
      const true_ = Math.hypot(w.x - eye.x, w.y + 0.9 - eye.y, w.z - eye.z), d = true_ * k;
      if (d > reach[2]) continue;
      this.sphere.center.set(w.x, w.y + 0.9 * w.scale, w.z);
      if (true_ > SHADOWS && !this.frustum.intersectsSphere(this.sphere)) continue;
      // Not changing back and forth at the very distance where one gives way to the next.
      let i = 0;
      while (i < 2 && d > reach[i] * (w.lod > i ? 0.92 : 1.05)) i++;
      const f = this.few[w.kind];
      while (i < 2 && f[i].n >= f[i].room) i++;
      const v = f[i];
      w.lod = i;
      if (v.n >= v.room) continue;
      const a = v.each.array as Float32Array, o = v.n++ * FLOATS;
      a[o] = w.x; a[o + 1] = w.y; a[o + 2] = w.z; a[o + 3] = w.yaw;
      a[o + 4] = w.scale; a[o + 5] = rowOf(w.clip, w.at); a[o + 6] = rowOf(w.was, w.wasAt); a[o + 7] = w.fade * w.fade * (3 - 2 * w.fade);
      a.set(w.look, o + 8);
      a[o + 19] = 1 - w.here;
      this.drawn[i]++;
    }
    for (const f of this.few) for (const v of f) v.end();
  }
}
