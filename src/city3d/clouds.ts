/**
 * Fair-weather clouds over the Bay (Look 3, docs/pompeii-3d-plan.md), as the look target's
 * (scripts/data/city3d/lookdev/scene.py, clouds): a layer from 2.1 to 3.3 km up, heaped, with flat bases, lit by the
 * Sun and the sky, whose shadows cross the plain and Vesuvius; the sky over the town is kept clear towards the Sun, so
 * the town is in sunlight.
 *
 * The rays through the layer are followed for a picture of the whole sky (and one of the shadows on the ground), not
 * for the screen: a strip at a time, so that a frame does an eighth of the sky. Every round of strips starts its rays a
 * little further on and is mixed into the rounds before, which evens out the few points looked up on each. On the full
 * tier the clouds drift, and the picture is drawn over and over; on the light tier a few times for each hour, and then
 * it stands still.
 *
 * A new hour's picture is there only 8 to 16 frames later, and the eye opens at once: the day's clouds, a thousand times
 * too bright for the night, made the whole view white until then, for seconds where frames are slow. So a round is
 * drawn in the light of one hour, and shown as bright as that light has become since (`since`).
 */
import * as THREE from 'three';
import { Fn, If, Loop, atan, clamp, dot, exp, float, interleavedGradientNoise, length, max, mix, normalize, renderGroup, screenCoordinate, smoothstep, sqrt, texture, texture3D, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { NodeMaterial, QuadMesh, type Node, type WebGPURenderer } from 'three/webgpu';
import { phase, type PhotoLight } from './look';

/** Of the Sun's light, the share a cloud throws towards the eye, about, seen from the side (the sum in `skyMat`); of the sky's
 * light round it, about all. */
const SUNLIT = 0.15;
/** How bright an hour's light makes the clouds, about: red, green and blue. */
export const cloudsIn = (sky: THREE.Vector3, sun: THREE.Vector3, out: THREE.Vector3) => out.copy(sky).addScaledVector(sun, SUNLIT).max(LEAST);
const LEAST = new THREE.Vector3(1e-7, 1e-7, 1e-7);

const BASE = 2100, TOP = 3300, THICK = 0.01;
/** The noise: 64 cells a side, 8 lumps across, three sizes of them; the clouds' own lumps are 850 m, their fields 6 km. */
const N = 64, LUMPS = 8, LUMP = 850, FIELD = 6000, ROUGH = 0.58, SPREAD = 1.5;
/** The picture of the sky is drawn in this many strips; the ground's reaches this far each way (m). */
const STRIPS = 8, REACH = 27000;
/** How many rounds a new hour takes to settle, and how much a round counts once the clouds only drift. */
const ROUNDS = 7, NEWEST = 0.14;
/** The wind, metres a second (from the north-west, as on a fine autumn day). */
const WIND = new THREE.Vector2(5, 3.5);

/** Three sizes of smooth noise that repeats, as Blender's fractal noise: around 0.5. */
function noise() {
  const out = new Uint8Array(N * N * N);
  // Slopes at a lattice's corners, the same on every run.
  let seed = 7;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const sum = new Float32Array(N * N * N);
  let amp = 1, all = 0;
  for (const cells of [LUMPS, LUMPS * 2, LUMPS * 4]) {
    const g = new Float32Array(cells ** 3 * 3);
    for (let i = 0; i < g.length; i += 3) {
      const y = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - y * y) * 1.4;
      g[i] = r * Math.cos(a); g[i + 1] = y * 1.4; g[i + 2] = r * Math.sin(a);
    }
    const k = cells / N, at = (x: number, y: number, z: number) => ((z % cells) * cells + (y % cells)) * cells * 3 + (x % cells) * 3;
    for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
      const fx = (x + 0.5) * k, fy = (y + 0.5) * k, fz = (z + 0.5) * k, ix = fx | 0, iy = fy | 0, iz = fz | 0, u = fx - ix, v = fy - iy, w = fz - iz;
      const s = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), su = s(u), sv = s(v), sw = s(w);
      let val = 0;
      for (let c = 0; c < 8; c++) {
        const cx = c & 1, cy = (c >> 1) & 1, cz = c >> 2, q = at(ix + cx, iy + cy, iz + cz);
        val += (g[q] * (u - cx) + g[q + 1] * (v - cy) + g[q + 2] * (w - cz)) * (cx ? su : 1 - su) * (cy ? sv : 1 - sv) * (cz ? sw : 1 - sw);
      }
      sum[o] += val * amp;
    }
    all += amp;
    amp *= ROUGH;
  }
  for (let i = 0; i < sum.length; i++) out[i] = Math.max(0, Math.min(255, Math.round(255 * (0.5 + (0.5 * SPREAD * sum[i]) / all))));
  const t = new THREE.Data3DTexture(out, N, N, N);
  t.format = THREE.RedFormat;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

export class Clouds {
  /** How much of the sky they cover (the look target's 0.5 over the streets, 0.47 from the air). */
  readonly cover = uniform(0.5);
  /** How bright, against what the light on them says. */
  readonly gain = uniform(1);
  /** The light the round under way is drawn in: where the Sun is, its light, and the sky's. */
  private readonly sun = uniform(new THREE.Vector3(0, 1, 0));
  private readonly sunlight = uniform(new THREE.Vector3());
  private readonly skylight = uniform(new THREE.Vector3());
  /** How bright that light makes them, for the picture shown and the one being drawn; and the hour's light against the first. */
  private lit: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 1, 1)];
  private readonly since = uniform(new THREE.Vector3(1, 1, 1)).setGroup(renderGroup);
  private readonly drift = uniform(new THREE.Vector2());
  /** The hour's Sun, for the shadows on the ground: how far the light runs sideways as it falls a metre. */
  private readonly slant = uniform(new THREE.Vector2()).setGroup(renderGroup);
  /** What the ground in a cloud's shadow keeps of its light: the sky's. */
  private readonly left = uniform(0.3).setGroup(renderGroup);
  private readonly noise = noise();
  /** The picture shown and the one being drawn, which change places after each round. */
  private skies: [THREE.RenderTarget, THREE.RenderTarget];
  private readonly shown: ReturnType<typeof texture>;
  private readonly before: ReturnType<typeof texture>;
  private readonly round = uniform(0);
  private readonly weight = uniform(1);
  private readonly ground: THREE.RenderTarget;
  private readonly skyQuad: QuadMesh;
  private readonly groundQuad: QuadMesh;
  private strip = 0;
  private due = 0;
  /** Rounds since the hour changed. */
  private rounds = 0;
  /** The hour changed in the middle of a round: the next one starts afresh. */
  private again = false;
  private fresh = true;

  constructor(private readonly renderer: WebGPURenderer, private readonly light: PhotoLight, small: boolean) {
    const opts = { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace } as const;
    const sky = () => {
      const t = new THREE.RenderTarget(small ? 1024 : 2048, small ? 320 : 640, { ...opts, type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping });
      t.scissorTest = true;
      return t;
    };
    this.skies = [sky(), sky()];
    this.shown = texture(this.skies[0].texture);
    this.before = texture(this.skies[0].texture);
    this.ground = new THREE.RenderTarget(512, 512, { ...opts, format: THREE.RedFormat, type: THREE.UnsignedByteType });
    const steps = small ? 22 : 32;
    const { sun } = this;

    // How thick the cloud is at a point (metres east, up, south): 0 to 1, as the look target's rule.
    const read = (p: Node<'vec3'>) => texture3D(this.noise, p, 0).r.sub(0.5).div(SPREAD);
    const density = (p: Node<'vec3'>, fine: boolean, sun: Node<'vec3'>) => {
      const q = p.sub(vec3(this.drift.x, 0, this.drift.y)).mul(vec3(1, 1.6, 1));
      const h = p.y.sub(BASE).div(TOP - BASE);
      const field = read(q.div(FIELD * LUMPS).add(0.37));
      let shape = read(q.div(LUMP * LUMPS));
      const next = ROUGH ** 3;
      if (fine) shape = shape.add(read(q.div(LUMP)).mul(next)).div(1 + next);
      const v = shape.mul(0.65).add(field.mul(0.35)).add(0.5);
      // Tops narrower than the bases; flat below.
      const least = float(1).sub(this.cover.mul(0.94)).add(h.mul(0.2));
      const d = clamp(v.sub(least).mul(22), 0, 1).mul(clamp(h.mul(25), 0, 1)).mul(clamp(float(1).sub(h).mul(12), 0, 1));
      // The clear sky round the line from the town to the Sun.
      const off = length(p.xz.sub(sun.xz.div(max(sun.y, 0.05)).mul(p.y)));
      return d.mul(clamp(off.sub(1400).div(1800), 0, 1));
    };

    const skyMat = new NodeMaterial();
    skyMat.depthTest = skyMat.depthWrite = false;
    skyMat.fragmentNode = Fn(() => {
      // Which way this pixel of the picture looks: round the horizon across, up it from the bottom (finer low down).
      const a = uv().x.mul(Math.PI * 2), y = max(uv().y.mul(uv().y), 0.004), c = sqrt(max(float(1).sub(y.mul(y)), 0));
      const dir = vec3(a.cos().mul(c), y, a.sin().mul(c)).toVar();
      const t0 = float(BASE).div(y), step = float(TOP - BASE).div(y).div(steps).toVar();
      const jitter = interleavedGradientNoise(screenCoordinate.xy).add(this.round.mul(0.618034)).fract();
      const through = float(1).toVar(), glow = vec3(0).toVar();
      const cos = dot(dir, sun);
      const { skylight: sky, sunlight } = this;
      Loop(steps, ({ i }) => {
        If(through.greaterThan(0.02), () => {
          const p = dir.mul(t0.add(float(i).add(jitter).mul(step))).toVar();
          const d = density(p, true, sun).toVar();
          If(d.greaterThan(0.004), () => {
            // The cloud between here and the Sun.
            const tau = float(0).toVar();
            for (const [at, len] of [[40, 80], [150, 140], [360, 280], [750, 500]]) tau.addAssign(density(p.add(sun.mul(at)), false, sun).mul(THICK * len));
            // Light scattered many times comes through as if the cloud were thinner, and from more ways (three terms).
            const e = exp(tau.negate()).mul(phase(0.55, cos)).add(exp(tau.mul(-0.4)).mul(phase(0.3, cos)).mul(0.6)).add(exp(tau.mul(-0.12)).mul(1.3 / (4 * Math.PI)));
            const h = p.y.sub(BASE).div(TOP - BASE);
            const source = sunlight.mul(e).add(sky.mul(h.mul(0.9).add(0.55)));
            const keep = exp(d.mul(step).mul(-THICK));
            glow.addAssign(source.mul(float(1).sub(keep)).mul(through));
            through.mulAssign(keep);
          });
        });
      });
      // Seen through the haze below them, more of it the lower they stand.
      const clear = exp(light.haze.mul(-2200).div(y)).mul(smoothstep(0.01, 0.05, y));
      return mix(this.before.sample(uv()) as unknown as Node<'vec4'>, vec4(glow.mul(clear), mix(float(1), through, clear)), this.weight);
    })();
    this.skyQuad = new QuadMesh(skyMat);

    const groundMat = new NodeMaterial();
    groundMat.depthTest = groundMat.depthWrite = false;
    groundMat.fragmentNode = Fn(() => {
      // (The hour's own Sun, as `slant`: this picture is drawn in one go.)
      const sun = light.sunDir, q = uv().sub(0.5).mul(REACH * 2), tau = float(0).toVar(), K = 8, up = (TOP - BASE) / K, s = sun.xz.div(max(sun.y, 0.1));
      Loop(K, ({ i }) => {
        const y = float(i).add(0.5).mul(up).add(BASE);
        tau.addAssign(density(vec3(q.x.add(s.x.mul(y)), y, q.y.add(s.y.mul(y))), false, sun).mul(THICK * up));
      });
      return vec4(exp(tau.mul(-0.5)), 0, 0, 1);
    })();
    this.groundQuad = new QuadMesh(groundMat);
  }

  /** The clouds in a direction from the eye: their light, and how much of the sky behind them shows. */
  seen(dir: Node<'vec3'>): Node<'vec4'> {
    const d = normalize(dir), y = max(d.y, 0);
    const s = this.shown.sample(vec2(atan(d.z, d.x).div(Math.PI * 2).fract(), sqrt(y))) as unknown as Node<'vec4'>;
    return vec4(s.rgb.mul(this.since).mul(this.gain), s.a);
  }

  /** How much of its light the open ground at a point keeps under the clouds. */
  shadow(p: Node<'vec3'>): Node<'float'> {
    const q = p.xz.sub(this.slant.mul(p.y)).div(REACH * 2).add(0.5);
    return mix(this.left, float(1), texture(this.ground.texture).sample(q).r);
  }

  /** A new hour: everything drawn again, over the next frames. */
  hour() {
    const s = this.light.sunDir.value, l = this.light;
    this.slant.value.set(s.x, s.z).divideScalar(Math.max(s.y, 0.1));
    this.left.value = 1 - (l.sun * Math.max(s.y, 0)) / Math.max(l.level, 1e-3);
    this.due = STRIPS * ROUNDS;
    if (this.strip) this.again = true;
    else this.rounds = 0;
  }

  /** Each frame: a strip of the sky, if the clouds drift (`moving`) or an hour has just been set. */
  update(dt: number, moving: boolean) {
    if (moving) this.drift.value.addScaledVector(WIND, dt);
    if (!moving && !this.due) return;
    const r = this.renderer, was = r.getRenderTarget(), clear = r.autoClear, [now, next] = this.skies, w = next.width / STRIPS, l = this.light;
    if (this.strip === 0) {
      this.sun.value.copy(l.sunDir.value); this.sunlight.value.copy(l.sunHaze.value); this.skylight.value.copy(l.hazeColour.value);
      cloudsIn(this.skylight.value, this.sunlight.value, this.lit[1]);
    }
    r.autoClear = false;
    this.weight.value = Math.max(1 / (this.rounds + 1), NEWEST);
    this.before.value = now.texture;
    r.setRenderTarget(next);
    for (let n = this.fresh ? STRIPS : 1; n > 0; n--) {
      next.scissor.set(this.strip * w, 0, w, next.height);
      this.skyQuad.render(r);
      this.strip = (this.strip + 1) % STRIPS;
      if (this.due) this.due--;
    }
    if (this.strip === 0) {
      this.skies = [next, now];
      this.lit.reverse();
      this.shown.value = next.texture;
      this.rounds = this.again ? 0 : this.rounds + 1;
      this.again = false;
      this.round.value = (this.round.value + 1) % 64;
      r.setRenderTarget(this.ground);
      this.groundQuad.render(r);
    }
    this.fresh = false;
    cloudsIn(l.hazeColour.value, l.sunHaze.value, this.since.value).divide(this.lit[0]);
    r.setRenderTarget(was);
    r.autoClear = clear;
  }

  dispose() {
    for (const t of this.skies) t.dispose();
    this.ground.dispose(); this.noise.dispose();
    (this.skyQuad.material as THREE.Material).dispose(); (this.groundQuad.material as THREE.Material).dispose();
  }
}
