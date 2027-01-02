// The crops on Tenochtitlan's garden beds close to (Phase 7, step 2): further off a patch is one ragged block (homes.ts); within some
// sixty metres its rows are grown plants instead, found again from the block: the same ones wherever one stands.
import * as THREE from 'three';
import type { Homes } from './homes';
import { CROPS, LONG, TALL, crop } from './lake-plants';
import { Few, type Plants, type Spots } from './plants';

/** How far off rows are drawn whole and simplified (m), and how many pieces of a crop there is room for. */
const NEAR = 15, MID = 62, ROOM: [number, number] = [420, 3600];
/** How far apart the rows are (m; homes-look.ts paints them on the blocks the same). */
export const ROW = 0.95;
const chance = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

export class Beds {
  readonly objects: THREE.Mesh[] = [];
  private readonly near: Few[]; private readonly mid: Few[];
  private readonly one: Spots = { n: 1, at: new Float32Array(4), traits: new Uint8Array(4), kind: new Uint8Array(1) };
  /** For the tests: how many pieces are drawn. */
  readonly info = { near: 0, mid: 0 };

  static async grow(homes: Homes, plants: Plants, layer: number) {
    const made: [Few, Few][] = [];
    for (let k = 0; k < CROPS.length; k++) { made.push([new Few(crop(k, 'near'), plants.material('then'), ROOM[0]), new Few(crop(k, 'mid'), plants.material('then'), ROOM[1])]); await new Promise((r) => setTimeout(r)); }
    return new Beds(homes, made, layer);
  }
  private constructor(private readonly homes: Homes, made: [Few, Few][], layer: number) {
    this.near = made.map((m) => m[0]); this.mid = made.map((m) => m[1]);
    for (const f of [...this.near, ...this.mid]) {
      f.mesh.layers.set(layer);
      f.mesh.receiveShadow = true; f.mesh.castShadow = this.near.includes(f) && f !== this.near[5];
      f.mesh.frustumCulled = false; f.mesh.matrixAutoUpdate = false;
      this.objects.push(f.mesh);
    }
  }

  /** Which pieces are drawn, after plants.ts has picked its own (`k`: the light tier's shorter reach). */
  pick(eye: THREE.Vector3, k: number) {
    const { homes, one } = this, far = MID * k, near = NEAR * k, { spot, size, look } = homes;
    for (const f of [...this.near, ...this.mid]) f.start();
    this.info.near = this.info.mid = 0;
    homes.u.bedsAt.value.copy(eye);
    homes.u.beds.value = eye.y < far + 2 ? far : 0;
    if (homes.u.beds.value) for (const t of homes.tiles) {
      if (!t.n[2] || Math.hypot(Math.max(0, Math.abs(eye.x - t.x) - 200), Math.max(0, Math.abs(eye.z - t.z) - 200)) > far) continue;
      for (let i = t.from[2], end = i + t.n[2]; i < end; i++) {
        const [x, y, z, a] = spot.subarray(i * 4, i * 4 + 4), [w, h, d] = size.subarray(i * 4, i * 4 + 3);
        if (Math.hypot(x - eye.x, z - eye.z) > far + (w + d) / 2) continue;
        const kind = look[i * 4], lie = look[i * 4 + 2] > 0.5, [long, wide] = lie ? [w, d] : [d, w], c = Math.cos(a), s = Math.sin(a), rows = Math.floor(wide / ROW), n = Math.max(1, Math.floor(long / LONG)), turn = a + (lie ? Math.PI / 2 : 0);
        for (let r = 0; r < rows; r++) {
          const over = (r + 0.5) * ROW - (rows * ROW) / 2;
          for (let e = 0; e < n; e++) {
            const o = (e + 0.5) * (long / n) - long / 2, lx = lie ? o : over, lz = lie ? over : o, px = x + lx * c + lz * s, pz = z + lz * c - lx * s, off = Math.hypot(px - eye.x, y + 1 - eye.y, pz - eye.z);
            if (off > far) continue;
            const q = chance(px, pz);
            if (q > 0.95) continue; // (a gap here and there)
            one.at[0] = px; one.at[1] = y - 0.03; one.at[2] = pz; one.at[3] = (h / TALL[kind]) * (0.88 + 0.24 * ((q * 7) % 1));
            one.traits[0] = 245; one.traits[1] = Math.round((((turn + (q > 0.5 ? Math.PI : 0)) / (2 * Math.PI)) % 1 + 1) * 256) % 256; one.traits[3] = 7;
            if (off < near) { this.near[kind].add(one, 0); this.info.near++; } else { this.mid[kind].add(one, 0); this.info.mid++; }
          }
        }
      }
    }
    for (const f of [...this.near, ...this.mid]) f.end();
  }

  dispose() { for (const m of this.objects) m.geometry.dispose(); }
}
