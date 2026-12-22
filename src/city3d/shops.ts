// The shops' boards (Phase 3, step 2, docs/pompeii-3d-plan.md). A Pompeian shop had no wall to the street, only an opening as
// wide as the room, closed with upright boards that slid into a groove in its lava threshold; the thresholds are still
// there, and casts of the boards were taken on Via dell'Abbondanza. Each shop's go up one by one at its closing time and
// come down again when it opens (scripts/data/city3d/hours.mjs). One drawing for them all: near by every board and the two
// bars that held them, further off one sheet of boards for each shop.
import * as THREE from 'three';
import { cityNodeMaterial } from './materials';
import type { Shop } from './viewer';
import type { Scans } from './scans';
import type { TownLight } from './townlight';

/** Every board as far as this (m); how wide one is; how long it takes to put them all up (hours). */
const NEAR = 95, BOARD = 0.26, WHILE = 0.075;
/** The openings' share of the sky's light, as its square root (townlight.ts); and how sure we are of them (like other shops). */
const SHARE = 0.62, SURE = 2;

/** How much of a shop's front is boarded up at an hour: 0 (open) to 1. */
export function shut([opens, closes]: [number, number], hour: number) {
  if (hour < opens + WHILE && hour < closes) return Math.max(0, Math.min(1, (opens + WHILE - hour) / WHILE));
  return Math.max(0, Math.min(1, (hour - closes) / WHILE));
}

export class Shutters {
  readonly mesh: THREE.InstancedMesh;
  private readonly shops: (Shop & { hours: [number, number]; h: number; in: number })[];
  private readonly ext: THREE.InstancedBufferAttribute;
  private was = '';
  private at = { x: NaN, z: NaN };
  private readonly m = new THREE.Matrix4();
  private readonly turn = new THREE.Matrix4();
  private readonly size = new THREE.Vector3();

  constructor(shops: Shop[], private readonly floor: number, scans: Scans, town: TownLight, layer: number) {
    this.shops = shops.filter((s): s is Shop & { hours: [number, number]; h: number; in: number } => !!s.hours && !!s.h && !!s.in);
    const room = this.shops.length + 420 * 16, g = new THREE.BoxGeometry(1, 1, 1), uv = g.getAttribute('uv') as THREE.BufferAttribute;
    // The wood's coordinates are metres along the front and up it, in 64ths.
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * BOARD * 64, uv.getY(i) * 2.87 * 64);
    this.ext = new THREE.InstancedBufferAttribute(new Uint8Array(room * 4), 4);
    const light = new Float32Array(room * 4);
    for (let i = 0; i < room; i++) light[i * 4 + 3] = SHARE;
    g.setAttribute('ext', this.ext);
    g.setAttribute('light', new THREE.InstancedBufferAttribute(light, 4));
    this.mesh = new THREE.InstancedMesh(g, cityNodeMaterial('wood', 'then', 'then', scans, town), room);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.layers.set(layer);
    this.mesh.count = 0; this.mesh.visible = false;
  }

  /** The boards that are up at an hour, round where you look. True when any have changed (their shadows too, then). */
  update(hour: number, x: number, z: number): boolean {
    const moved = !(Math.hypot(x - this.at.x, z - this.at.z) < 18);
    // (Which boards are up, in short: nothing to do while that stays the same.)
    const up = this.shops.map((s) => shut(s.hours, hour)), print = up.map((u) => (u <= 0 ? 0 : u >= 1 ? 9 : 1 + Math.floor(u * 7.99))).join('');
    if (!moved && print === this.was) return false;
    const changed = print !== this.was;
    this.was = print; this.at = { x, z };
    let n = 0;
    const put = (s: { at: [number, number]; face: number; in: number }, along: number, deep: number, y: number, w: number, h: number, d: number, seed: number, one: number) => {
      if (n >= this.mesh.instanceMatrix.count) return;
      const nx = Math.cos(s.face), ny = Math.sin(s.face), px = s.at[0] + nx * (s.in + deep) - ny * along, py = s.at[1] + ny * (s.in + deep) + nx * along;
      this.mesh.setMatrixAt(n, this.m.copy(this.turn).scale(this.size.set(w, h, d)).setPosition(px, y + h / 2, -py));
      this.ext.setXYZW(n++, seed, 2, SURE, one);
    };
    this.shops.forEach((s, i) => {
      const u = up[i];
      if (u <= 0) return;
      this.turn.makeRotationY(Math.atan2(Math.cos(s.face), -Math.sin(s.face)));
      const y = this.floor + 0.03, H = s.h - 0.03, seed = (i * 97) % 251;
      if (Math.hypot(s.at[0] - x, -s.at[1] - z) > NEAR) { put(s, (-s.w * (1 - u)) / 2, 0, y, s.w * u, H, 0.04, seed, 90); return; }
      const nb = Math.max(2, Math.round(s.w / BOARD)), bw = s.w / nb, set = Math.ceil(nb * u - 1e-6);
      for (let k = 0; k < set; k++) put(s, -s.w / 2 + bw * (k + 0.5), 0, y, bw - 0.012, H, 0.045, (seed + k * 61) % 251, (seed * 7 + k * 53) % 256);
      if (u >= 1) for (const b of [0.42, H - 0.47]) put(s, 0, -0.04, y + b, s.w - 0.1, 0.12, 0.035, seed, 0);
    });
    this.mesh.count = n; this.mesh.visible = n > 0;
    if (n) {
      for (const a of [this.mesh.instanceMatrix, this.ext]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    }
    return changed;
  }

  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
