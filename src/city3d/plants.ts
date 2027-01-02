// The trees and shrubs of the 3D city (Look 4): in the gardens, on the parts still buried, over the fields around. Where each
// stands comes from scripts/data/city3d/land.mjs (plants.bin); what they look like is grown here (grow.ts), once for each
// kind, in three versions: whole near the walker, simplified in the middle distance, and far away a picture of it on a card,
// taken when the town opens. The pictures and the grown ones take the town's light alike (leaves.ts).
import * as THREE from 'three';
import { renderGroup, uniform } from 'three/tsl';
import type { WebGPURenderer } from 'three/webgpu';
import { KINDS, grow, isShrub, leafPicture, type Detail, type Plant } from './grow';
import { SHEET, SMALL, WHOLE, cardMaterial, plantMaterial, studioMaterial } from './leaves';
import type { DateId } from './seasons';
import type { Time, TownLight } from './townlight';

/** How far away a plant is drawn grown (m; whole in the first WHOLE of it, then simplified): trees, shrubs; and how far
 * shrubs are drawn at all. */
const MID = { tree: 130, shrub: 52 }, SHRUBS_TO = 750;
/** How many grown plants of a kind there is room for. */
const ROOM = 1500;
/** The share of those distances a plant of a size has. */
const sooner = (size: number) => Math.min(1, size * SMALL);
/** The walker, or the camera, moves this far before the nearest are picked again (m). */
const AGAIN = 1.5;

export interface Spots { n: number; /** x, y, z, size */ at: Float32Array; /** leaves.ts's traits */ traits: Uint8Array; kind: Uint8Array }

/** Every plant of one time, from the file's block of 8 bytes for each. */
function read(view: DataView, from: number, n: number, light: (x: number, z: number) => number | null, land: (x: number, z: number) => number): Spots {
  const at = new Float32Array(n * 4), traits = new Uint8Array(n * 4), kind = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const o = from + i * 8, x = view.getInt16(o, true) / 10, z = view.getInt16(o + 2, true) / 10, h = view.getUint8(o + 4), last = view.getUint8(o + 7), inTown = h !== 255;
    kind[i] = view.getUint8(o + 5);
    at.set([x, inTown ? h * 0.05 - 2 : land(x, z) - 0.1, z, view.getUint8(o + 6) / 100], i * 4);
    traits.set([Math.round(255 * Math.sqrt(inTown ? light(x, z) ?? 0.6 : 1)), (last & 63) * 4, kind[i], (last >> 6) + (inTown ? 4 : 0)], i * 4);
  }
  return { n, at, traits, kind };
}

/** One kind grown one way, for the plants of one time that are near enough: `room` for so many. */
export class Few {
  readonly mesh: THREE.Mesh;
  private readonly g = new THREE.InstancedBufferGeometry();
  private readonly at: THREE.InstancedBufferAttribute;
  private readonly traits: THREE.InstancedBufferAttribute;
  private n = 0;
  constructor(plant: Plant, material: THREE.Material, private readonly room = ROOM) {
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
    this.traits = new THREE.InstancedBufferAttribute(new Uint8Array(room * 4), 4, true);
    for (const a of ['position', 'normal', 'tint', 'leaf']) this.g.setAttribute(a, plant.geometry.getAttribute(a));
    this.g.setIndex(plant.geometry.index);
    this.at.setUsage(THREE.DynamicDrawUsage); this.traits.setUsage(THREE.DynamicDrawUsage);
    this.g.setAttribute('spot', this.at); this.g.setAttribute('traits', this.traits);
    this.g.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.g, material);
  }
  start() { this.n = 0; }
  add(s: Spots, i: number) {
    if (this.n >= this.room) return;
    const a = this.at.array as Float32Array, t = this.traits.array as Uint8Array;
    for (let k = 0; k < 4; k++) { a[this.n * 4 + k] = s.at[i * 4 + k]; t[this.n * 4 + k] = s.traits[i * 4 + k]; }
    this.n++;
  }
  end() {
    this.g.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const a of [this.at, this.traits]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
}

/** What grows in a city: its kinds as their file numbers them, which are low, and how each is grown. */
export interface Flora { kinds: readonly string[]; low: (k: number) => boolean; grow: (k: number, detail: Detail, date: DateId) => Plant; /** the picture its leaves are cut from; left out: grow.ts's */ leaves?: (size: number) => THREE.DataTexture }
const ROMAN: Flora = { kinds: KINDS, low: isShrub, grow: (k, detail, date) => grow(KINDS[k], detail, date) };

type Rest = [renderer: WebGPURenderer, town: TownLight, lands: Record<Time, (x: number, z: number) => number>, layers: Record<Time, number>, small: boolean];

export class Plants {
  /** Everything to add to the scene. */
  readonly objects: THREE.Mesh[] = [];
  readonly counts: Record<Time, number>;
  readonly u = {
    time: uniform(0).setGroup(renderGroup), wind: uniform(1).setGroup(renderGroup), sun: uniform(new THREE.Vector3(0, 1, 0)).setGroup(renderGroup),
    /** Where the nearest were last picked from, and the light tier's shorter reach. */
    eye: uniform(new THREE.Vector3(NaN, 0, 0)).setGroup(renderGroup), mid: uniform(1).setGroup(renderGroup),
  };
  private readonly sheet: { colour: THREE.Texture; way: THREE.Texture };
  private readonly studio: THREE.RenderTarget[] = [];
  private readonly leaves: THREE.Texture;
  private readonly times: Record<Time, { spots: Spots; near: Few[]; mid: Few[]; grown: THREE.Material }>;
  /** What draws the grown ones of a time (crops.ts's are drawn with it too). */
  material(time: Time) { return this.times[time].grown; }
  private readonly picked = new THREE.Vector3(NaN, 0, 0);

  /** Grown a kind at a time, with a pause for a frame in between: a phone would stand still for half a second. */
  static async load(file: ArrayBuffer, date: DateId, flora: Flora | undefined, ...rest: Rest): Promise<Plants> {
    const of = flora ?? ROMAN;
    const all: Plant[][] = [];
    for (const detail of ['near', 'mid', 'picture'] as const) {
      const row: Plant[] = [];
      for (let k = 0; k < of.kinds.length; k++) { row.push(of.grow(k, detail, date)); await new Promise((r) => setTimeout(r)); }
      all.push(row);
    }
    return new Plants(of, all, file, ...rest);
  }

  private readonly low: Flora['low'];
  private constructor(flora: Flora, [near, mid, whole]: Plant[][], file: ArrayBuffer, renderer: WebGPURenderer, town: TownLight, lands: Record<Time, (x: number, z: number) => number>, layers: Record<Time, number>, small: boolean) {
    const head = new Int32Array(file, 0, 3), view = new DataView(file);
    if (head[0] !== 1 || file.byteLength !== 32 + 8 * (head[1] + head[2])) throw new Error('not the plants’ file');
    this.counts = { then: head[1], now: head[2] };
    const low = (this.low = flora.low);
    this.leaves = (flora.leaves ?? leafPicture)(small ? 512 : 1024);
    this.sheet = this.pictures(renderer, whole, small ? 96 : 128);
    const balls = near.map((p, k) => [p.middle, p.radius, low(k) ? MID.shrub : MID.tree, low(k) ? SHRUBS_TO : 1e6]);
    const card = new THREE.PlaneGeometry(2, 2);
    const make = (time: Time, from: number) => {
      const spots = read(view, from, this.counts[time], (x, z) => town.at(time, x, z), lands[time]);
      const grown = plantMaterial(this.leaves, this.u, town, time) as THREE.Material, far = new THREE.InstancedBufferGeometry();
      far.setAttribute('position', card.getAttribute('position'));
      far.setIndex(card.index);
      far.setAttribute('spot', new THREE.InstancedBufferAttribute(spots.at, 4));
      far.setAttribute('traits', new THREE.InstancedBufferAttribute(spots.traits, 4, true));
      far.instanceCount = spots.n;
      const cards = new THREE.Mesh(far, cardMaterial(this.sheet, balls, this.u, town, time) as THREE.Material);
      const t = { spots, grown, near: near.map((p) => new Few(p, grown)), mid: mid.map((p) => new Few(p, grown)) };
      for (const m of [cards, ...t.near.map((f) => f.mesh), ...t.mid.map((f) => f.mesh)]) {
        m.layers.set(layers[time]);
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false; // they stand all over the place
        m.matrixAutoUpdate = false;
        this.objects.push(m);
      }
      for (const f of t.mid) f.mesh.castShadow = false; // their cards do
      return t;
    };
    this.times = { then: make('then', 32), now: make('now', 32 + 8 * head[1]) };
  }

  /** Takes each kind's pictures: a sheet with a row for each, from two sides at each of four heights. */
  private pictures(renderer: WebGPURenderer, plants: Plant[], px: number) {
    const cols = SHEET.sides * SHEET.heights.length, rows = plants.length, scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(0, cols, rows, 0, -5, 5);
    const made: THREE.Material[] = [];
    const shot = (what: 'colour' | 'way') => {
      const mat = studioMaterial(this.leaves, what) as THREE.Material;
      made.push(mat);
      scene.clear();
      plants.forEach((p, row) => SHEET.heights.forEach((h, tier) => {
        for (let side = 0; side < SHEET.sides; side++) {
          const m = new THREE.Mesh(p.geometry, mat), k = (SHEET.margin * 0.5) / p.radius;
          // The plant is turned, not the camera: a quarter round for its other side, then tipped towards the eye.
          m.matrixAutoUpdate = false;
          m.frustumCulled = false;
          m.matrix.makeTranslation(tier * SHEET.sides + side + 0.5, rows - row - 0.5, 0)
            .multiply(new THREE.Matrix4().makeRotationX(THREE.MathUtils.degToRad(h))).multiply(new THREE.Matrix4().makeRotationY(-side * Math.PI / 2))
            .multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(0, -p.middle, 0));
          scene.add(m);
        }
      }));
      const rt = new THREE.RenderTarget(cols * px, rows * px, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 1 });
      this.studio.push(rt);
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      return rt.texture;
    };
    for (const p of plants) p.geometry.setAttribute('way', p.geometry.getAttribute('normal'));
    const was = renderer.getRenderTarget(), colour = new THREE.Color(), alpha = renderer.getClearAlpha();
    renderer.getClearColor(colour as never);
    renderer.setClearColor(0x000000, 0);
    const sheet = { colour: shot('colour'), way: shot('way') };
    renderer.setRenderTarget(was);
    renderer.setClearColor(colour, alpha);
    for (const m of made) m.dispose();
    for (const p of plants) p.geometry.dispose();
    return sheet;
  }

  /** Each frame, before drawing. `light`: the light tier, whose plants turn into cards sooner. */
  update(now: number, eye: THREE.Vector3, sun: THREE.Vector3, time: Time | 'compare', light: boolean) {
    const { u } = this, k = light ? 0.6 : 1;
    u.time.value = now % 3600;
    u.sun.value.copy(sun);
    if (Math.hypot(eye.x - this.picked.x, eye.y - this.picked.y, eye.z - this.picked.z) < AGAIN && u.mid.value === k && this.shown === time) return false;
    this.picked.copy(eye); this.shown = time;
    u.eye.value.copy(eye); u.mid.value = k;
    for (const t of time === 'compare' ? (['then', 'now'] as const) : [time]) this.pick(t, eye, k);
    return true;
  }
  private shown: Time | 'compare' | null = null;
  /** Picks them all again at the next frame, though nobody has moved. */
  again() { this.shown = null; }

  /** Which plants of a time are drawn grown. */
  private pick(time: Time, eye: THREE.Vector3, k: number) {
    const { spots, near, mid } = this.times[time], { at, kind, n } = spots;
    for (const f of near) f.start();
    for (const f of mid) f.start();
    if (eye.y < MID.tree * k + 60) for (let i = 0; i < n; i++) {
      const dx = at[i * 4] - eye.x, dz = at[i * 4 + 2] - eye.z;
      if (Math.abs(dx) > MID.tree || Math.abs(dz) > MID.tree) continue;
      // (A small one, a card sooner: leaves.ts reckons the same.)
      const reach = (this.low(kind[i]) ? MID.shrub : MID.tree) * k * sooner(at[i * 4 + 3]), d = Math.hypot(dx, at[i * 4 + 1] - eye.y, dz);
      if (d > reach) continue;
      (d < reach * WHOLE ? near : mid)[kind[i]].add(spots, i);
    }
    for (const f of near) f.end();
    for (const f of mid) f.end();
  }

  dispose() {
    for (const rt of this.studio) rt.dispose();
    this.leaves.dispose();
    for (const m of this.objects) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  }
}
