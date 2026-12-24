// The animals and carts of the 3D cities (Phase 3, step 3, docs/pompeii-3d-plan.md): made in Blender
// (scripts/data/city3d/beasts.py), each kind in three versions, near, middle and far, moved by the graphics card
// (beast-gait.ts, beast-look.ts). `Beasts` holds all of one time and draws those in view, as `Folk` does the people. Where
// they are and what they do: road.ts, animals.ts.
import * as THREE from 'three';
import { dataUrl } from '../data/store';
import { BONES, CLIPS, START, bake, type Clip } from './beast-gait';
import { EACH, beastMaterial, hairs } from './beast-look';
import { Few, type RGB } from './folk';
import type { Scans } from './scans';
import type { TownLight } from './townlight';
import type { BeastCard } from './beast-cards';

export type Kind = 'ass' | 'mule' | 'hound' | 'mastiff' | 'cart' | 'mill' | 'ox' | 'ewe';
/** What a beast wears or a cart carries (scripts/data/city3d/beasts.py). */
export const GEAR = { none: 0, mill: 1, yoke: 2, pack: 3, baskets: 4, jars: 5, sacks: 6, collar: 7, timber: 8, pole: 9 } as const;
export type Gear = keyof typeof GEAR;

export interface Beast {
  kind: number; x: number; y: number; z: number; yaw: number; scale: number;
  coat: RGB; /** 0 plain, 1 a donkey's stripes, 2 to 3 patches */ pattern: number; gear: [number, number]; seed: number;
  clip: Clip; at: number; was: Clip; wasAt: number; fade: number; lod: number; on: boolean; /** 0 (not there) to 1 */ here: number; /** what a tap on it tells */ card: BeastCard;
}
interface File { bones: string[]; scale: number; kinds: { name: Kind; joints: number[][]; lods: { v: number; i: number; at: number[] }[] }[] }

const FLOATS = EACH.length * 4;
/** Up to how far each version is drawn (m), on the full and the light tier; and past the last, none. */
const REACH = { full: [9, 30, 260], light: [5, 18, 170] };
/** How many of one kind there is room for in each version. */
const ROOM = [6, 16, 48], SHADOWS = 9;
/** Round what a beast or a cart takes up, to see whether it is in view (m, from the ground point it stands on). */
const SIZE: Record<Kind, [number, number]> = { ass: [0.7, 1.3], mule: [0.8, 1.4], hound: [0.4, 0.8], mastiff: [0.4, 0.9], cart: [0.9, 2.8], mill: [1.1, 1.5], ox: [0.8, 1.4], ewe: [0.4, 0.8] };

/** Rounds that fill each one, for a tap: how high, how large, how far ahead of its middle. */
const HIT: Record<Kind, [number, number, number[]]> = { ass: [0.85, 0.42, [-0.4, 0, 0.4, 0.85]], mule: [1.0, 0.46, [-0.45, 0, 0.45, 0.95]], hound: [0.35, 0.26, [-0.15, 0.15, 0.35]], mastiff: [0.42, 0.32, [-0.18, 0.18, 0.4]], cart: [0.85, 0.6, [-0.7, 0, 0.7]], mill: [1.1, 0.6, [0]], ox: [0.95, 0.5, [-0.45, 0, 0.45, 0.95]], ewe: [0.42, 0.28, [-0.15, 0.12, 0.38]] };

const rowOf = (c: Clip, at: number) => START[c] + (at - Math.floor(at)) * CLIPS[c].rows;

export class Beasts {
  readonly objects: THREE.Mesh[] = [];
  readonly names: Kind[];
  readonly beasts: Beast[] = [];
  /** How far each kind goes in one whole stride of each movement. */
  readonly strides: Record<Clip, number>[];
  private readonly few: Few[][];
  private readonly sphere = new THREE.Sphere();
  private readonly frustum = new THREE.Frustum();
  private readonly m = new THREE.Matrix4();
  /** How many are drawn in each version, for tests. */
  readonly drawn = [0, 0, 0];

  static async load(loadBin: (url: string) => Promise<ArrayBuffer>, scans: Scans, town: TownLight, layer: number) {
    return new Beasts(await loadBin(dataUrl('city3d/beasts/beasts.bin')), scans, town, layer);
  }

  private constructor(buf: ArrayBuffer, scans: Scans, town: TownLight, layer: number) {
    const head = new Uint32Array(buf, 0, 4);
    if (head[0] !== 0x54534542 || head[1] !== 1) throw new Error('not the animals\u2019 file');
    const file = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 16, head[2]))) as File, from = 16 + head[2];
    if (file.bones.some((b, i) => b !== BONES[i])) throw new Error('other bones');
    this.names = file.kinds.map((k) => k.name);
    const { map, stride } = bake(file.kinds), hair = hairs();
    this.strides = stride;
    const near = beastMaterial(true, map, hair, scans, town, file.scale) as THREE.Material, far = beastMaterial(false, map, hair, scans, town, file.scale) as THREE.Material;
    this.few = file.kinds.map((k, n) => k.lods.map((l, i) => {
      const g = new THREE.BufferGeometry(), [a, b, c, d, e, f, t] = l.at.map((o) => o + from);
      const place = new THREE.BufferAttribute(new Int16Array(buf, a, l.v * 4), 4, true), way = new THREE.BufferAttribute(new Int8Array(buf, b, l.v * 4), 4, true);
      g.setAttribute('position', place); g.setAttribute('place', place);
      g.setAttribute('normal', way); g.setAttribute('way', way);
      g.setAttribute('uv', new THREE.BufferAttribute(new Int16Array(buf, c, l.v * 2), 2, true));
      // (Each bone's place in the picture that holds every kind's.)
      g.setAttribute('bone', new THREE.BufferAttribute(new Uint8Array(buf, d, l.v * 4).map((x) => x + n * BONES.length), 4, true));
      g.setAttribute('weight', new THREE.BufferAttribute(new Uint8Array(buf, e, l.v * 4), 4, true));
      g.setAttribute('mark', new THREE.BufferAttribute(new Uint8Array(buf, f, l.v * 4), 4, true));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, t, l.i), 1));
      const few = new Few(g, i === 0 ? near : far, ROOM[i], layer, EACH);
      this.objects.push(few.mesh);
      return few;
    }));
  }

  add(kind: Kind, coat: RGB = [0.2, 0.17, 0.14], more: Partial<Beast> = {}): Beast {
    const b: Beast = { kind: Math.max(0, this.names.indexOf(kind)), x: 0, y: 0, z: 0, yaw: 0, scale: 1, coat, pattern: 0, gear: [0, 0], seed: 0, clip: kind === 'cart' ? 'roll' : 'stand', at: 0, was: 'stand', wasAt: 0, fade: 0, lod: 2, on: true, here: 1, card: kind === 'mill' ? 'mill' : kind === 'cart' || kind === 'mule' ? 'cart' : kind === 'ass' ? 'pack' : 'dog', ...more };
    this.beasts.push(b);
    return b;
  }
  stride(b: Beast, clip: Clip) { return this.strides[b.kind][clip] * b.scale; }

  /** What they do from now on, blending from what they did. */
  doing(b: Beast, clip: Clip) {
    if (b.clip === clip) return;
    b.was = b.clip; b.wasAt = b.at; b.fade = 1;
    b.clip = clip;
  }
  /** Time goes on for one that is not walking; and the blending from one movement to the next. */
  pass(b: Beast, dt: number) {
    if (!this.strides[b.kind][b.clip]) b.at += dt / CLIPS[b.clip].seconds;
    if (b.fade > 0) b.fade = Math.max(0, b.fade - dt / 0.6);
  }

  /** The one a ray meets first, nearer than `far`. */
  hit(ray: THREE.Ray, far: number): Beast | null {
    let best: Beast | null = null;
    const p = new THREE.Vector3();
    for (const b of this.beasts) {
      if (!b.on || b.here < 0.5) continue;
      const name = this.names[b.kind], [y, r, ends] = HIT[name], s = Math.sin(b.yaw) * b.scale, c = Math.cos(b.yaw) * b.scale;
      for (const e of ends) {
        p.set(b.x + s * e, b.y + y * b.scale, b.z + c * e);
        const d = p.sub(ray.origin).dot(ray.direction);
        if (d <= 0 || d - r > far || ray.distanceSqToPoint(p.add(ray.origin)) > (r * b.scale) ** 2) continue;
        far = Math.max(0, d - r); best = b;
      }
    }
    return best;
  }

  /** Those in view, in the versions their distances ask for. */
  draw(camera: THREE.PerspectiveCamera, light: boolean) {
    const reach = REACH[light ? 'light' : 'full'], eye = camera.position, k = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom / 0.55;
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    for (const f of this.few) for (const v of f) v.n = 0;
    this.drawn.fill(0);
    for (const b of this.beasts) {
      if (!b.on || b.here <= 0) continue;
      const name = this.names[b.kind], [mid, size] = SIZE[name], true_ = Math.hypot(b.x - eye.x, b.y + mid - eye.y, b.z - eye.z), d = true_ * k, small = name === 'hound' || name === 'mastiff' ? 0.7 : 1;
      if (d > reach[2] * small) continue;
      this.sphere.center.set(b.x, b.y + mid, b.z); this.sphere.radius = size;
      if (true_ > SHADOWS + size && !this.frustum.intersectsSphere(this.sphere)) continue;
      let i = 0;
      while (i < 2 && d > reach[i] * small * (b.lod > i ? 0.92 : 1.05)) i++;
      const f = this.few[b.kind];
      while (i < 2 && f[i].n >= f[i].room) i++;
      const v = f[i];
      b.lod = i;
      if (v.n >= v.room) continue;
      const a = v.each.array as Float32Array, o = v.n++ * FLOATS;
      a[o] = b.x; a[o + 1] = b.y; a[o + 2] = b.z; a[o + 3] = b.yaw;
      a[o + 4] = b.scale; a[o + 5] = rowOf(b.clip, b.at); a[o + 6] = rowOf(b.was, b.wasAt); a[o + 7] = b.fade * b.fade * (3 - 2 * b.fade);
      a[o + 8] = b.coat[0]; a[o + 9] = b.coat[1]; a[o + 10] = b.coat[2]; a[o + 11] = b.pattern;
      a[o + 12] = b.gear[0]; a[o + 13] = b.gear[1]; a[o + 14] = 1 - b.here; a[o + 15] = b.seed;
      this.drawn[i]++;
    }
    for (const f of this.few) for (const v of f) v.end();
  }
}
