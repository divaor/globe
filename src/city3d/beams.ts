/**
 * Sunbeams (Look 3, docs/pompeii-3d-plan.md), on the full tier: the dusty air of the streets lit by the Sun where the
 * Sun gets through, so that a street seen towards it glows at its sunny end, light falls in shafts between the houses
 * and through doorways, and the air in the shade stays clear. The same air as the look target's: 420 m across round
 * the eye, up to 16 m (look.ts).
 *
 * For each second pixel each way, a dozen or so points along the line of sight are looked up in a shadow map of the
 * air's own: the town within reach as the Sun sees it, drawn again only when the camera has gone 30 m, the hour has
 * changed or more of the town has come. Each pixel takes its points at its own offset, and what they add up to is
 * smoothed over four by four of them when it is put into the picture, but not across the edge of anything nearer.
 */
import * as THREE from 'three';
import { Fn, Loop, clamp, dot, exp, float, getViewPosition, interleavedGradientNoise, max, min, rtt, screenCoordinate, screenSize, screenUV, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { MeshBasicNodeMaterial, type Node, type TextureNode, type WebGPURenderer } from 'three/webgpu';
import { AIR_G, AIR_HALF, AIR_TOP, SCATTER_TINT, dusty, phase, type PhotoLight } from './look';

/** How far the camera may go before the map is drawn again, its size, and how many points are looked up on a line. */
const SLACK = 30, SIZE = 2048, STEPS = 14;
const REACH = AIR_HALF + SLACK;

const _d = new THREE.Vector3(), _m = new THREE.Matrix4();

export class Beams {
  /** What the air adds to each pixel, in the picture's own light. */
  readonly light: Node<'vec3'>;
  /** How strong, against the look target's (1). */
  readonly gain = uniform(1);
  private readonly target = new THREE.RenderTarget(SIZE, SIZE, { format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private readonly scene = new THREE.Scene();
  private readonly eye = new THREE.OrthographicCamera(-REACH, REACH, REACH, -REACH, 1, 1000);
  private readonly toMap = uniform(new THREE.Matrix4());
  private readonly projInv: ReturnType<typeof uniform<'mat4', THREE.Matrix4>>;
  private readonly world: ReturnType<typeof uniform<'mat4', THREE.Matrix4>>;
  private readonly at = new THREE.Vector3(NaN, 0, 0);
  private readonly sunWas = new THREE.Vector3();
  private layers = 0;
  private count = 0;
  private readonly ray: ReturnType<typeof rtt>;

  constructor(private readonly renderer: WebGPURenderer, private readonly camera: THREE.PerspectiveCamera, private readonly sun: PhotoLight, depth: TextureNode) {
    const map = new THREE.DepthTexture(SIZE, SIZE, THREE.FloatType);
    map.minFilter = map.magFilter = THREE.NearestFilter;
    this.target.depthTexture = map;
    this.scene.matrixWorldAutoUpdate = false;
    this.scene.overrideMaterial = new MeshBasicNodeMaterial({ color: 0, side: THREE.DoubleSide, blending: THREE.NoBlending });
    this.projInv = uniform(camera.projectionMatrixInverse);
    this.world = uniform(camera.matrixWorld);
    const world = this.world, seen = texture(map);

    // ---- along the line of sight: how much of the Sun's light the dust throws on, and how far off the pixel is
    const march = Fn(() => {
      const eye = world.mul(vec4(0, 0, 0, 1)).xyz.toVar();
      const view = getViewPosition(screenUV, depth.sample(screenUV).r, this.projInv as never);
      const ray = world.mul(vec4(view, 1)).xyz.sub(eye).toVar();
      const len = ray.length().toVar(), inv = vec3(1).div(ray.add(vec3(1e-4)));
      const t0 = vec3(-AIR_HALF, float(-4).sub(eye.y), -AIR_HALF).mul(inv), t1 = vec3(AIR_HALF, float(AIR_TOP).sub(eye.y), AIR_HALF).mul(inv);
      const tn = min(t0, t1), tf = max(t0, t1);
      const from = clamp(max(max(tn.x, tn.y), tn.z), 0, 1).toVar(), way = max(clamp(min(min(tf.x, tf.y), tf.z), 0, 1).sub(from), 0).toVar();
      const jitter = interleavedGradientNoise(screenCoordinate.xy);
      const sum = float(0).toVar(), tau = float(0).toVar();
      Loop(STEPS, ({ i }) => {
        // Closer together near the eye, where a shaft is widest across the picture.
        const s = float(i).add(jitter).div(STEPS), at = from.add(way.mul(s).mul(s));
        const p = eye.add(ray.mul(at));
        const dt = dusty(p.y).mul(sun.air).mul(way).mul(len).mul(s).mul(2 / STEPS);
        const q = this.toMap.mul(vec4(p, 1)).xyz;
        const lit = seen.sample(q.xy).r.greaterThanEqual(q.z.sub(0.0006)).select(1, 0);
        tau.addAssign(dt.mul(0.5));
        sum.addAssign(dt.mul(exp(tau.negate())).mul(lit));
        tau.addAssign(dt.mul(0.5));
      });
      const cos = dot(ray.normalize(), sun.sunDir);
      return vec4(sum.mul(phase(AIR_G, cos)), len, 0, 1);
    })();
    this.ray = rtt(march, null as never, null as never, { resolutionScale: 0.5, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: false } as never);

    // ---- into the picture: four by four of them, those about as far off as this pixel
    this.light = Fn(() => {
      const view = getViewPosition(screenUV, depth.sample(screenUV).r, this.projInv as never), far = min(view.length(), 60000).toVar();
      const px = vec2(2).div(screenSize), sum = float(0).toVar(), w = float(0).toVar();
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const s = this.ray.sample(screenUV.add(px.mul(vec2(i - 1.5, j - 1.5))));
        const k = float(1).div(s.g.sub(far).abs().div(far.mul(0.05).add(0.2)).add(0.05));
        sum.addAssign(s.r.mul(k)); w.addAssign(k);
      }
      return sun.sunHaze.mul(vec3(...SCATTER_TINT)).mul(sum.div(w)).mul(this.gain);
    })() as unknown as Node<'vec3'>;
  }

  /** The meshes that stand in the light: called as more of the town comes. */
  private fill(meshes: THREE.Mesh[]) {
    for (; this.count < meshes.length; this.count++) {
      const m = meshes[this.count];
      if (!m.castShadow) continue;
      const c = new THREE.Mesh(m.geometry, m.material);
      c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false;
      c.matrix.copy(m.matrix); c.matrixWorld.copy(m.matrix);
      c.layers.mask = m.layers.mask;
      this.scene.add(c);
    }
    this.at.x = NaN;
  }

  /** Each frame, before drawing: the air's shadow map, if it is due. */
  update(meshes: THREE.Mesh[]) {
    const c = this.camera, s = this.sun.sunDir.value;
    if (this.sun.air.value <= 0 || s.y <= 0) return;
    if (this.count < meshes.length) this.fill(meshes);
    c.getWorldPosition(_d);
    if (Math.hypot(_d.x - this.at.x, _d.z - this.at.z) < SLACK && this.sunWas.equals(s) && this.layers === c.layers.mask) return;
    this.at.copy(_d); this.sunWas.copy(s); this.layers = c.layers.mask;
    const e = this.eye;
    e.position.set(_d.x, 0, _d.z).addScaledVector(s, 500);
    e.lookAt(_d.x, 0, _d.z);
    e.layers.mask = c.layers.mask;
    e.updateMatrixWorld();
    const r = this.renderer, was = r.getRenderTarget();
    r.setRenderTarget(this.target);
    r.render(this.scene, e);
    r.setRenderTarget(was);
    // From the world to the map: across it from 0 to 1, rows from the top, and the depth as the map holds it.
    const gl = e.coordinateSystem === THREE.WebGLCoordinateSystem;
    this.toMap.value.copy(_m.set(0.5, 0, 0, 0.5, 0, -0.5, 0, 0.5, 0, 0, gl ? 0.5 : 1, gl ? 0.5 : 0, 0, 0, 0, 1)).multiply(e.projectionMatrix).multiply(e.matrixWorldInverse);
  }

  dispose() {
    this.target.dispose();
    this.ray.dispose();
    (this.scene.overrideMaterial as THREE.Material).dispose();
  }
}
