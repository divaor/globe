// The lanterns people carry after dark in the 3D cities (Phase 6, docs/pompeii-3d-plan.md). The streets had no lights of their own:
// whoever went out at night carried a lamp, or had one carried. Lanterns of bronze were found at Pompeii and Herculaneum: a round
// base and a lid on two uprights, panes of horn between them, an oil lamp inside and a chain to hold it by. Without them whoever
// was followed home from a bar was a black shape in a black street.
//
// Here: the lanterns, in the right hand of whoever walks or stands with it free, else set down beside them; their flames (night.ts
// draws them as it does the lamps'); and which few of them light the street about them (townlight.ts, `lanterns`): those nearest,
// and before all others that of whoever is being followed.
import * as THREE from 'three';
import { MeshBasicNodeMaterial, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { normalView, positionViewDirection, uniform, vec3 } from 'three/tsl';
import type { Folk, Who } from './folk';
import type { Clip } from './gait';
import { lightUp } from './materials';
import type { TownLight } from './townlight';

/** How many there is room for; and how far off one may be to light the street (m). */
export const MOST = 48;
const FAR = 60;
/** With these movements the right hand hangs free to hold one (someone looking about has it at their chin now and then). */
const HANGS = new Set<Clip>(['walk', 'stand']);
/** From the hand down to its base, from there up to the rim the handle turns on and to its flame (m); how far to their side and
 * ahead of them it is set down. */
const DROP = 0.35, RIM = 0.18, FLAME = 0.085, SIDE = 0.36, AHEAD = 0.2;

/** A lamp that stands in a room upstairs, where someone sits by it (country.ts). */
export interface Fixed { here: number; x: number; y: number; z: number }
interface Lit { who: Who | Fixed; x: number; y: number; z: number; /** how near, for who comes first */ d: number }

/** Shapes as one, without their pictures' corners. */
function joined(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g)), g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const all = new Float32Array(parts.reduce((n, p) => n + p.getAttribute(name).count * 3, 0));
    let o = 0;
    for (const p of parts) { all.set(p.getAttribute(name).array as Float32Array, o); o += p.getAttribute(name).count * 3; }
    g.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  return g;
}

export class Lanterns {
  readonly objects: THREE.Mesh[];
  private readonly body: THREE.InstancedMesh; private readonly handle: THREE.InstancedMesh; private readonly horn: THREE.InstancedMesh;
  private readonly bright = uniform(1);
  private readonly list: Lit[] = [];
  /** The lamps indoors that burn just now: their flames are drawn, and they light what is about them, as the lanterns do. */
  readonly fixed: Fixed[] = [];
  /** Those indoors who go about with one: on the stairs and from room to room (country.ts). */
  readonly indoors: Who[] = [];
  /** The small lamp of whoever walks here, for passages and rooms where no other burns (viewer.ts, `ownLamp`): its light alone, its
   * flame isn't shown. `here`: how far it is lit up. */
  readonly own: Fixed = { here: 0, x: 0, y: 0, z: 0 };
  /** Which of them light the street, and how far each is lit up (0 to 1). */
  private readonly slots: { who: Who | Fixed | null; much: number }[];
  /** How far each is set down (0: in the hand, 1: on the ground). */
  private readonly down = new Map<Who, number>();
  /** What it is set down on, there: a kerb may run between it and them. */
  private readonly floor = new Map<Who, { x: number; z: number; y: number }>();
  private readonly m = new THREE.Matrix4(); private readonly k = new THREE.Matrix4(); private readonly a = new THREE.Vector3();

  constructor(private readonly town: TownLight, layer: number, private readonly flames: THREE.Mesh) {
    const disc = (r: number, h: number, y: number) => new THREE.CylinderGeometry(r, r * 1.04, h, 16).translate(0, y, 0);
    const feet = [0, 1, 2].map((i) => new THREE.SphereGeometry(0.011, 6, 5).translate(0.055 * Math.cos(i * 2.094), 0.009, 0.055 * Math.sin(i * 2.094)));
    const posts = [-1, 1].map((s) => new THREE.BoxGeometry(0.012, 0.15, 0.02).translate(s * 0.066, 0.1, 0));
    const lid = new THREE.LatheGeometry(([[0.074, 0], [0.07, 0.014], [0.05, 0.036], [0.022, 0.048], [0.008, 0.05], [0.009, 0.062], [0.001, 0.065]] as const).map(([r, y]) => new THREE.Vector2(r, y + RIM - 0.006)), 16);
    // The handle, from the rim it turns on: two chains up to a bar.
    const chains = [-1, 1].map((s) => new THREE.CylinderGeometry(0.0028, 0.0028, 0.166, 4).rotateZ(s * 0.16).translate(s * 0.057, 0.082, 0));
    const grip = new THREE.CylinderGeometry(0.007, 0.007, 0.1, 7).rotateZ(Math.PI / 2).translate(0, 0.166, 0);
    const bronze = new MeshStandardNodeMaterial({ color: 0x6b4d2b, roughness: 0.42, metalness: 0.7, side: THREE.DoubleSide });
    lightUp(bronze, town.groundSky('then'), town.bounced('then', false));
    // The panes of horn, all alight from within, less so at the edges (told as it is seen here, like the flames).
    const horn = new MeshBasicNodeMaterial({ fog: false }), face = normalView.dot(positionViewDirection).abs();
    horn.colorNode = vec3(1, 0.52, 0.17).mul(face.pow(1.5).mul(0.8).add(0.22)).div(this.bright as unknown as Node<'float'>) as unknown as Node<'vec3'>;
    const thing = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const o = new THREE.InstancedMesh(g, m, MOST);
      o.frustumCulled = false; o.count = 0; o.visible = false;
      o.layers.set(layer);
      return o;
    };
    this.body = thing(joined([disc(0.072, 0.014, 0.022), ...feet, ...posts, disc(0.074, 0.008, RIM - 0.006), lid]), bronze);
    this.handle = thing(joined([...chains, grip]), bronze);
    this.horn = thing(new THREE.CylinderGeometry(0.06, 0.06, 0.143, 16, 1, true).translate(0, 0.1, 0), horn);
    this.objects = [this.body, this.handle, this.horn, flames];
    this.slots = town.lanterns.map(() => ({ who: null, much: 0 }));
  }

  /** How far the eye is opened up. */
  frame(exposure: number) { this.bright.value = Math.max(exposure, 1e-3); }
  /** How much of their light reaches a place, as `Night.near` counts it: not the walker's own. */
  near(x: number, z: number) { return this.town.lanterns.reduce((n, l, i) => this.slots[i].who === this.own ? n : n + (l.value.w * l.open) / ((l.value.x - x) ** 2 + (l.value.z - z) ** 2 + 1), 0); }
  begin() { this.list.length = 0; this.body.count = 0; }

  /** One for somebody out after dark. `first`: whoever is followed, and who goes with them; (x, z): where one looks from; `under`:
   * the ground's height at a place, from so high up. */
  carry(folk: Folk, w: Who, first: boolean, dt: number, x: number, z: number, under: (x: number, z: number, from: number) => number | null) {
    if (this.body.count >= MOST) return;
    const { a, m, k } = this, s = Math.sin(w.yaw), c = Math.cos(w.yaw), to = HANGS.has(w.clip) ? 0 : 1, was = this.down.get(w) ?? to;
    const at = to > was ? Math.min(to, was + dt * 1.4) : Math.max(to, was - dt * 1.4), f = at * at * (3 - 2 * at);
    this.down.set(w, at);
    // (Far off, where nobody sees the hand, about where it is.)
    if (w.lod < 2) { folk.bone(w, 'hand_r', m); a.set(0, -0.09, 0).applyMatrix4(m); } else a.set(w.x - c * 0.27 * w.scale, w.y + 0.72 * w.scale, w.z + s * 0.27 * w.scale);
    a.y = Math.max(a.y - DROP, w.y);
    if (f > 0) {
      const gx = w.x - c * SIDE + s * AHEAD, gz = w.z + s * SIDE + c * AHEAD;
      let g = this.floor.get(w);
      if (!g || Math.hypot(g.x - gx, g.z - gz) > 0.06) {
        const y = w.lod < 2 ? under(gx, gz, w.y + 0.5) : null;
        this.floor.set(w, (g = { x: gx, z: gz, y: y !== null && Math.abs(y - w.y) < 0.4 ? y : w.y }));
      }
      a.x += (gx - a.x) * f; a.z += (gz - a.z) * f; a.y += (g.y - a.y) * f;
    }
    const i = this.body.count++;
    m.makeRotationY(w.yaw + 0.3).setPosition(a);
    this.body.setMatrixAt(i, m); this.horn.setMatrixAt(i, m);
    this.handle.setMatrixAt(i, m.multiply(k.makeRotationX(1.75 * f).setPosition(0, RIM, 0)));
    this.list.push({ who: w, x: a.x, y: a.y + FLAME, z: a.z, d: first ? -100 : Math.hypot(a.x - x, a.z - z) });
  }

  /** `from`: where one looks from; a lamp on another floor is as good as far off. */
  end(dt: number, from: THREE.Vector3) {
    const { list, body, handle, horn, flames, slots, town } = this, n = body.count;
    for (const l of this.fixed) if (list.length < MOST) list.push({ who: l, x: l.x, y: l.y, z: l.z, d: Math.hypot(l.x - from.x, l.z - from.z) + 9 * Math.max(0, Math.abs(l.y - from.y) - 1.6) });
    handle.count = horn.count = n;
    for (const o of [body, handle, horn]) { o.visible = n > 0; if (n) o.instanceMatrix.needsUpdate = true; }
    const g = flames.geometry as THREE.InstancedBufferGeometry, at = g.getAttribute('fAt') as THREE.InstancedBufferAttribute;
    list.forEach((l, i) => at.setXYZW(i, l.x, l.y, l.z, ('look' in l.who ? l.who.look[0] * 7.31 : Math.abs(l.x) * 0.37) % 1));
    g.instanceCount = list.length; flames.visible = list.length > 0;
    if (list.length) at.needsUpdate = true;
    const { own } = this;
    if (own.here > 0) list.push({ who: own, x: own.x, y: own.y, z: own.z, d: -50 });
    // The nearest few light the street; one that does already keeps at it until another is well nearer. Nothing goes on or off at once.
    const mine = new Set(slots.map((q) => q.who)), near = (l: Lit) => l.d - (mine.has(l.who) ? 4 : 0);
    const best = list.filter((l) => l.d < FAR).sort((p, q) => near(p) - near(q)).slice(0, slots.length), want = new Set(best.map((l) => l.who));
    for (const q of slots) {
      if (q.who && !want.has(q.who)) { q.much -= dt * 2.5; if (q.much <= 0 || !list.some((l) => l.who === q.who)) { q.who = null; q.much = 0; } }
      if (!q.who) { const l = best.find((b) => !slots.some((o) => o.who === b.who)); if (l) { q.who = l.who; q.much = 0; } }
      if (q.who && want.has(q.who)) q.much = Math.min(1, q.much + dt * 2.5);
    }
    slots.forEach((q, i) => {
      const l = q.who && list.find((o) => o.who === q.who), v = town.lanterns[i].value;
      if (l) v.set(l.x, l.y, l.z, q.much * l.who.here); else v.w = 0;
    });
    if (this.down.size > 4 * MOST) { this.down.clear(); this.floor.clear(); }
  }
}
