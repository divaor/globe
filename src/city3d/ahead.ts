/**
 * Ready ahead: what the other time's picture needs, made while this one is looked at.
 *
 * The first time today's ruins or Compare were shown the picture stood still for up to three seconds: every surface is
 * drawn by a program of its own (a "pipeline"), and the graphics card was handed forty to eighty of them to make in one
 * frame, and waited for. Two things are done about it here:
 *   - programs are made beside the drawing (`aside`): a thing whose program isn't ready yet is left out of the picture for
 *     a few frames instead of holding all of it up;
 *   - once the town is there, the other pictures are gone through a few things at a time, between frames, so that by
 *     the time somebody asks for them their programs are made and their shapes are on the card.
 */
import * as THREE from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { Shade } from './shade';

/** A layer nobody else uses (viewer.ts: THEN, NOW, the people's): only what is being made ready is on it. */
const READY = 10;
/** The most things gone through in a step, and how long one should take (ms): as many of them as that leaves time for are of a
 * kind not met before, whose program has to be written. */
const AT_ONCE = 60, LONG = 10;

/** One picture to make ready: whose time (the layers it shows), and whether drawn in the full tier's passes or plainly. */
export interface Way { layers: number; passes: boolean }

interface Whose { object: { isQuadMesh?: boolean } }
type Made = { createRenderPipeline(whose: Whose, promises: Promise<unknown>[] | null): void };

/** From here on the renderer makes its programs beside the drawing. `then`: called when those under way are all made.
 * Not those that go over the whole picture (the shade of corners, the air's light, the finish): they are few and small, a
 * picture without them is darker, and three makes them anew with every new surface. */
export function aside(renderer: WebGPURenderer, then: () => void) {
  const made = (renderer as unknown as { backend: Made }).backend, make = made.createRenderPipeline;
  let under = 0;
  made.createRenderPipeline = function (whose, promises) {
    if (promises || whose.object.isQuadMesh) { make.call(this, whose, promises); return; }
    const mine: Promise<unknown>[] = [];
    make.call(this, whose, mine);
    for (const p of mine) { under++; void p.finally(() => { if (!--under) then(); }); }
  };
}

type Drawn = THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };

export class Ahead {
  private list: Drawn[] | null = null;
  private at = 0;
  private readonly met = new Set<string>();
  /** The first of each kind that throws a shadow: the shadows' own programs are fewer, and made in one go. */
  private casters: Drawn[] = [];
  private turn = true; // (a frame of the picture first)
  private few = 1;
  /** Where the shadows' own programs are made from, where the frame's own picture follows at once: three draws a light's shadows
   * once a frame for each camera, and the picture is to have its own again. */
  private readonly beside = new THREE.PerspectiveCamera();
  /** No step before then: they are to take a sixth of the time at most, also where each takes long. */
  private rest = 0;

  constructor(private readonly renderer: WebGPURenderer, private readonly scene: THREE.Scene, private readonly camera: THREE.PerspectiveCamera, private readonly ways: Way[]) {}

  get done() { return !this.ways.length; }

  /**
   * A step, every other frame at most. `taken`: the frame's own picture is not to be drawn, the one on the screen stays (the
   * passes' pictures were drawn over); `shadows`: the shadow maps hold something else now.
   */
  step(shade: Shade | null, sun: THREE.DirectionalLight): { taken: boolean; shadows: boolean } {
    const way = this.ways[0];
    const t = performance.now();
    if (!way || t < this.rest || !(this.turn = !this.turn)) return { taken: false, shadows: false };
    shade?.settle();
    this.list ??= this.gather(way.layers);
    const some: Drawn[] = [];
    for (let fresh = 0; this.at < this.list.length && some.length < AT_ONCE; this.at++) {
      const o = this.list[this.at], kind = kindOf(o);
      if (!this.met.has(kind)) {
        if (fresh >= this.few) break;
        fresh++;
        this.met.add(kind);
        if (o.castShadow) this.casters.push(o);
      }
      some.push(o);
    }
    if (some.length) {
      // (The light tier's shadows, if they are due, wait for the frame's own picture: here they would be those of these few
      // things only, and the town lay in full sunlight for a frame or two.)
      const due = !shade && sun.shadow.needsUpdate;
      if (due) sun.shadow.needsUpdate = false;
      this.draw(some, way, shade);
      if (due) sun.shadow.needsUpdate = true;
      const ms = performance.now() - t;
      this.rest = t + ms * 6;
      this.few = Math.max(1, Math.min(16, ms < LONG ? this.few + 1 : ms > LONG * 1.6 ? this.few >> 1 : this.few));
      return { taken: way.passes, shadows: false };
    }
    // The shadows last, then the next picture.
    if (shade) { shade.see(1 << READY); shade.again(); } else sun.shadow.needsUpdate = true;
    this.draw(this.casters, way, shade, way.passes ? this.camera : this.beside.copy(this.camera, false));
    this.ways.shift();
    this.list = null; this.at = 0; this.met.clear(); this.casters = [];
    return { taken: way.passes, shadows: true };
  }

  private gather(layers: number) {
    const l: Drawn[] = [];
    this.scene.traverse((o) => {
      const m = o as Drawn;
      // (Also what isn't shown just now: what the town leaves out from far off, people and things nobody is near to.)
      if (m.material && m.geometry && m.layers.mask & layers) l.push(m);
    });
    return l;
  }

  private draw(list: Drawn[], way: Way, shade: Shade | null, camera = this.camera) {
    const was = list.map((o) => [o.layers.mask, o.frustumCulled, o.visible] as const), mask = camera.layers.mask;
    for (const o of list) { o.layers.enable(READY); o.frustumCulled = false; o.visible = true; }
    camera.layers.set(READY);
    try {
      if (way.passes) shade?.draw(this.renderer);
      else this.renderer.render(this.scene, camera);
    } finally {
      camera.layers.mask = mask;
      list.forEach((o, i) => { [o.layers.mask, o.frustumCulled, o.visible] = was[i]; });
    }
  }
}

/** Things of a kind are drawn by the same program: the same material, on shapes that carry the same. */
function kindOf(o: Drawn) {
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  return `${m.uuid}|${Object.keys(o.geometry.attributes).join()}|${o.isInstancedMesh ?? ''}|${o.isSkinnedMesh ?? ''}|${o.castShadow}`;
}
