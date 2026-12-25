/**
 * The photoreal look's shade (Look 1), on the full tier: the Sun's shadows over the whole view, in four cascades that
 * follow the camera (three's CSMShadowNode), and contact shadows on the sky's light (three's GTAO), where walls meet
 * the ground, in doorways and under eaves, as the look target's renders have them. And the camera's finish that
 * needs the whole picture: the glow round the brightest light, a wide halo round the Sun, and the lens's colour fringe
 * (the grade and the darker corners are in the tone mapping, look.ts, on both tiers).
 *
 * The light tier keeps one shadow map round the point looked at (viewer.ts, placeShadow), no contact shadows and no
 * glow.
 */
import * as THREE from 'three';
import { RenderPipeline, type Node, type WebGPURenderer } from 'three/webgpu';
import { builtinAOContext, convertToTexture, max, min, mrt, normalView, pass, screenUV, toneMappingExposure, uniform, vec3, vec4 } from 'three/tsl';
import { ao } from 'three/examples/jsm/tsl/display/GTAONode.js';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { denoise } from 'three/examples/jsm/tsl/display/DenoiseNode.js';
import { CSMShadowNode } from 'three/examples/jsm/csm/CSMShadowNode.js';
import { CSMFrustum } from 'three/examples/jsm/csm/CSMFrustum.js';
import { Beams } from './beams';
import type { PhotoLight } from './look';

export type Tier = 'full' | 'light';

/** How the tier was chosen: asked for (`pinned`: the address or local storage), measured on this device before
 * (`seen`), or guessed from the device. */
export interface TierPick { tier: Tier; pinned: boolean; seen: boolean }

const SEEN_KEY = 'city3d.tierSeen';
/** How long a device keeps the tier measured on it before trying again (a phone that was hot, a new browser). */
const SEEN_DAYS = 30;

/** Which tier draws the view: `?r3dtier=full|light` or `city3d.tier` in local storage; else the one measured on this
 * device in the last month (TierWatch); else the light one on phones and tablets (a coarse pointer or a small screen),
 * the full one elsewhere, until the frames say otherwise. */
export function tierChoice(): TierPick {
  let v: string | null = null, seen: string | null = null;
  try {
    v = new URLSearchParams(location.search).get('r3dtier') ?? localStorage.getItem('city3d.tier');
    seen = localStorage.getItem(SEEN_KEY);
  } catch { /* storage refused */ }
  if (v === 'full' || v === 'light') return { tier: v, pinned: true, seen: false };
  const [t, at] = (seen ?? '').split(':');
  if ((t === 'full' || t === 'light') && Date.now() - Number(at) < SEEN_DAYS * 864e5) return { tier: t, pinned: false, seen: true };
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return { tier: coarse || Math.min(screen.width, screen.height) < 600 ? 'light' : 'full', pinned: false, seen: false };
}

/**
 * The tier by the frames (Look 1): the times between frames, three seconds at a time, once the view has settled. On
 * the full tier, two slow stretches in a row (the middle of the frames over 40 ms, under 25 frames a second, or the
 * slowest 5% over 50 ms, under 20) and the view drops to the light tier, for good on this device (for a month). On the
 * light tier, two stretches at the screen's rate with room to spare (the slowest 5% within 18 ms and the middle within
 * 17.5) and it tries the full one, which is kept if it holds up and remembered. A tier measured before is only left if
 * it slows.
 * Frames over a quarter of a second (a hidden page, a load, the shaders built after a change) are not counted, nor are
 * the first seconds after the view opens or changes tier.
 */
export class TierWatch {
  private ms: number[] = [];
  private from = 0;
  private quietUntil = 0;
  private slow = 0;
  private quick = 0;
  /** No trying the full tier again: it was too slow here, or a slow light tier was measured before. */
  private noUp: boolean;

  constructor(private tier: Tier, seen: boolean) {
    this.noUp = seen && tier === 'light';
  }

  /** After the view opens or changes tier: nothing counted for this long (ms). */
  quiet(now: number, ms = 3000) {
    this.quietUntil = now + ms;
    this.ms = []; this.from = 0; this.slow = 0; this.quick = 0;
  }

  /** Each frame: the time since the last (ms). Returns the tier to change to, if any. */
  frame(now: number, dt: number): Tier | null {
    if (now < this.quietUntil || dt > 250 || (typeof document !== 'undefined' && document.visibilityState !== 'visible')) return null;
    if (!this.from) this.from = now;
    this.ms.push(dt);
    if (now - this.from < 3000) return null;
    const t = this.ms.sort((a, b) => a - b), p50 = t[Math.floor(t.length * 0.5)], p95 = t[Math.min(t.length - 1, Math.floor(t.length * 0.95))];
    this.ms = []; this.from = 0;
    if (this.tier === 'full') {
      this.slow = p50 > 40 || p95 > 50 ? this.slow + 1 : 0;
      this.quick = this.slow ? 0 : this.quick + 1;
      if (this.slow >= 2) { this.noUp = true; return this.change('light', now); }
      if (this.quick === 2) remember('full');
      return null;
    }
    if (this.noUp) return null;
    this.quick = p95 <= 18 && p50 <= 17.5 ? this.quick + 1 : 0;
    return this.quick >= 2 ? this.change('full', now) : null;
  }

  private change(t: Tier, now: number): Tier {
    this.tier = t;
    if (t === 'light') remember('light');
    this.quiet(now);
    return t;
  }
}

function remember(t: Tier) {
  try { localStorage.setItem(SEEN_KEY, `${t}:${Date.now()}`); } catch { /* storage refused */ }
}

const CASCADES = 4;
/** The cascades after the first hold still while the slice of the view each covers drifts by less than this share of
 * its width (their maps are drawn that much wider, to keep the slice in them), so that walking, or people walking,
 * draws the far ones again only now and then: they are most of the town. The first follows the camera. */
const SLACK = 0.1;
/** Every how many frames the people's shadows are brought up to date in each cascade. In the far two, from some 80 m on, a
 * person is a texel or two: they are left out of those, which then need not be drawn again for them (it is most of the
 * town, and made every eighth frame a long one). */
const PEOPLE_EVERY = [1, 4];
/** The layers people are on (viewer.ts: THEN and NOW, PEOPLE further on). */
const PEOPLE_LAYERS = (1 << 3) | (1 << 4);

const _dir = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Vector3(), _box = new THREE.Box3();
const _orient = new THREE.Matrix4(), _orientInv = new THREE.Matrix4(), _toLight = new THREE.Matrix4();
const _slice = new CSMFrustum();

/**
 * three's cascades, held still. three moves every cascade with the camera each frame, so each must be drawn again
 * whenever the camera moves; and it takes their depth from the Sun's own shadow camera (500 m), which does not reach
 * down to the town from above a far slice of the view (its top is the sky over the town): the far cascades drew
 * nothing. Here each cascade reaches through its whole slice, and those after the first move (and are drawn again) only
 * when their slice has drifted out of the room their wider maps leave, or the Sun has moved.
 */
class SteadyCSM extends CSMShadowNode {
  /** Where each cascade was last put, in the Sun's frame, and the Sun's direction then. */
  private at: (THREE.Vector3 | null)[] = [];
  private readonly sunWas = new THREE.Vector3();
  /** Set to have every cascade put again and drawn (the hour or the reach changed). */
  again = true;

  updateFrustums() {
    super.updateFrustums();
    for (let i = 0; i < this.lights.length; i++) {
      const c = this.lights[i].shadow!.camera as THREE.OrthographicCamera;
      const w = c.right - c.left, k = i > 0 ? 1 + 2 * SLACK : 1;
      c.left *= k; c.right *= k; c.top *= k; c.bottom *= k;
      // From the light, set the margin beyond the slice, through all of the slice (as deep as it is wide at most).
      c.near = 0.5;
      c.far = this.lightMargin + w * k + 1;
      c.updateProjectionMatrix();
    }
    this.again = true;
  }

  updateBefore(): undefined {
    const light = this.light as THREE.DirectionalLight, parent = light.parent!, camera = this.camera!;
    for (const l of this.lights) if (l.parent === null) { parent.add(l.target); parent.add(l); }
    _dir.subVectors(light.target.position, light.position).normalize();
    const all = this.again || !_dir.equals(this.sunWas);
    this.again = false;
    this.sunWas.copy(_dir);
    _orient.lookAt(light.position, light.target.position, _up);
    _orientInv.copy(_orient).invert();
    _toLight.multiplyMatrices(_orientInv, camera.matrixWorld);
    for (let i = 0; i < this.frustums.length; i++) {
      const lw = this.lights[i], shadow = lw.shadow!, c = shadow.camera as THREE.OrthographicCamera;
      const tw = (c.right - c.left) / shadow.mapSize.width, th = (c.top - c.bottom) / shadow.mapSize.height;
      this.frustums[i].toSpace(_toLight, _slice);
      _box.makeEmpty();
      for (let j = 0; j < 4; j++) { _box.expandByPoint(_slice.vertices.near[j]); _box.expandByPoint(_slice.vertices.far[j]); }
      _box.getCenter(_c);
      _c.z = _box.max.z + this.lightMargin;
      _c.x = Math.floor(_c.x / tw) * tw;
      _c.y = Math.floor(_c.y / th) * th;
      if (i > 0) {
        const was = this.at[i], room = (SLACK * (c.right - c.left)) / (1 + 2 * SLACK);
        if (!all && was && Math.abs(_c.x - was.x) <= room && Math.abs(_c.y - was.y) <= room && Math.abs(_c.z - was.z) <= room) continue;
        this.at[i] = _c.clone();
        shadow.needsUpdate = true;
      } else if (all) shadow.needsUpdate = true;
      _c.applyMatrix4(_orient);
      lw.position.copy(_c);
      lw.target.position.copy(_c).add(_dir);
      lw.updateMatrixWorld();
      lw.target.updateMatrixWorld();
    }
    return undefined;
  }
}

/**
 * How far towards the Sun a shadow starts, in the units three wants: 2 cm and half a texel, over the shadow camera's
 * depth. A plain number (it was 0.0004) is a share of that depth, 17 cm to over a metre here, and a strip of ground
 * that wide was lit along the foot of every wall in the shade.
 */
export const depthBias = (c: THREE.OrthographicCamera, texel: number) => -(0.02 + 0.5 * texel) / (c.far - c.near);

export class Shade {
  private readonly csm: SteadyCSM;
  private frame = 0;
  private readonly pipeline: RenderPipeline;
  /** The contact shadows' settings, in metres: how far round a point they look, and how thick a wall is taken to be. */
  readonly ao: ReturnType<typeof ao>;
  /** The glow round anything brighter than white, and the halo round the Sun (look target: Bloom, and Fog Glow when
   * the Sun is in frame), and how far the lens moves red out and blue in at the corners (a share of the frame). */
  readonly glow: ReturnType<typeof bloom>;
  readonly halo: ReturnType<typeof bloom>;
  readonly fringe = uniform(0.0025);
  /** The sunbeams in the streets' air. */
  readonly beams: Beams;
  /** The scene drawn, before the finish (for reading its light back while tuning). */
  readonly main: ReturnType<typeof pass>;
  /** The contact shadows, smoothed: a picture of their own. */
  private readonly smooth: ReturnType<typeof convertToTexture>;
  private readonly seen = new THREE.Matrix4();
  private readonly proj = new THREE.Matrix4();
  /** Where the first cascade ends and the last one, in metres from the eye. */
  private first = 20;
  private far = 1500;

  constructor(renderer: WebGPURenderer, scene: THREE.Scene, private readonly camera: THREE.PerspectiveCamera, private readonly sun: THREE.DirectionalLight, light: PhotoLight) {
    // The cascades: each is a copy of the Sun's shadow, drawn when asked (update), as the single map is.
    this.csm = new SteadyCSM(sun, {
      cascades: CASCADES, maxFar: this.far, mode: 'custom', lightMargin: 400,
      // Spaced evenly in proportion, from the first cascade's end to the last's: each covers a few times the one before.
      customSplitsCallback: (n, _near, far, breaks) => {
        const k = Math.pow(far / this.first, 1 / (n - 1));
        for (let i = 0; i < n - 1; i++) breaks.push((this.first * Math.pow(k, i)) / far);
        breaks.push(1);
      },
    });
    this.csm.fade = true;
    sun.shadow.shadowNode = this.csm;

    // The contact shadows: a first pass for the depth and the normals, the occlusion worked out from them at half the
    // size, and the scene drawn with it on the light from the sky (not the Sun's, which has its own shadows).
    const pre = pass(scene, camera);
    pre.setMRT(mrt({ output: normalView }));
    const depth = pre.getTextureNode('depth'), normal = pre.getTextureNode();
    this.ao = ao(depth, normal, camera);
    this.ao.resolutionScale = 0.5;
    // Only what stands close: the shade of streets, eaves and rooms is in the town's own light (townlight.ts).
    this.ao.radius.value = 0.8;
    this.ao.scale.value = 0.6;
    this.ao.thickness.value = 1.5;
    this.ao.distanceExponent.value = 1.5;
    // GTAO's few samples a pixel leave it grainy: smoothed, keeping to edges in depth and in the normals, into a picture
    // of its own (the smoothing reads the screen's coordinates, which a material's shader doesn't have).
    const smooth = this.smooth = convertToTexture(denoise(this.ao.getTextureNode(), depth, normal, camera));
    const main = pass(scene, camera);
    this.main = main;
    main.contextNode = builtinAOContext(smooth.sample(screenUV).r);

    // The finish. The glows work on the light after the exposure, as the look target's thresholds are set, and spread
    // only what is over the threshold, as Blender's do (three's bloom would spread all of a bright pixel): the glow
    // from what will show as white (1.2), held at 40 so that the Sun's disc glows without flooding the picture; the
    // halo from the Sun's disc alone (25), wide. Both go back in before the exposure, which the tone mapping applies.
    const picture = main.getTextureNode('output');
    this.beams = new Beams(renderer, camera, light, depth);
    const exposure = toneMappingExposure as unknown as Node<'float'>;
    const lit = picture.rgb.mul(exposure);
    const over = (from: number, cap: number) => vec4(max(min(lit, vec3(cap)).sub(from), vec3(0)), 1);
    this.glow = bloom(over(1.2, 40), 0.18, 0.7, 0);
    this.halo = bloom(over(25, 4000), 0.06, 1, 0);
    const d = screenUV.sub(0.5);
    const seen = vec3(picture.sample(screenUV.add(d.mul(this.fringe))).r, picture.sample(screenUV).g, picture.sample(screenUV.sub(d.mul(this.fringe))).b);
    const glows = this.glow.rgb.add(this.halo.rgb).div(exposure);
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputNode = vec4(seen.add(this.beams.light).add(glows), 1);
  }

  /**
   * Each frame, before drawing: the cascades' reach from how far off the camera looks (`dist`, metres), and which are
   * drawn again: all when the Sun moved (`force`); the first when the camera or the people (`people`) moved; the others
   * when they move with the camera (SteadyCSM), and now and then for the people.
   */
  update(dist: number, force: boolean, people: boolean) {
    const first = Math.min(600, Math.max(12, dist * 0.3)), far = Math.min(8000, Math.max(1500, dist * 4));
    const csm = this.csm, n = this.frame++;
    let near = force || people;
    if (Math.abs(first - this.first) > this.first * 0.15 || Math.abs(far - this.far) > this.far * 0.15) {
      this.first = first; this.far = far; csm.maxFar = far;
      if (csm.lights.length) csm.updateFrustums();
    }
    this.camera.updateMatrixWorld();
    if (!this.seen.equals(this.camera.matrixWorld) || !this.proj.equals(this.camera.projectionMatrix)) {
      if (!this.proj.equals(this.camera.projectionMatrix) && csm.lights.length) csm.updateFrustums();
      this.seen.copy(this.camera.matrixWorld); this.proj.copy(this.camera.projectionMatrix);
      near = true;
    }
    if (force) csm.again = true;
    csm.lights.forEach(({ shadow }, i) => {
      if (!shadow) return;
      // Each cascade's offset along the surface, as wide as one and a half of its texels: the far ones' texels are a
      // metre or more, and a fixed offset would leave them speckled.
      const c = shadow.camera as THREE.OrthographicCamera, texel = (c.right - c.left) / shadow.mapSize.width;
      shadow.normalBias = 1.5 * texel;
      shadow.bias = depthBias(c, texel);
      if (i === 0 ? near : people && n % (PEOPLE_EVERY[i] ?? Infinity) === 0) shadow.needsUpdate = true;
    });
  }

  /** Draws the view (`meshes`: the town's, for the air's own shadows). */
  render(meshes: THREE.Mesh[]) {
    this.see(this.camera.layers.mask);
    this.beams.update(meshes);
    this.pipeline.render();
  }

  /** Once drawn: three writes the contact shadows' two programs anew for every new surface that has them on it, to the
   * same words, which was most of the time a new surface took. No more. */
  settle() {
    for (const m of [(this.ao as unknown as { _material?: THREE.Material })._material, (this.smooth as unknown as { _quadMesh?: THREE.Mesh })._quadMesh?.material as THREE.Material | undefined]) {
      if (m && !Object.hasOwn(m, 'needsUpdate')) Object.defineProperty(m, 'needsUpdate', { set: () => { /* nothing new */ }, configurable: true });
    }
  }

  /** Draws the scene's own passes only, for whatever the camera sees, and nothing on the screen (ahead.ts). One draw deep, as
   * they are inside the picture's: three keeps what it makes for each depth apart. */
  draw(renderer: WebGPURenderer) {
    const r = renderer as unknown as { _callDepth: number }, main = this.main as unknown as { updateBefore(frame: { renderer: WebGPURenderer }): void };
    r._callDepth++;
    try { main.updateBefore({ renderer }); } finally { r._callDepth--; }
  }

  /** Every cascade drawn again: they hold the other time's shadows (viewer.ts, shadowsOf). */
  again() { for (const { shadow } of this.csm.lights) if (shadow) shadow.needsUpdate = true; }

  /** The cascades show what the camera does (`seen`, its layers: Compare's two halves have a camera each), the far
   * ones without the people. */
  see(seen: number) {
    this.csm.lights.forEach(({ shadow }, i) => { if (shadow) shadow.camera.layers.mask = i < PEOPLE_EVERY.length ? seen : seen & ~PEOPLE_LAYERS; });
  }

  dispose() {
    this.pipeline.dispose();
    this.beams.dispose();
    this.csm.dispose();
  }
}
