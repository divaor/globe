// The town's light, worked out ahead of time (Look 3, docs/pompeii-3d-plan.md; scripts/data/city3d/light.mjs traces it
// through the town's own meshes): how much of the sky each point sees, light thrown on from wall to wall included, and
// the Sun's light thrown back by the streets and walls it falls on, hour by hour. Both tiers only look it up:
//   - the sky's share: a byte in each vertex (the normals' spare fourth one), and for the ground, whose triangles are
//     too large for that, a map of half a metre;
//   - the Sun's bounced light: a grid of 1 m at two heights, with the direction it comes from, one picture an hour; the
//     two nearest hours are blended into one small texture when the hour changes.
// Without these files (offline, never opened before) every point gets an even share, and the town still opens. The phone apps
// carry the usual date's only, and read the other four dates' from the website: without a connection the usual date's stand in,
// at the same time of the day as the townspeople have it.
import * as THREE from 'three';
import { Fn, If, Loop, abs, clamp, dot, float, int, max, min, mix, normalWorld, normalWorldGeometry, positionWorld, renderGroup, select, smoothstep, sqrt, step, texture, uniform, uniformArray, uv, vec2, vec3, vec4 } from 'three/tsl';
import { NodeMaterial, QuadMesh, type Node, type WebGPURenderer } from 'three/webgpu';
import { dataUrl } from '../data/store';
import { cityFile } from './files';
import { USUAL, sunFile, type DateId } from './seasons';

export type Time = 'then' | 'now';
/** An oil lamp: x, z, y, lit from, till; in a town with one picture for them all (Lit), which of its three kinds it is. */
export type Lamp = [number, number, number, number, number, number?];
/** Of a town whose own light is in its meshes (Ostia; scripts/data/city3d/ostia/life.mjs): a picture of the ground, a metre to the
 * square, with the square roots of the sky's share near it and of the light of the lamps by doors, in bars and at bakers', all
 * alight; and the lamps. */
export interface Lit { at: [number, number]; size: [number, number]; cell: number; lamps: Lamp[]; picture: ArrayBuffer | null }
interface Info { at: [number, number]; size: [number, number]; cell: number; heights: [number, number]; off: number; max: number; faint: number; hours: number[]; ground: string[];
  /** AD 79's oil lamps (Phase 3, step 2): the hours of the night their light is worked out for and its pictures, how many
   * times more than the Sun's these hold, and every lamp: x, z, y, lit from, till. */
  lamps?: { hours: number[]; files: string[]; times: number; at: Lamp[] };
  /** The other dates of the farming year (Phase 4, step 4): the hours their Sun's light is worked out for. */
  dates?: Partial<Record<DateId, { hours: number[] }>> }

/** What stands in until the files come, or if they don't. */
const NONE: Info = { at: [-1, -1], size: [2, 2], cell: 1, heights: [1.5, 5], off: 0.9, max: 0.3, faint: 0.02, hours: [], ground: [] };
/** The share of the sky's light every point gets then (its square root in 127ths), and the Sun's bounced light. */
const EVEN = 90, EVEN_SUN = 0.05;
/** How much stronger than the Sun's scale the lamps of a town with one picture for them all are (Lit). */
const ALIGHT = 0.5;
/** How many hours' pictures are kept for each time (11 MB each on the graphics card). */
const KEEP = 4;
/** Even the darkest room gets this much of the sky's light: some always finds its way in, more often than the rays
 * followed here can. */
const LEAST = 0.026;
/** The bounced light's strength against what the rays bring, fitted to the look target's streets in shade: its walls
 * are paler than the tracer's plain colours for them, and light goes on bouncing after the two turns followed here. */
const BOUNCED = 1.7;

/** How many of the lanterns people carry light the street about them at once (lanterns.ts), and how far their light goes (m). */
const LANTERNS = 3;
export const LANTERN_FAR = 9;
/** What each of them sees round about (lampshade.ts): the six sides of a cube beside one another, each so many dots square and
 * showing a dot more than its own all round, so that one can be read between two dots right up to its edge. */
export const SIDES = 6, TILE = 128, FACE = 1 - 2 / TILE;
/** How far off a surface its light is asked for, so that it isn't in its own way (m). */
const OFF = 0.035, SLACK = 0.02;

/** How long the usual date's light stands in for another's that could not be read, before that is tried again (ms). */
const RETRY = 20_000;

/** A picture as numbers, not colours, in rows from the north. */
async function pixels(path: string) {
  const b = await createImageBitmap(await cityFile(path), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const cv = document.createElement('canvas');
  cv.width = b.width; cv.height = b.height;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(b, 0, 0);
  b.close();
  return g.getImageData(0, 0, cv.width, cv.height);
}
function plate(w: number, h: number, data: Uint8Array | Uint8ClampedArray, format: THREE.PixelFormat = THREE.RGBAFormat) {
  const t = new THREE.DataTexture(new Uint8Array(data.buffer as ArrayBuffer, data.byteOffset, data.byteLength), w, h, format, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** The vertices' bytes, handed out mesh after mesh in the order of the index. */
export class VertexLight {
  private at = 0;
  constructor(private readonly bytes: Uint8Array | null) {}
  /** The next `n` vertices': their share of the sky's light, as its square root in 127ths. */
  next(n: number): Uint8Array {
    const out = new Uint8Array(n);
    if (!this.bytes || this.at + n > this.bytes.length) return out.fill(EVEN);
    // Written as differences from the one four before.
    for (let i = 0; i < n; i++) out[i] = (this.bytes[this.at + i] + (i > 3 ? out[i - 4] : 0)) & 255;
    this.at += n;
    return out;
  }
}

class Epoch {
  /** The ground's share of the sky's light, and the hour's bounced light. */
  readonly sky = texture(plate(1, 1, new Uint8Array([Math.round((EVEN / 127) * 255)]), THREE.RedFormat));
  readonly sun: THREE.RenderTarget;
  private readonly pictures = new Map<string, THREE.DataTexture>();
  private readonly coming = new Map<string, Promise<void>>();
  private readonly a = texture(new THREE.DataTexture(new Uint8Array(4), 1, 1));
  private readonly b = texture(new THREE.DataTexture(new Uint8Array(4), 1, 1));
  private readonly t = uniform(0);
  private readonly quad: QuadMesh;
  /** Nothing at all, for today's ruins at night. */
  private readonly gain = uniform(1);
  private want: [string, string, number] | null = null;
  private drawn = '';
  /** Whether the pictures wanted are the lamps' (or the Sun's), and of which the light shown is: null of neither, all dark. */
  private lamps = false;
  private shows: boolean | null = null;
  asked = false;
  /** The ground's map as it came, for the eye (TownLight.at). */
  map: { w: number; h: number; data: Uint8Array } | null = null;

  constructor(readonly name: Time, private readonly info: Info, private readonly base: string, private readonly renderer: WebGPURenderer) {
    const [w, h] = info.size, share = (c: Node<'float'>, a: Node<'float'>) => c.sub(0.5).mul(2).mul(a.mul(2).add(info.faint));
    this.sun = new THREE.RenderTarget(w, h * 2, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace });
    // The hours' pictures have three tiles (light.mjs): the light low down and high up, its mean and its slopes east
    // and south, then the slopes up of both. Here two, with everything in one: read once for each height.
    const m = new NodeMaterial();
    m.depthTest = m.depthWrite = false;
    m.fragmentNode = Fn(() => {
      const at = uv().toVar(), high = at.y.greaterThanEqual(0.5), y = at.y.mul(2).fract();
      const read = (p: typeof this.a) => {
        const s = p.sample(vec2(at.x, y.add(select(high, float(1), float(0))).div(3))), up = p.sample(vec2(at.x, y.add(2).div(3)));
        const mean = s.r.mul(s.r).mul(info.max);
        return vec4(mean, share(s.g, mean), share(s.b, mean), share(select(high, up.g, up.r), mean));
      };
      const v = mix(read(this.a), read(this.b), this.t).mul(this.gain).toVar(), d = v.x.mul(2).add(info.faint);
      return vec4(sqrt(v.x.div(info.max)), clamp(v.yzw.div(d).mul(0.5).add(0.5), 0, 1));
    })();
    this.quad = new QuadMesh(m);
  }

  /** The ground's map and the hour's pictures. */
  async load(hour: number, night: boolean, clock = hour) {
    this.asked = true;
    this.hour(hour, night, clock);
    const sky = pixels(`${this.base}sky-${this.name}.jpg`).then((p) => {
      const one = new Uint8Array(p.width * p.height);
      for (let i = 0; i < one.length; i++) one[i] = p.data[i * 4];
      const t = plate(p.width, p.height, one, THREE.RedFormat), was = this.sky.value;
      t.unpackAlignment = 1;
      this.sky.value = t;
      this.map = { w: p.width, h: p.height, data: one };
      was.dispose();
    });
    await Promise.allSettled([sky, ...this.coming.values()]);
  }

  /** A picture that has it all in one (Lit). */
  whole([w, h]: [number, number], data: Uint8Array) {
    const was = this.sky.value, one = new Uint8Array(w * h);
    for (let i = 0; i < one.length; i++) one[i] = data[i * 4];
    this.sky.value = plate(w, h, data);
    this.map = { w, h, data: one };
    was.dispose();
  }

  private day: DateId = USUAL;
  /** When a picture of this date could not be read. */
  private lost = -Infinity;
  private last: [number, boolean, number] = [12, false, 12];
  /** The day the Sun's pictures are of. */
  set date(d: DateId) { this.day = d; this.lost = -Infinity; }
  /** The hour asked for: its two nearest pictures fetched if need be, and blended once they are here. (`clock`: the same hour
   * as the town's people have it, whose day is the usual one.) */
  hour(hour: number, night = false, clock = hour) {
    this.last = [hour, night, clock];
    const other = performance.now() - this.lost < RETRY ? undefined : this.info.dates?.[this.day], date = other ? this.day : USUAL, lamps = night ? this.info.lamps : null, H = lamps ? lamps.hours : (other ?? this.info).hours;
    if (!night && !other) hour = clock;
    if (!this.asked || !H.length) return;
    this.gain.value = night && (this.name === 'now' || !lamps) ? 0 : 1;
    if (!this.gain.value) { this.draw(); return; }
    const file = (i: number) => (lamps ? lamps.files[i] : sunFile(this.name, date, H[i]));
    let i = 0;
    while (i < H.length - 2 && hour > H[i + 1]) i++;
    let f = Math.max(0, Math.min(1, (hour - H[i]) / (H[i + 1] - H[i])));
    // (From before dawn to the evening there is no in-between.)
    if (lamps && i === 0) f = hour < 12 ? 0 : 1;
    this.want = [file(i), file(i + 1), f];
    this.lamps = !!lamps;
    for (const x of f <= 0 ? [file(i)] : f >= 1 ? [file(i + 1)] : [file(i), file(i + 1)]) {
      if (this.pictures.has(x) || this.coming.has(x)) continue;
      this.coming.set(x, pixels(`${this.base}${x}`).then((p) => {
        const [w, h] = this.info.size;
        // (The website's may be of a later town than an app's that has not been updated.)
        if (!lamps && (p.width !== w || p.height !== h * 3)) throw new Error('another size');
        this.pictures.set(x, plate(p.width, p.height, p.data));
        this.draw();
      }).catch(() => {
        // The hour before stays; or, on another date, the usual one's light comes in its place.
        if (date === USUAL || lamps || date !== this.day) return;
        this.lost = performance.now();
        this.hour(...this.last);
      }).finally(() => this.coming.delete(x)));
    }
    this.draw();
  }

  private draw() {
    if (!this.want) return;
    const [h0, h1, f] = this.want, p0 = this.pictures.get(h0), p1 = this.pictures.get(h1), a = p0 ?? p1, b = p1 ?? p0;
    // Both still on their way: the light there is stays, but not the Sun's as if it were the lamps', nor theirs as the Sun's
    // (the whole town shone like one lamp until their picture was there): none, then.
    if (!a || !b) {
      if (this.shows === null || this.shows === this.lamps) return;
      const { value } = this.gain;
      this.gain.value = 0;
      this.paint();
      this.gain.value = value; this.shows = null; this.drawn = '';
      return;
    }
    // One of the two still on its way: the other alone, if it is the one that counts most.
    const t = p0 && p1 ? f : 0, key = `${a.id} ${b.id} ${t} ${this.gain.value}`;
    if (key === this.drawn) return;
    this.drawn = key;
    this.a.value = a; this.b.value = b; this.t.value = t;
    this.shows = this.gain.value ? this.lamps : null;
    this.paint();
    // The hours least lately used go.
    for (const [h, p] of [[h0, p0], [h1, p1]] as const) if (p) { this.pictures.delete(h); this.pictures.set(h, p); }
    for (const [h, p] of this.pictures) { if (this.pictures.size <= KEEP) break; this.pictures.delete(h); p.dispose(); }
  }

  private paint() {
    const r = this.renderer, was = r.getRenderTarget();
    r.setRenderTarget(this.sun);
    this.quad.render(r);
    r.setRenderTarget(was);
  }

  dispose() {
    this.sky.value.dispose(); this.sun.dispose();
    for (const p of this.pictures.values()) p.dispose();
    (this.quad.material as THREE.Material).dispose();
    this.asked = false;
  }
}

export class TownLight {
  /** The Sun's light as it falls on the town (its strength and colour), and how the town's walls and streets tint it as
   * they throw it back: warm, for they are plaster, earth and brick. */
  readonly sun = uniform(new THREE.Vector3()).setGroup(renderGroup);
  readonly tint = uniform(new THREE.Vector3(1.12, 0.98, 0.8)).setGroup(renderGroup);
  /** How strong both are, for tuning against the look target. */
  readonly tune = { sun: uniform(BOUNCED).setGroup(renderGroup), least: uniform(LEAST).setGroup(renderGroup) };
  private readonly ground: Set<string>;
  /** Of a town with one picture for its lamps: how many of each kind burn (0 to 1), and whether it is night. */
  private readonly burning = uniform(new THREE.Vector3()).setGroup(renderGroup);
  private readonly dark = uniform(0).setGroup(renderGroup);
  /** The lanterns carried near by after dark (lanterns.ts): where each one's flame is, and how far it is lit up (w, 0 to 1), and
   * whether one sees it from where one looks (`open`); and the
   * light of one at a metre: none by day. */
  readonly lanterns = Array.from({ length: LANTERNS }, () => ({ value: new THREE.Vector4(), open: 1 }));
  /** The same as they are drawn: each where it was when what is in its way was last drawn (lampshade.ts sets them). */
  readonly shown = this.lanterns.map(() => new THREE.Vector4());
  private readonly flames = uniformArray(this.shown, 'vec4').setGroup(renderGroup) as ReturnType<typeof uniformArray>;
  readonly lantern = uniform(new THREE.Vector3()).setGroup(renderGroup);
  /** What is in the way of their light: one over how far off the nearest thing is, all round each of them (lampshade.ts). */
  readonly reach = texture(new THREE.DataTexture(new Uint8Array(4), 1, 1));
  private readonly times: Record<Time, Epoch>;
  private constructor(readonly info: Info, base: string, renderer: WebGPURenderer, readonly verts: VertexLight, readonly found: boolean) {
    this.ground = new Set(info.ground);
    this.times = { then: new Epoch('then', info, base, renderer), now: new Epoch('now', info, base, renderer) };
  }

  /** The files beside the city's (`base`: their folder). `unzip`: reads one of the city's gzipped files. */
  static async load(base: string, renderer: WebGPURenderer, unzip: (url: string) => Promise<ArrayBuffer>, hour: number, night = false): Promise<TownLight> {
    try {
      const [info, bytes] = await Promise.all([
        fetch(dataUrl(`${base}light.json`)).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<Info>; }),
        unzip(dataUrl(`${base}light.bin`)),
      ]);
      const t = new TownLight(info, base, renderer, new VertexLight(new Uint8Array(bytes)), true);
      await t.times.then.load(hour, night);
      return t;
    } catch {
      return new TownLight(NONE, base, renderer, new VertexLight(null), false);
    }
  }
  /** For a city without such files: the light is in its meshes' vertices, and for whoever walks there in its picture (`lit`). */
  static none(base: string, renderer: WebGPURenderer, lit?: Lit) {
    const t = new TownLight(lit ? { ...NONE, at: lit.at, size: lit.size, cell: lit.cell, lamps: { hours: [], files: [], times: ALIGHT, at: lit.picture ? lit.lamps : [] } } : NONE, base, renderer, new VertexLight(null), false), all = lit?.picture;
    if (lit && all && all.byteLength === lit.size[0] * lit.size[1] * 4) t.times.then.whole(lit.size, new Uint8Array(all));
    return t;
  }
  /** The houses' insides' vertices, with their meshes. */
  async inside(base: string, unzip: (url: string) => Promise<ArrayBuffer>) {
    const b = this.found ? await unzip(dataUrl(`${base}light-in.bin`)).catch(() => null) : null;
    return new VertexLight(b && new Uint8Array(b));
  }
  /** Today's light, once AD 79 is on the screen. */
  async today(hour: number, night = false, clock = hour) { if (this.found && !this.times.now.asked) await this.times.now.load(hour, night, clock); }
  /** To another day of the year: `hour` shows it. */
  set date(d: DateId) { this.times.then.date = this.times.now.date = d; }
  /** `night`: the lamps' light in place of the Sun's (their hours are the town's own, those of the usual day). `clock`: the hour
   * as the town's people have it. */
  hour(hour: number, night = false, clock = hour) {
    this.times.then.hour(hour, night, clock); this.times.now.hour(hour, night, clock);
    if (this.found) return;
    const on = [0, 0, 0], all = [1e-6, 1e-6, 1e-6];
    for (const l of this.lamps) { all[l[5] ?? 0]++; if (clock >= l[3] && clock < l[4]) on[l[5] ?? 0]++; }
    this.burning.value.set(on[0] / all[0], on[1] / all[1], on[2] / all[2]);
    this.dark.value = night ? 1 : 0;
  }
  get lamps() { return this.info.lamps?.at ?? []; }
  /** The lamps' light, in the units of the pictures: how much stronger than the Sun's scale they are kept at. */
  get lampTimes() { return this.info.lamps?.times ?? 1; }

  /** The share of the sky's light on the ground about a place (metres east and south), or null where there is no map. */
  at(time: Time, x: number, z: number): number | null {
    const m = this.times[time].map, { at, size, cell } = this.info;
    if (!m) return null;
    const i = Math.floor(((x - at[0]) / (size[0] * cell)) * m.w), j = Math.floor(((z - at[1]) / (size[1] * cell)) * m.h);
    if (i < 1 || j < 1 || i >= m.w - 1 || j >= m.h - 1) return null;
    let s = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += (m.data[(j + b) * m.w + i + a] / 255) ** 2;
    return s / 9;
  }

  /** Is this material's share of the sky's light in the ground's map (and not in its vertices)? */
  onMap(mat: string) { return !this.found || this.ground.has(mat); }

  private place(): Node<'vec2'> {
    const { at, size, cell } = this.info;
    return positionWorld.xz.sub(vec2(at[0], at[1])).div(vec2(size[0] * cell, size[1] * cell));
  }
  /** The ground's share of the sky's light, under the point drawn. */
  groundSky(time: Time): Node<'float'> {
    const s = this.times[time].sky.sample(this.place()).r;
    return max(s.mul(s), this.tune.least);
  }
  /** A share kept in the vertices (`v`: its square root). */
  vertexSky(v: Node<'float'>): Node<'float'> {
    const s = max(v, 0);
    return max(s.mul(s), this.tune.least);
  }
  /** Whether nothing stands between a light (the `row`th) and a place, `p` from the light, on a surface that faces `n`: 1, or 0 in
   * the shade, softly from one to the other. */
  private seen(row: Node<'float'>, p: Node<'vec3'>, n: Node<'vec3'>): Node<'float'> {
    // The side of the cube it is on, and where on it: as lampshade.ts draws them.
    const a = abs(p).toVar(), x = a.x.greaterThan(a.y).and(a.x.greaterThan(a.z)), y = a.y.greaterThan(a.z);
    const turn = (v: Node<'vec3'>) => select(x, v.zyx, select(y, v.xzy, v)) as unknown as Node<'vec3'>;
    const q = turn(p).toVar(), z = abs(q.z).toVar(), near = float(1).div(z).toVar();
    const side = select(x, float(0), select(y, float(2), float(4))).add(select(q.z.lessThan(0), float(1), float(0)));
    // The nine dots about it, each asked how far off this surface, going on flat, would be there: a floor that runs away from the
    // light is in nobody's way but its own.
    const t = q.xy.mul(near).mul(FACE / 2).add(0.5).mul(TILE).toVar(), dot0 = t.floor().toVar(), f = t.sub(dot0).sub(0.5).toVar();
    const k = dot(p, n).toVar(), slope = turn(n).xy.div(select(k.lessThan(0), min(k, -0.02), max(k, 0.02))).mul(2 / (TILE * FACE)).toVar();
    const w = (e: Node<'float'>, i: Node<'float'>) => select(i.equal(0), e.mul(e).oneMinus().sub(0.25), e.mul(i).add(0.5).pow2().mul(0.5)) as unknown as Node<'float'>;
    const lit = float(0).toVar(), corner = vec2(side, row).mul(TILE).add(dot0).add(0.5).toVar();
    const three = { start: int(-1), end: int(1), type: 'int', condition: '<=' } as const;
    const open = (o: Node<'vec2'>) => {
      const here = max(near.add(dot(slope, o.sub(f))), near).toVar();
      const one = (this.reach.sample(corner.add(o).div(vec2(TILE * SIDES, TILE * LANTERNS))) as unknown as { level(l: number): Node<'vec4'> }).level(0).r;
      return step(one, here.add(here.mul(here).mul(SLACK)));
    };
    // The four at the corners first: where they agree, as nearly everywhere, that is all there is to know.
    lit.assign(open(vec2(-1, -1)).add(open(vec2(1, -1))).add(open(vec2(-1, 1))).add(open(vec2(1, 1))).mul(0.25));
    If(lit.greaterThan(0.1).and(lit.lessThan(0.9)), () => {
      lit.assign(0);
      Loop(three, three, ({ i, j }) => {
        const o = vec2(float(i), float(j)).toVar();
        lit.addAssign(open(o).mul(w(f.x, o.x)).mul(w(f.y, o.y)));
      });
    });
    return lit as unknown as Node<'float'>;
  }
  /** The light of the lanterns carried near by, on the point drawn: worked out here as it is drawn, as they move. */
  private carried(): Node<'vec3'> {
    return Fn(() => {
      const e = float(0).toVar();
      If(this.lantern.x.greaterThan(0), () => {
        Loop(LANTERNS, ({ i }) => {
          const at = (this.flames.element(i) as unknown as Node<'vec4'>).toVar(), to = at.xyz.sub(positionWorld).toVar(), d2 = dot(to, to).toVar();
          If(d2.lessThan(LANTERN_FAR ** 2).and(at.w.greaterThan(0)), () => {
            const on = clamp(dot(normalWorld, to).div(sqrt(d2.add(0.01))).mul(0.75).add(0.25), 0, 1);
            // (And a little from all round: what the ground and the walls by it throw back.)
            const much = on.div(d2.add(0.35)).add(float(0.11).div(d2.add(0.5))).mul(smoothstep((LANTERN_FAR / 3) ** 2, LANTERN_FAR ** 2, d2).oneMinus());
            e.addAssign(at.w.mul(much).mul(this.seen(float(i), normalWorldGeometry.mul(OFF).sub(to) as unknown as Node<'vec3'>, normalWorldGeometry)));
          });
        });
      });
      return this.lantern.mul(e);
    })() as unknown as Node<'vec3'>;
  }
  /** The Sun's light thrown back on to the point drawn, and by night the lamps'; with that of the lanterns carried in AD 79. `room`:
   * for the walls of rooms. */
  bounced(time: Time, wall: boolean, room = false): Node<'vec3'> {
    const e = this.thrown(time, wall, room);
    return time === 'then' ? e.add(this.carried()) as Node<'vec3'> : e;
  }
  /** The street's lamps hang below the floors upstairs: none of their light falls on what faces up there, nor on the rooms' walls. */
  private below(room: boolean): Node<'float'> {
    const y = positionWorld.y, floor = smoothstep(2.6, 3.4, y).mul(max(normalWorld.y, 0)).oneMinus();
    return (room ? floor.mul(smoothstep(3.9, 4.25, y).oneMinus()) : floor) as unknown as Node<'float'>;
  }
  /** The Sun's light thrown back on to the point drawn. `wall`: read from a little way out in front of it, so that no
   * light comes through a wall from its other side; not for small things, which might stand against one. */
  private thrown(time: Time, wall: boolean, room: boolean): Node<'vec3'> {
    const { info } = this, [w, h] = info.size, n = normalWorld;
    let p = this.place();
    if (!this.found) {
      // By day the same everywhere; by night the lamps', strongest up to where they hang.
      if (wall) p = p.add(normalWorldGeometry.xz.mul(vec2(0.8 / (w * info.cell), 0.8 / (h * info.cell))));
      const s = this.times[time].sky.sample(p).gba, lamps = time === 'then' && info.lamps ? dot(s.mul(s), this.burning).mul(smoothstep(8, 2, positionWorld.y)).mul(this.below(room)) : float(0);
      return this.sun.mul(this.tint).mul(mix(float(EVEN_SUN), lamps as Node<'float'>, this.dark)).mul(this.tune.sun).mul(smoothstep(16, 9, positionWorld.y)) as Node<'vec3'>;
    }
    if (wall) p = p.add(normalWorldGeometry.xz.mul(vec2(info.off / (w * info.cell), info.off / (h * info.cell))));
    // Half a cell in from the tiles' edges, so that neither height reads the other's.
    const u = clamp(p.x, 0, 1), v = clamp(p.y, 0.5 / h, 1 - 0.5 / h).mul(0.5);
    const up = clamp(positionWorld.y.sub(info.heights[0]).div(info.heights[1] - info.heights[0]), 0, 1);
    const at = (s: Node<'vec4'>) => {
      const mean = this.found ? s.r.mul(s.r).mul(info.max) : float(EVEN_SUN);
      const slope = this.found ? s.gba.sub(0.5).mul(2).mul(mean.mul(2).add(info.faint)) : vec3(0);
      return max(mean.add(slope.x.mul(n.x)).add(slope.y.mul(n.z)).add(slope.z.mul(n.y)), 0);
    };
    const t = texture(this.times[time].sun.texture);
    const e = mix(at(t.sample(vec2(u, v))), at(t.sample(vec2(u, v.add(0.5)))), up);
    // Above the roofs there is nothing to throw it but the roofs themselves: it fades out by 14 m.
    return this.sun.mul(this.tint).mul(e).mul(this.tune.sun).mul(smoothstep(16, 9, positionWorld.y)) as Node<'vec3'>;
  }

  dispose() { this.times.then.dispose(); this.times.now.dispose(); }
}
