// Walls stop the light of the lanterns people carry and of the lamps upstairs (Phase 6, docs/pompeii-3d-plan.md). These move, or
// burn at hours of their own, so their light isn't worked out ahead of time like that of the lamps by the doors; it went through
// walls and floors, and lit the room next door and the street outside.
//
// Here: for each of the few that light the town at once, what it sees round about, as the six sides of a cube, side by side in one
// small picture: how near the first thing is in every direction. A point is lit if nothing nearer is in its way (townlight.ts,
// `carried`). What is drawn is only the town's own triangles within reach of the light, gathered when it has moved on a bit; the
// part of a light that has moved is drawn again, and stays as it is by a lamp that stands.
import * as THREE from 'three';
import { Discard, Fn, attribute, float, instanceIndex, int, max, select, uniform, varying, vec2, vec3, vec4, abs } from 'three/tsl';
import { NodeMaterial, type Node, type WebGPURenderer } from 'three/webgpu';
import { between, mayBeInTheWay, sorted, wallsNear, warmRays } from './rays';
import { FACE, LANTERN_FAR, SIDES, TILE, type TownLight } from './townlight';

/** How far a light moves before what is round it is gathered anew (m). */
const ON = 1.6;
/** Nearer than this nothing is in its way (m): one set down stands a hand's breadth above the floor, which has to count. */
const NEAR = 0.04;

interface About { mesh: THREE.Mesh; /** clears its part of the picture */ wipe: THREE.Mesh; geometry: THREE.BufferGeometry; at: THREE.Vector3; /** round where it was gathered; NaN: nowhere yet */ from: THREE.Vector3; room: number; n: number; /** where it was when its part of the picture was drawn */ drawn: THREE.Vector3; on: boolean }
type Frame = { object: THREE.Object3D | null };
/** Which light a mesh belongs to: its row in the picture. */
const ROW = ({ object }: Frame) => object!.userData.row as number;

export class LampShade {
  private readonly target: THREE.RenderTarget;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera();
  private readonly about: About[];
  /** For the tests and the readouts: how many triangles are round each, how often the picture was drawn,
   * and the longest it took to gather them (ms). */
  readonly info = { triangles: [] as number[], drawn: 0, gathered: 0, most: 0, ms: 0 };

  constructor(private readonly renderer: WebGPURenderer, private readonly town: TownLight, private readonly meshes: () => THREE.Mesh[]) {
    const n = town.lanterns.length;
    this.target = new THREE.RenderTarget(TILE * SIDES, TILE * n, { format: THREE.RedFormat, type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, colorSpace: THREE.NoColorSpace });
    const material = this.material(n), blank = this.blank(n), sheet = new THREE.PlaneGeometry(2, 2);
    this.about = town.lanterns.map((_, i) => {
      const geometry = new THREE.InstancedBufferGeometry(), at = new THREE.Vector3(), mesh = new THREE.Mesh(geometry, material);
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); geometry.setAttribute('ball', new THREE.BufferAttribute(new Float32Array(12), 4));
      mesh.userData.at = at; mesh.userData.row = i;
      geometry.instanceCount = SIDES;
      mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
      const wipe = new THREE.Mesh(sheet, blank);
      wipe.userData.row = i; wipe.frustumCulled = false; wipe.matrixAutoUpdate = false; wipe.renderOrder = -1;
      this.scene.add(wipe, mesh);
      return { mesh, wipe, geometry, at, from: new THREE.Vector3(NaN, 0, 0), room: 0, n: 0, drawn: new THREE.Vector3(NaN, 0, 0), on: false };
    });
    town.reach.value = this.target.texture;
    // Once with nothing in it, while the town is still loading: its program is made now, not when the first lamp is lit.
    this.draw();
  }

  /** Nothing in the way, over the whole of a light's part of the picture. */
  private blank(rows: number) {
    const m = new NodeMaterial(), row = uniform(0).onObjectUpdate(ROW), p = attribute('position', 'vec3') as Node<'vec3'>;
    m.side = THREE.DoubleSide; m.forceSinglePass = true; m.depthTest = m.depthWrite = false; m.fog = false; m.transparent = true; m.blending = THREE.NoBlending;
    m.vertexNode = vec4(p.x, p.y.div(rows).add(row.add(0.5).mul(2 / rows).oneMinus()), 0.5, 1) as unknown as Node<'vec4'>;
    m.fragmentNode = vec4(0, 0, 0, 1) as unknown as Node<'vec4'>;
    return m;
  }

  /** Each triangle once for each side of the cube, put where that side is in the picture, as one over how far ahead it is: that
   * runs evenly over a flat wall, so a point read between two dots of the picture is as true as they are. */
  private material(rows: number) {
    const m = new NodeMaterial();
    m.side = THREE.DoubleSide; m.forceSinglePass = true; m.depthTest = m.depthWrite = false; m.fog = false;
    // The nearest is what counts: the greatest.
    m.transparent = true; m.blending = THREE.CustomBlending; m.blendEquation = THREE.MaxEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor;
    const light = uniform(new THREE.Vector3()).onObjectUpdate(({ object }: Frame) => object!.userData.at as THREE.Vector3), row = uniform(0).onObjectUpdate(ROW);
    const side = int(instanceIndex), axis = side.div(2), minus = side.mod(2).equal(1);
    const turn = (v: Node<'vec3'>) => {
      const p = select(axis.equal(0), vec3(v.z, v.y, v.x), select(axis.equal(1), vec3(v.x, v.z, v.y), v)) as unknown as Node<'vec3'>;
      return vec3(p.xy, select(minus, p.z.negate(), p.z));
    };
    const seen = varying(turn((attribute('position', 'vec3') as Node<'vec3'>).sub(light)));
    m.vertexNode = Fn(() => {
      const p = turn((attribute('position', 'vec3') as Node<'vec3'>).sub(light)).toVar(), b = attribute('ball', 'vec4') as Node<'vec4'>, c = turn(b.xyz.sub(light)).toVar();
      // (Those that this side doesn't see at all are left out: the ball round the triangle against the side's four edges and its front.)
      const out = max(abs(c.x), abs(c.y)).mul(FACE).sub(c.z).greaterThan(b.w.mul(Math.SQRT2)).or(c.z.lessThan(b.w.negate()));
      const u = float(side).add(0.5).mul(2 / SIDES).sub(1), v = row.add(0.5).mul(2 / rows).oneMinus();
      return select(out, vec4(0, 0, -2, 1), vec4(p.x.mul(FACE / SIDES).add(u.mul(p.z)), p.y.mul(-FACE / rows).add(v.mul(p.z)), p.z.mul(0.5), p.z));
    })() as unknown as Node<'vec4'>;
    m.fragmentNode = Fn(() => {
      const e = abs(vec2(seen.x, seen.y)).div(seen.z);
      Discard(seen.z.lessThan(NEAR).or(max(e.x, e.y).greaterThan(1 / FACE)));
      return vec4(float(1).div(seen.z), 0, 0, 1);
    })() as unknown as Node<'vec4'>;
    return m;
  }

  /** What is round a light, unless some of it isn't sorted yet (a mesh or two is, then). */
  private gather(a: About) {
    const t0 = performance.now();
    const reach = LANTERN_FAR + ON, all = this.meshes().filter((m) => mayBeInTheWay(m, a.at, reach));
    if (!all.every(sorted)) { warmRays(all, a.at.x, a.at.z, reach + 200, 2); return false; }
    let at = a.geometry.getAttribute('position') as THREE.BufferAttribute | undefined, ball = a.geometry.getAttribute('ball') as THREE.BufferAttribute | undefined, n = 0;
    const { list, mid: c, box } = this;
    list.length = 0;
    for (const m of all) wallsNear(m, a.at, reach, (p, q, r) => {
      box.makeEmpty().expandByPoint(p).expandByPoint(q).expandByPoint(r).getCenter(c);
      list.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z, c.x, c.y, c.z, Math.max(c.distanceTo(p), c.distanceTo(q), c.distanceTo(r)));
      n++;
    });
    if (n > a.room || !at || !ball) {
      a.room = Math.ceil(n * 1.4) + 500;
      at = new THREE.BufferAttribute(new Float32Array(a.room * 9), 3); ball = new THREE.BufferAttribute(new Float32Array(a.room * 12), 4);
      // (Not `DynamicDrawUsage`: with that three.js sends them to the graphics card anew at every draw.)
      a.geometry.setAttribute('position', at); a.geometry.setAttribute('ball', ball);
    }
    const P = at.array as Float32Array, B = ball.array as Float32Array;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 9; k++) P[i * 9 + k] = list[i * 13 + k];
      for (let v = 0; v < 3; v++) for (let k = 0; k < 4; k++) B[i * 12 + v * 4 + k] = list[i * 13 + 9 + k];
    }
    at.needsUpdate = ball.needsUpdate = true;
    a.geometry.setDrawRange(0, n * 3);
    a.n = n; a.from.copy(a.at);
    this.info.gathered++; this.info.most = Math.max(this.info.most, performance.now() - t0);
    return true;
  }
  private readonly list: number[] = []; private readonly mid = new THREE.Vector3(); private readonly box = new THREE.Box3();

  /** Forgets what is round the lights: more of the town has come. */
  again() { for (const a of this.about) a.from.x = NaN; }

  /** Whether nothing stands between a light and a place near it. */
  sees(i: number, p: THREE.Vector3) {
    const a = this.about[i], P = a.geometry.getAttribute('position')?.array;
    return !P || !between(P, a.n, a.at, p);
  }

  /** For tests: as if there were no walls. */
  skip = false; private skipped = false;

  /** Before each frame: draws the picture again if a light has moved. `eye`: where one looks from; `rest`: on slower devices, not in
   * two frames running. A light is shown where it was drawn, and not before what is round it is known. */
  update(eye: THREE.Vector3, rest = false) {
    const { town, about } = this, t0 = performance.now();
    const all = this.skip !== this.skipped, hold = rest && this.rested < 1; let draw = false, busy = false;
    if (!hold) this.skipped = this.skip;
    about.forEach((a, i) => {
      const l = town.lanterns[i].value, s = town.shown[i], on = town.lantern.value.x > 0 && l.w > 0;
      a.mesh.visible = a.wipe.visible = false;
      // (Another's light in its place: dark until that one is drawn.)
      s.w = on && Math.hypot(s.x - l.x, s.y - l.y, s.z - l.z) < 1 ? l.w : 0;
      a.on = on;
      if (!on) { a.drawn.x = NaN; return; }
      if (hold) return;
      a.at.set(l.x, l.y, l.z);
      let anew = all || !(a.drawn.distanceTo(a.at) < 0.004);
      // (One a frame: it takes a millisecond or two.)
      if (!(a.from.distanceTo(a.at) <= ON) && !busy) { busy = true; if (this.gather(a)) anew = true; }
      if (!(a.from.distanceTo(a.at) <= ON)) return;
      s.set(l.x, l.y, l.z, l.w);
      if (!anew) return;
      a.drawn.copy(a.at);
      a.wipe.visible = draw = true; a.mesh.visible = a.n > 0 && !this.skip;
    });
    // The eye minds a light behind a wall far less (one of them a frame is looked at).
    const k = (this.turn = (this.turn + 1) % (4 * about.length)) >> 2, seen = about[k];
    if (this.turn % 4 === 0) town.lanterns[k].open = this.skip || !seen.on || !seen.n || seen.at.distanceTo(eye) > LANTERN_FAR || this.sees(k, eye) ? 1 : 0.2;
    this.rested++;
    this.info.triangles = about.map((a) => (a.on ? a.n : 0));
    if (!draw) return;
    this.rested = 0;
    this.draw();
    this.info.drawn++; this.info.ms = performance.now() - t0;
  }
  /** Draws the parts of the lights that show, and leaves the others' as they were. */
  private draw() {
    const r = this.renderer, was = r.getRenderTarget(), auto = r.autoClear;
    r.autoClear = false;
    try {
      r.setRenderTarget(this.target);
      r.render(this.scene, this.camera);
    } finally {
      r.setRenderTarget(was);
      r.autoClear = auto;
    }
  }
  private turn = 0; private rested = 1;

  dispose() {
    this.target.dispose();
    for (const a of this.about) for (const m of [a.mesh, a.wipe]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  }
}
