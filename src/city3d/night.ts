// @ts-nocheck
// (three's shader language, TSL, is not fully typed; checked in the browser.)
// The night over the 3D city (Phase 3, step 2, docs/pompeii-3d-plan.md): the stars and planets where they stood that evening
// (sun.ts), the Moon as it was, a thin crescent that set two and a half hours after the Sun, and in AD 79 the oil lamps in
// the bars and by the doors: their flames here, their light on the walls worked out ahead of time (townlight.ts;
// scripts/data/city3d/light.mjs says where they hung). Nothing is loaded or drawn before dusk.
import * as THREE from 'three';
import { MeshBasicNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import { attribute, cameraPosition, clamp, cross, dot, exp, float, length, max, mix, normalize, positionGeometry, sin, smoothstep, sqrt, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { dataUrl } from '../data/store';
import type { Clouds } from './clouds';
import { Lanterns, MOST } from './lanterns';
import type { PhotoLight } from './look';
import { lightUp } from './materials';
import type { SunDay } from './sun';
import type { TownLight } from './townlight';

/** How far off the stars are drawn (m): nearer than the sky's dome, beyond everything else. */
const FAR = 18000;
/** The faintest star drawn; and how many there is room for, with the planets. */
const FAINTEST = 5.2, WANDERERS = 5;

/** A star's colour from its B-V index: blue-white to orange, paler than the numbers say, as the eye has it at night. */
function tint(bv: number) {
  const t = Math.max(-0.3, Math.min(1.8, bv)), warm = (t + 0.3) / 2.1;
  return [0.75 + 0.4 * warm, 0.86 + 0.06 * warm, 1.15 - 0.55 * warm];
}

export class Night {
  readonly objects: THREE.Object3D[] = [];
  private readonly turn = uniform(new THREE.Matrix3());
  private readonly dark = uniform(0);
  private readonly time = uniform(0);
  private readonly exposure = uniform(1);
  private readonly moonAt = uniform(new THREE.Vector3(0, -1, 0));
  private readonly sunAt = uniform(new THREE.Vector3(0, -1, 0));
  private stars: THREE.Mesh | null = null;
  private readonly moon: THREE.Mesh;
  private readonly flames: THREE.Mesh;
  /** Those that people carry (lanterns.ts). */
  readonly lanterns: Lanterns;
  private readonly lamps: [number, number, number, number, number][];
  private asked = false;

  constructor(private readonly light: PhotoLight, private readonly clouds: Clouds, private sun: SunDay, private readonly town: TownLight, private readonly scene: THREE.Scene, layer: number) {
    this.lamps = town.lamps;
    this.moon = this.makeMoon();
    this.flames = this.makeFlames(layer, this.lamps.length);
    this.lanterns = new Lanterns(town, layer, this.makeFlames(layer, MOST));
    const bodies = this.makeLamps(layer);
    this.objects.push(this.moon, this.flames, bodies, ...this.lanterns.objects);
    scene.add(...this.objects);
  }

  /** The night's own light: added to what is there, not hazed (what they send is told as it is seen here). */
  private glow() { return new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); }
  /** A flat patch facing the eye, `d` (a direction) away, `s` across: its corners' places. */
  private patch(d, s) {
    const a = normalize(cross(d, vec3(0, 1, 0.0001))), b = cross(a, d);
    return cameraPosition.add(d.mul(FAR)).add(a.mul(positionGeometry.x.mul(s).mul(FAR))).add(b.mul(positionGeometry.y.mul(s).mul(FAR)));
  }
  /** What of a light gets through the clouds and the thick air low down. */
  private clear(d) { return smoothstep(0.005, 0.32, d.y).mul(this.clouds.seen(d).a); }

  private async makeStars() {
    const r = await fetch(dataUrl('sky/stars.json'));
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const list = ((await r.json()).stars as number[][]).filter((s) => s[3] <= FAINTEST), n = list.length + WANDERERS;
    const g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(2, 2), at = new Float32Array(n * 4), look = new Float32Array(n * 4);
    g.setAttribute('position', plane.getAttribute('position')); g.setIndex(plane.index);
    list.forEach(([, ra, dec, mag, bv], i) => {
      const a = (ra * Math.PI) / 180, d = (dec * Math.PI) / 180;
      at.set([Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d), mag], i * 4);
      look.set([...tint(bv ?? 0.5), (i * 0.618) % 1], i * 4);
    });
    // (The planets' last: placed at each hour.)
    for (let i = list.length; i < n; i++) at.set([0, 0, 1, 99], i * 4);
    g.setAttribute('sAt', new THREE.InstancedBufferAttribute(at, 4));
    g.setAttribute('sLook', new THREE.InstancedBufferAttribute(look, 4));
    g.instanceCount = n;
    const m = this.glow(), s = attribute('sAt', 'vec4'), c = attribute('sLook', 'vec4'), d = this.turn.mul(s.xyz), mag = s.w;
    m.positionNode = this.patch(d, clamp(float(0.0031).sub(mag.mul(0.00028)), 0.0017, 0.0042));
    const seen = varying(c.rgb.mul(exp(mag.mul(-0.57)).mul(3.4))
      // The faint ones come out last; the bright ones low in the sky twinkle.
      .mul(smoothstep(0, 0.22, this.dark.sub(clamp(mag.mul(0.13).add(0.12), 0, 0.78))))
      .mul(sin(this.time.mul(9).add(c.w.mul(40))).mul(clamp(float(0.45).sub(d.y), 0, 0.4)).add(1)));
    const p = varying(positionGeometry.xy);
    m.colorNode = vec4(seen.mul(exp(dot(p, p).mul(-5))).mul(this.clear(varying(d))).div(this.exposure), 1);
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false; mesh.layers.enableAll(); mesh.renderOrder = 2;
    this.scene.add(mesh); this.objects.push(mesh);
    this.stars = mesh;
  }

  private makeMoon() {
    const m = this.glow(), d = normalize(this.moonAt);
    // Its true breadth, half a degree, and a quarter more: the eye takes it for larger than a lens does.
    m.positionNode = this.patch(d, float(0.0058));
    const p = varying(positionGeometry.xy), r2 = dot(p, p), z = sqrt(max(float(1).sub(r2), 0)), a = normalize(cross(d, vec3(0, 1, 0.0001))), b = cross(a, d);
    const n = a.mul(p.x).add(b.mul(p.y)).sub(d.mul(z)), lit = clamp(dot(n, normalize(this.sunAt)).mul(1.6), 0, 1);
    // The dark seas, roughly; and the Earth's own light on its night side.
    const seas = smoothstep(0.2, 0.75, sin(p.x.mul(5.1).add(1)).mul(sin(p.y.mul(4.3).add(0.4))).mul(0.5).add(0.5)).mul(0.3);
    const edge = float(1).sub(smoothstep(0.94, 1, sqrt(r2)));
    m.colorNode = vec4(vec3(1, 0.94, 0.82).mul(lit.mul(float(1).sub(seas)).mul(5).add(0.09)).mul(edge).mul(this.clear(d)).div(this.exposure), 1);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    mesh.frustumCulled = false; mesh.layers.enableAll(); mesh.renderOrder = 2; mesh.visible = false;
    return mesh;
  }

  private makeFlames(layer: number, most: number) {
    const g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(2, 2);
    g.setAttribute('position', plane.getAttribute('position')); g.setIndex(plane.index);
    g.setAttribute('fAt', new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, most) * 4), 4));
    g.instanceCount = 0;
    const m = this.glow(), at = attribute('fAt', 'vec4'), seed = at.w.mul(6.283), t = this.time;
    // A small flame that leans and jumps a little, and its glow in the eye, wider the further off it is.
    const jump = sin(t.mul(11).add(seed)).mul(0.5).add(sin(t.mul(17.3).add(seed.mul(2.7))).mul(0.3)).add(sin(t.mul(4.1).add(seed.mul(5))).mul(0.4));
    const away = at.xyz.sub(cameraPosition), far = length(away), d = away.div(max(far, 0.01)), a = normalize(cross(d, vec3(0, 1, 0))), s = far.mul(0.006).add(0.17);
    m.positionNode = at.xyz.add(a.mul(positionGeometry.x.mul(s))).add(cross(a, d).mul(positionGeometry.y.mul(s))).sub(d.mul(0.1));
    const size = varying(s), p = positionGeometry.xy.mul(size), lean = varying(jump);
    const q = vec2(p.x.sub(p.y.mul(lean).mul(0.12)).div(0.011), p.y.sub(0.022).div(max(float(0.03).add(lean.mul(0.004)), 0.01)));
    const core = exp(dot(q, q).negate()), halo = exp(length(positionGeometry.xy).mul(-5.5)).sub(0.004);
    m.colorNode = vec4(vec3(1, 0.66, 0.28).mul(core.mul(16)).add(vec3(1, 0.5, 0.16).mul(max(halo, 0)).mul(lean.mul(0.08).add(0.55))).div(this.exposure), 1);
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false; mesh.layers.set(layer); mesh.renderOrder = 3; mesh.visible = false;
    return mesh;
  }

  /** The lamps themselves, by day too: a shallow bronze bowl with its spout, on a chain. */
  private makeLamps(layer: number) {
    const bowl = new THREE.LatheGeometry([[0.001, 0], [0.035, 0.002], [0.062, 0.018], [0.066, 0.034], [0.05, 0.043], [0.012, 0.046], [0.001, 0.046]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
    const spout = new THREE.CylinderGeometry(0.012, 0.02, 0.06, 6).rotateZ(-1.2).translate(0.075, 0.034, 0), chain = new THREE.CylinderGeometry(0.0035, 0.0035, 0.5, 4).translate(0, 0.29, 0);
    const parts = [bowl, spout, chain].map((g) => g.toNonIndexed()), total = parts.reduce((s, g) => s + g.getAttribute('position').count, 0);
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) {
      const all = new Float32Array(total * 3);
      let o = 0;
      for (const p of parts) { all.set(p.getAttribute(name).array, o); o += p.getAttribute(name).array.length; }
      g.setAttribute(name, new THREE.BufferAttribute(all, 3));
    }
    const m = new MeshStandardNodeMaterial({ color: 0x5a4226, roughness: 0.45, metalness: 0.7 });
    lightUp(m, this.town.groundSky('then'), this.town.bounced('then', false));
    const mesh = new THREE.InstancedMesh(g, m, Math.max(1, this.lamps.length)), M = new THREE.Matrix4();
    mesh.count = this.lamps.length;
    this.lamps.forEach(([x, z, y], i) => mesh.setMatrixAt(i, M.makeRotationY(i * 2.4).setPosition(x, y - 0.06, z)));
    mesh.frustumCulled = false; mesh.layers.set(layer);
    return mesh;
  }

  /** Another day of the year has other stars at dusk, and its own Moon. */
  day(sun: SunDay) { this.sun = sun; }
  /** A new hour: the sky turned to it, the lamps that burn then lit. `alt`: the Sun's height (degrees); `town`: the same hour as
   * the town's people count it, who light the lamps by the daylight (seasons.ts). */
  hour(hour: number, alt: number, sunDir: THREE.Vector3, town = hour) {
    this.dark.value = Math.max(0, Math.min(1, (-alt - 3) / 9));
    this.sunAt.value.copy(sunDir);
    if (alt < -1 && !this.asked) { this.asked = true; void this.makeStars().then(() => this.hour(hour, alt, sunDir, town)).catch(() => { this.asked = false; }); }
    if (this.stars) this.stars.visible = alt < -3;
    const lit = alt < 0.5;
    if (alt < 4) {
      const sky = this.sun.sky(hour), t = sky.turn;
      this.turn.value.set(t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[8]);
      this.moonAt.value.set(...sky.moon);
      if (this.stars) {
        const at = this.stars.geometry.getAttribute('sAt') as THREE.InstancedBufferAttribute, look = this.stars.geometry.getAttribute('sLook') as THREE.InstancedBufferAttribute;
        sky.planets.forEach((p, k) => {
          const i = at.count - WANDERERS + k, [x, y, z] = p.dir;
          // Turned back, for the shader to turn it with the stars.
          at.setXYZW(i, t[0] * x + t[3] * y + t[6] * z, t[1] * x + t[4] * y + t[7] * z, t[2] * x + t[5] * y + t[8] * z, p.mag);
          look.setXYZW(i, ...(p.warm ? [1.15, 0.72, 0.5] : [1.05, 0.98, 0.86]) as [number, number, number], 0);
        });
        at.needsUpdate = look.needsUpdate = true;
      }
    }
    this.moon.visible = alt < 4 && this.moonAt.value.y > -0.01;
    const g = this.flames.geometry as THREE.InstancedBufferGeometry, f = g.getAttribute('fAt') as THREE.InstancedBufferAttribute;
    let n = 0;
    if (lit) this.lamps.forEach(([x, z, y, from, till], i) => { if (town >= from && town < till) f.setXYZW(n++, x + 0.1 * Math.cos(i * 2.4), y, z - 0.1 * Math.sin(i * 2.4), (i * 0.618) % 1); });
    g.instanceCount = n; this.flames.visible = n > 0;
    f.needsUpdate = true;
  }

  /** How much lamplight there is about a place at an hour (about 1 near one lamp), the lanterns' too. */
  near(x: number, z: number, hour: number) {
    let n = this.lanterns.near(x, z);
    for (const l of this.lamps) if (hour >= l[3] && hour < l[4]) { const d = (l[0] - x) ** 2 + (l[1] - z) ** 2; if (d < 50) n += 4 / (d + 3); }
    return n;
  }

  frame(time: number, exposure: number) { this.time.value = time % 1000; this.exposure.value = Math.max(exposure, 1e-3); this.lanterns.frame(exposure); }

  dispose() { for (const o of this.objects as THREE.Mesh[]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }
}
