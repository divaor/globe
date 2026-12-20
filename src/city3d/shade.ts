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

export type Tier = 'full' | 'light';

/** Which tier draws the view: `?r3dtier=full|light` or `city3d.tier` in local storage, else the light one on phones
 * and tablets (a coarse pointer or a small screen), the full one elsewhere. Until the tiers are settled (Look 1). */
export function tierChoice(): Tier {
  let v: string | null = null;
  try { v = new URLSearchParams(location.search).get('r3dtier') ?? localStorage.getItem('city3d.tier'); } catch { /* storage refused */ }
  if (v === 'full' || v === 'light') return v;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return coarse || Math.min(screen.width, screen.height) < 600 ? 'light' : 'full';
}

const CASCADES = 4;

export class Shade {
  private readonly csm: CSMShadowNode;
  private readonly pipeline: RenderPipeline;
  /** The contact shadows' settings, in metres: how far round a point they look, and how thick a wall is taken to be. */
  readonly ao: ReturnType<typeof ao>;
  /** The glow round anything brighter than white, and the halo round the Sun (look target: Bloom, and Fog Glow when
   * the Sun is in frame), and how far the lens moves red out and blue in at the corners (a share of the frame). */
  readonly glow: ReturnType<typeof bloom>;
  readonly halo: ReturnType<typeof bloom>;
  readonly fringe = uniform(0.0025);
  /** The scene drawn, before the finish (for reading its light back while tuning). */
  readonly main: ReturnType<typeof pass>;
  private readonly seen = new THREE.Matrix4();
  private readonly proj = new THREE.Matrix4();
  /** Where the first cascade ends and the last one, in metres from the eye. */
  private first = 20;
  private far = 1500;

  constructor(renderer: WebGPURenderer, scene: THREE.Scene, private readonly camera: THREE.PerspectiveCamera, private readonly sun: THREE.DirectionalLight) {
    // The cascades: each is a copy of the Sun's shadow, drawn when asked (update), as the single map is.
    this.csm = new CSMShadowNode(sun, {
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
    this.ao.radius.value = 2.5;
    this.ao.scale.value = 1.5;
    this.ao.thickness.value = 1.5;
    this.ao.distanceExponent.value = 1.5;
    // GTAO's few samples a pixel leave it grainy: smoothed, keeping to edges in depth and in the normals, into a picture
    // of its own (the smoothing reads the screen's coordinates, which a material's shader doesn't have).
    const smooth = convertToTexture(denoise(this.ao.getTextureNode(), depth, normal, camera));
    const main = pass(scene, camera);
    this.main = main;
    main.contextNode = builtinAOContext(smooth.sample(screenUV).r);

    // The finish. The glows work on the light after the exposure, as the look target's thresholds are set, and spread
    // only what is over the threshold, as Blender's do (three's bloom would spread all of a bright pixel): the glow
    // from what will show as white (1.2), held at 40 so that the Sun's disc glows without flooding the picture; the
    // halo from the Sun's disc alone (25), wide. Both go back in before the exposure, which the tone mapping applies.
    const picture = main.getTextureNode('output');
    const exposure = toneMappingExposure as unknown as Node<'float'>;
    const lit = picture.rgb.mul(exposure);
    const over = (from: number, cap: number) => vec4(max(min(lit, vec3(cap)).sub(from), vec3(0)), 1);
    this.glow = bloom(over(1.2, 40), 0.18, 0.7, 0);
    this.halo = bloom(over(25, 4000), 0.06, 1, 0);
    const d = screenUV.sub(0.5);
    const seen = vec3(picture.sample(screenUV.add(d.mul(this.fringe))).r, picture.sample(screenUV).g, picture.sample(screenUV.sub(d.mul(this.fringe))).b);
    const glows = this.glow.rgb.add(this.halo.rgb).div(exposure);
    this.pipeline = new RenderPipeline(renderer);
    this.pipeline.outputNode = vec4(seen.add(glows), 1);
  }

  /**
   * Each frame, before drawing: the cascades' reach from how far off the camera looks (`dist`, metres), and the shadows
   * drawn again when the camera, the Sun (`force`) or the people (`moving`) moved.
   */
  update(dist: number, force: boolean, moving: boolean) {
    const first = Math.min(600, Math.max(12, dist * 0.3)), far = Math.min(8000, Math.max(1500, dist * 4));
    let redraw = force || moving;
    if (Math.abs(first - this.first) > this.first * 0.15 || Math.abs(far - this.far) > this.far * 0.15) {
      this.first = first; this.far = far; this.csm.maxFar = far;
      if (this.csm.lights.length) this.csm.updateFrustums();
      redraw = true;
    }
    this.camera.updateMatrixWorld();
    if (!this.seen.equals(this.camera.matrixWorld) || !this.proj.equals(this.camera.projectionMatrix)) {
      if (!this.proj.equals(this.camera.projectionMatrix) && this.csm.lights.length) this.csm.updateFrustums();
      this.seen.copy(this.camera.matrixWorld); this.proj.copy(this.camera.projectionMatrix);
      redraw = true;
    }
    if (!redraw) return;
    // Each cascade's offset along the surface, as wide as one and a half of its texels: the far ones' texels are a metre
    // or more, and a fixed offset would leave them speckled.
    for (const { shadow } of this.csm.lights) {
      if (!shadow) continue;
      const c = shadow.camera as THREE.OrthographicCamera;
      shadow.normalBias = (1.5 * (c.right - c.left)) / shadow.mapSize.width;
      shadow.needsUpdate = true;
    }
    this.sun.shadow.needsUpdate = true;
  }

  render() {
    this.pipeline.render();
  }

  dispose() {
    this.pipeline.dispose();
    this.csm.dispose();
  }
}
