// What is grown in rows and beds round the 3D city and inside its walls (Phase 4, step 2): the vines on their stakes, the
// arbours, the vegetables, the stubble and the grass. Half a million vines stand in the fields, far too many to keep: only the
// ones near the walker are, found again from the fields' layout (fields.ts) and the map of the crops (crops.bin, made by
// scripts/data/city3d/land.mjs), and drawn grown (grow.ts), whole and then simplified. Further off a row of vines is a strip
// of leaves, and beyond that the ground alone shows the rows (scenery.ts). Those inside the walls are kept one by one.
import * as THREE from 'three';
import { FAR, stripMaterial } from './strips';
import { ROWED, growRow, type Rowed } from './grow';
import { Few, type Plants, type Spots } from './plants';
import { CROPS, PX, REACH, ROWS, TURN, across, back, cropCode, onWay, type Crop } from './fields';
import { chance, smooth } from './site';
import type { Scans } from './scans';
import { cropsOn, type DateId } from './seasons';
import type { Time, TownLight } from './townlight';

/** How far away each is drawn whole and simplified (m), and how many of it there is room for. */
const REACHES: Record<Rowed, { near: number; mid: number; room: [number, number] }> = {
  vine: { near: 17, mid: 62, room: [1400, 6500] }, pergola: { near: 30, mid: 230, room: [90, 140] },
  cabbage: { near: 15, mid: 56, room: [260, 2600] }, onions: { near: 15, mid: 50, room: [260, 2200] }, salad: { near: 15, mid: 50, room: [260, 2200] }, flowers: { near: 22, mid: 80, room: [180, 300] },
  stubble: { near: 22, mid: 0, room: [240, 0] }, grass: { near: 20, mid: 0, room: [260, 0] },
  wheat: { near: 14, mid: 74, room: [110, 2200] }, sheaf: { near: 26, mid: 190, room: [60, 900] },
};
/** The dates on which there is standing corn; how far apart the sheaves are set up (m). */
const CORN = new Set<DateId>(['january', 'april', 'july']), SHEAVES = 9;
/** How far from the crossroads the rows of vines are made into strips (m), how long one is at most, and the side of the squares they are drawn in. */
const STRIPS_TO = 1500, LONG = 18, TILE = 420;
/** The plants along a row are turned so that their own length lies along it. */
const ALONG = -TURN;
const [VINES, STUBBLE, PASTURE, OLIVES, ORCHARD, WHEAT, FALLOW] = (['vines', 'stubble', 'pasture', 'olives', 'orchard', 'wheat', 'fallow'] as Crop[]).map(cropCode);
const BEDS: [number, Rowed][] = [[cropCode('cabbage'), 'cabbage'], [cropCode('onions'), 'onions'], [cropCode('salad'), 'salad']];
const byte = (turn: number) => Math.round(((turn / (2 * Math.PI)) % 1 + 1) * 256) % 256;

/** The strips of one square of land, or of one time's plots inside the walls. */
interface Strip { x: number; z: number; y0: number; y1: number; half: number; turn: number; /** the arbours: 1 */ kind: number; /** the sky's share of light */ sky: number; town: number }

export class Crops {
  readonly objects: THREE.Mesh[] = [];
  /** The map of the crops, a byte a square, for the ground's own rows and the cards. */
  readonly map: Uint8Array;
  readonly counts: Record<Time, number>;
  private readonly near: Partial<Record<Rowed, Few>>[] = [];
  private readonly mid: Partial<Record<Rowed, Few>>[] = [];
  private readonly spots: Record<Time, Spots>;
  private readonly tiles: { mesh: THREE.Mesh; x: number; z: number; r: number }[] = [];
  private readonly one: Spots = { n: 1, at: new Float32Array(4), traits: new Uint8Array(4), kind: new Uint8Array(1) };

  static async load(file: ArrayBuffer, date: DateId, plants: Plants, town: TownLight, land: (x: number, z: number) => number, scans: Scans, layers: Record<Time, number>): Promise<Crops> {
    // What stands in the fields on this date, a few rows of the map at a time.
    const rows = cropsOn(date, new Uint8Array(file, 32, PX * PX));
    let map = rows.next();
    for (let t = performance.now(); !map.done; map = rows.next()) if (performance.now() - t > 7) { await new Promise((r) => setTimeout(r)); t = performance.now(); }
    const c = new Crops(file, date, map.value, plants, town, land, layers);
    // The strips, a square at a time with a pause between: together they take some 50 ms on a desktop.
    const mat = stripMaterial(plants.u, town, 'then', scans, date) as THREE.Material, runs = c.runs(file);
    for (const time of ['then', 'now'] as const) if (runs[time].length) c.strips(runs[time], time === 'then' ? mat : stripMaterial(plants.u, town, 'now', scans, date) as THREE.Material, layers[time], null);
    for (let z = -STRIPS_TO; z < STRIPS_TO; z += TILE) for (let x = -STRIPS_TO; x < STRIPS_TO; x += TILE) {
      const list = c.rows(x, z);
      if (list.length) { c.strips(list, mat, layers.then, [x + TILE / 2, z + TILE / 2]); await new Promise((r) => setTimeout(r)); }
    }
    return c;
  }

  private constructor(private readonly file: ArrayBuffer, readonly date: DateId, map: Uint8Array, private readonly plants: Plants, private readonly town: TownLight, private readonly land: (x: number, z: number) => number, layers: Record<Time, number>) {
    const head = new Int32Array(file, 0, 6);
    if (head[0] !== 1 || head[1] !== PX || file.byteLength !== 32 + PX * PX + 8 * (head[2] + head[3]) + 12 * (head[4] + head[5])) throw new Error('not the crops’ file');
    this.map = map;
    this.counts = { then: head[2], now: head[3] };
    const view = new DataView(file), from = 32 + PX * PX;
    this.spots = { then: this.read(view, from, head[2], 'then'), now: this.read(view, from + 8 * head[2], head[3], 'now') };
    const here = ROWED.filter((k) => (k !== 'wheat' || CORN.has(date)) && (k !== 'sheaf' || date === 'july'));
    const grown = new Map(here.map((k) => [k, [growRow(k, 'near', date), REACHES[k].mid ? growRow(k, 'mid', date) : null] as const]));
    for (const time of ['then', 'now'] as const) {
      const material = plants.material(time), near: Partial<Record<Rowed, Few>> = {}, mid: Partial<Record<Rowed, Few>> = {};
      here.forEach((k) => {
        // (Today only vines are grown here.)
        if (time === 'now' && k !== 'vine') return;
        const [a, b] = grown.get(k)!, { room } = REACHES[k];
        near[k] = new Few(a, material, room[0]);
        if (b) mid[k] = new Few(b, material, room[1]);
      });
      for (const [k, f] of [...Object.entries(near), ...Object.entries(mid)] as [Rowed, Few][]) {
        f.mesh.layers.set(layers[time]);
        f.mesh.receiveShadow = true;
        f.mesh.castShadow = f === near[k] && k !== 'stubble' && k !== 'grass' && k !== 'onions' && k !== 'salad' && k !== 'wheat';
        f.mesh.frustumCulled = false;
        f.mesh.matrixAutoUpdate = false;
        this.objects.push(f.mesh);
      }
      this.near.push(near); this.mid.push(mid);
    }
  }

  /** What is grown inside the walls, one by one. */
  private read(view: DataView, from: number, n: number, time: Time): Spots {
    const s: Spots = { n, at: new Float32Array(n * 4), traits: new Uint8Array(n * 4), kind: new Uint8Array(n) };
    for (let i = 0; i < n; i++) {
      const o = from + i * 8, x = view.getInt16(o, true) / 40, z = view.getInt16(o + 2, true) / 40;
      s.kind[i] = view.getUint8(o + 5);
      s.at.set([x, view.getUint8(o + 4) * 0.05 - 2, z, view.getUint8(o + 7) / 100], i * 4);
      s.traits.set([Math.round(255 * Math.sqrt(this.town.at(time, x, z) ?? 0.8)), view.getUint8(o + 6), 0, 4 + (time === 'now' ? 0 : 2)], i * 4);
    }
    return s;
  }

  /** What grows at a place of AD 79's fields. */
  at(x: number, z: number): Crop {
    const i = Math.floor(((x + REACH) / (2 * REACH)) * PX), j = Math.floor(((z + REACH) / (2 * REACH)) * PX);
    return i < 0 || j < 0 || i >= PX || j >= PX ? 'none' : CROPS[this.map[j * PX + i]] ?? 'none';
  }
  private code(x: number, z: number) {
    const i = ((x + REACH) * (PX / (2 * REACH))) | 0, j = ((z + REACH) * (PX / (2 * REACH))) | 0;
    return i < 0 || j < 0 || i >= PX || j >= PX ? 0 : this.map[j * PX + i];
  }

  // ---------------------------------------------------------------- near the walker
  /** Which ones are drawn grown, after plants.ts has picked its own (`eye`; `k`: the light tier's shorter reach). */
  pick(time: Time | 'compare', eye: THREE.Vector3, k: number) {
    for (const [i, t] of (['then', 'now'] as const).entries()) {
      if (time !== 'compare' && time !== t) continue;
      const near = this.near[i], mid = this.mid[i], all = [...Object.values(near), ...Object.values(mid)];
      for (const f of all) f.start();
      const s = this.spots[t], far = REACHES.pergola.mid * k;
      if (eye.y < far + 5) for (let n = 0; n < s.n; n++) {
        const dx = s.at[n * 4] - eye.x, dz = s.at[n * 4 + 2] - eye.z;
        if (Math.abs(dx) > far || Math.abs(dz) > far) continue;
        const kind = ROWED[s.kind[n]], r = REACHES[kind], d = Math.hypot(dx, eye.y - s.at[n * 4 + 1], dz);
        if (d < r.near * k) near[kind]!.add(s, n); else if (d < r.mid * k) mid[kind]?.add(s, n);
      }
      if (t === 'then') this.fields(eye, k, near, mid);
      for (const f of all) f.end();
    }
    for (const t of this.tiles) t.mesh.visible = Math.hypot(t.x - eye.x, eye.y, t.z - eye.z) - t.r < FAR * k;
  }

  /** The fields' own, found again from their layout. */
  private fields(eye: THREE.Vector3, k: number, near: Partial<Record<Rowed, Few>>, mid: Partial<Record<Rowed, Few>>) {
    const [cu, cv] = across(eye.x, eye.z), high = eye.y - this.land(eye.x, eye.z);
    const over = (gap: number, step: number, reach: number, each: (x: number, z: number, i: number, j: number, d: number, y: number) => void) => {
      const R = Math.sqrt(Math.max(0, reach * reach - high * high));
      if (!R) return;
      for (let i = Math.floor((cu - R) / gap); i <= (cu + R) / gap; i++) for (let j = Math.floor((cv - R) / step); j <= (cv + R) / step; j++) {
        const u = (i + 0.5) * gap, v = (j + 0.5) * step;
        if ((u - cu) ** 2 + (v - cv) ** 2 > R * R) continue;
        const [x, z] = back(u, v), y = this.code(x, z) ? this.land(x, z) : 0;
        if (y) each(x, z, i, j, Math.hypot(u - cu, v - cv, eye.y - y), y);
      }
    };
    const put = (f: Few, x: number, y: number, z: number, size: number, turn: number) => {
      const { at, traits } = this.one;
      at[0] = x; at[1] = y; at[2] = z; at[3] = size;
      traits[0] = 255; traits[1] = turn; traits[3] = 3;
      f.add(this.one, 0);
    };
    const vine = REACHES.vine;
    over(ROWS.vines.gap, ROWS.vines.step, vine.mid * k, (x, z, i, j, d, y) => {
      if (this.code(x, z) !== VINES) return;
      const c = chance(i, j, 81);
      if (c < 0.03) return; // one that died
      put(d < vine.near * k ? near.vine! : mid.vine!, x + (c - 0.5) * 0.16, y, z, 0.88 + 0.28 * chance(i, j, 82), Math.floor(c * 997) & 255);
    });
    const long = byte(ALONG);
    over(ROWS.beds.gap, ROWS.beds.step, REACHES.cabbage.mid * k, (x, z, i, j, d, y) => {
      const code = this.code(x, z), bed = BEDS.find((b) => b[0] === code);
      if (!bed) return;
      const r = REACHES[bed[1]];
      if (d < r.mid * k) put((d < r.near * k ? near : mid)[bed[1]]!, x, y, z, 0.93 + 0.14 * chance(i, j, 83), chance(i, j, 84) < 0.5 ? long : (long + 128) & 255);
    });
    // Stubble and grass come up out of the ground as one walks towards them, not all at once.
    const strew = (kind: 'stubble' | 'grass', gap: number, is: (code: number) => boolean, high_ = 1) => {
      const reach = REACHES[kind].near * k;
      over(gap, gap, reach, (x, z, i, j, d, y) => { if (is(this.code(x, z))) put(near[kind]!, x, y - 0.01, z, high_ * (0.85 + 0.35 * chance(i, j, 85)) * (0.15 + 0.85 * smooth(reach, reach * 0.62, d)), kind === 'stubble' ? long : Math.floor(chance(i, j, 86) * 256)); });
    };
    strew('stubble', 3, (c) => c === STUBBLE);
    strew('grass', 2.5, (c) => c === PASTURE || c === OLIVES || c === ORCHARD || c === FALLOW);
    const { wheat, sheaf } = REACHES, corn = wheat.mid * k;
    if (near.wheat) over(3, 3, corn, (x, z, i, j, d, y) => {
      if (this.code(x, z) !== WHEAT) return;
      const up = 0.93 + 0.14 * chance(i, j, 87);
      put(d < wheat.near * k ? near.wheat! : mid.wheat!, x, y - 0.01, z, up * (0.1 + 0.9 * smooth(corn, corn * 0.72, d)), (Math.floor(chance(i, j, 88) * 4) * 64 + long) & 255);
    });
    if (near.sheaf) over(SHEAVES, SHEAVES, sheaf.mid * k, (x, z, i, j, d, y) => {
      if (this.code(x, z) !== STUBBLE || chance(i, j, 89) > 0.8) return;
      put(d < sheaf.near * k ? near.sheaf! : mid.sheaf!, x + chance(i, j, 90) - 0.5, y - 0.02, z, 0.9 + 0.2 * chance(i, j, 91), Math.floor(chance(i, j, 92) * 256));
    });
  }

  // ---------------------------------------------------------------- further off
  /** The rows inside the walls, from the file. */
  private runs(file: ArrayBuffer): Record<Time, Strip[]> {
    const view = new DataView(file), head = new Int32Array(file, 0, 6), out: Record<Time, Strip[]> = { then: [], now: [] };
    let o = 32 + PX * PX + 8 * (head[2] + head[3]);
    for (const [time, n] of [['then', head[4]], ['now', head[5]]] as const) for (let i = 0; i < n; i++, o += 12) {
      const [x0, z0, x1, z1] = [0, 2, 4, 6].map((k) => view.getInt16(o + k, true) / 40), y = view.getUint8(o + 8) * 0.05 - 2, L = Math.hypot(x1 - x0, z1 - z0), parts = Math.max(1, Math.round(L / LONG));
      for (let p = 0; p < parts; p++) {
        const t = (p + 0.5) / parts, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        out[time].push({ x, z, y0: y, y1: y, half: L / parts / 2, turn: Math.atan2(x1 - x0, z1 - z0), kind: view.getUint8(o + 9), sky: this.town.at(time, x, z) ?? 0.8, town: 1 });
      }
    }
    return out;
  }

  /** The rows of vines in one square of the country: each as far as it goes, cut into pieces. */
  private rows(x0: number, z0: number): Strip[] {
    const { gap, step } = ROWS.vines, out: Strip[] = [], corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => across(x0 + a * TILE, z0 + b * TILE)), us = corners.map((c) => c[0]), vs = corners.map((c) => c[1]);
    for (let i = Math.floor(Math.min(...us) / gap); i <= Math.max(...us) / gap; i++) {
      let from = NaN;
      const u = (i + 0.5) * gap, j0 = Math.floor(Math.min(...vs) / step), j1 = Math.ceil(Math.max(...vs) / step);
      const end = (to: number) => {
        if (to - from >= 3) {
          const parts = Math.ceil((to - from) / LONG), l = (to - from) / parts;
          for (let p = 0; p < parts; p++) {
            const a = back(u, from + p * l), b = back(u, from + (p + 1) * l);
            out.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, y0: this.land(...a), y1: this.land(...b), half: l / 2, turn: ALONG, kind: 0, sky: 1, town: 0 });
          }
        }
        from = NaN;
      };
      for (let j = j0; j <= j1; j++) {
        const v = (j + 0.5) * step, [x, z] = back(u, v), on = x >= x0 && x < x0 + TILE && z >= z0 && z < z0 + TILE && this.code(x, z) === VINES && !onWay(v);
        if (on && !(from === from)) from = v - step / 2; else if (!on && from === from) end(v - step / 2);
      }
      if (from === from) end((j1 + 1) * step);
    }
    return out;
  }

  private strips(list: Strip[], material: THREE.Material, layer: number, mid: [number, number] | null) {
    const g = new THREE.InstancedBufferGeometry(), at = new Float32Array(list.length * 4), ends = new Float32Array(list.length * 4);
    // A strip's cross-section is a low roof: two sides leaning in and a narrow top; z from one end to the other.
    const X = [-1, -0.45, 0.45, 1], Y = [0, 1, 1, 0], pos: number[] = [], idx: number[] = [];
    for (const z of [-1, 1]) X.forEach((x, i) => pos.push(x, Y[i], z));
    for (let i = 0; i < 3; i++) idx.push(i, i + 4, i + 5, i, i + 5, i + 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    list.forEach((s, i) => { at.set([s.x, s.z, s.half, s.turn], i * 4); ends.set([s.y0, s.y1, s.kind + 2 * s.town, s.sky], i * 4); });
    g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4));
    g.setAttribute('ends', new THREE.InstancedBufferAttribute(ends, 4));
    g.instanceCount = list.length;
    const m = new THREE.Mesh(g, material);
    m.layers.set(layer);
    m.castShadow = m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    if (mid) {
      // (Its own ball, so that a square out of sight is left out.)
      const ys = list.flatMap((s) => [s.y0, s.y1]), lo = Math.min(...ys), hi = Math.max(...ys) + 2, r = Math.hypot(TILE / 2, TILE / 2, (hi - lo) / 2) + LONG / 2;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(mid[0], (lo + hi) / 2, mid[1]), r);
      this.tiles.push({ mesh: m, x: mid[0], z: mid[1], r });
    } else m.frustumCulled = false;
    this.objects.push(m);
  }

  dispose() { for (const m of this.objects) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}
