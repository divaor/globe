// The painted room of the Villa of the Mysteries: its figures, a picture of their own (scripts/data/city3d/pompeii/frieze.py, which
// says how the picture is laid out), in the red field of the walls that colours.ts paints. The walls' first texture coordinate is
// the place along the picture (scripts/data/city3d/pompeii/build-villas.mjs), 16 m on for each of its three strips.
import * as THREE from 'three';
import { float, floor, mix, modelPosition, positionWorld, step, texture, uniform, uv, vec2 } from 'three/tsl';
import type { Node } from 'three/webgpu';

/** A strip: how long it is, and from where to where up the wall (m). */
const LONG = 8, FOOT = 0.8, HIGH = 1.75;
const none = () => { const t = new THREE.DataTexture(new Uint8Array([120, 25, 16, 255]), 1, 1); t.needsUpdate = true; return t; };
const map = texture(none()), there = uniform(0);

/** The wall's paint with the figures in it, once their picture is there. */
export function painted(plain: Node<'vec3'>): Node<'vec3'> {
  const along = uv().x.div(64), y = positionWorld.y.sub(modelPosition.y).sub(FOOT).div(HIGH), strip = floor(along.div(16)), x = along.sub(strip.mul(16)).div(LONG);
  const at = vec2(x, float(1).sub(strip.add(float(1).sub(y)).div(3))), zone = step(0.004, y).mul(step(y, 0.985)).mul(step(0, x)).mul(step(x, 1));
  return mix(plain, map.sample(at).rgb, zone.mul(there)) as unknown as Node<'vec3'>;
}

/** Fetches the picture; without it the walls stay red. */
export async function loadFrieze(url: string, sharp: number) {
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = sharp;
  const was = map.value;
  map.value = t; there.value = 1;
  was.dispose();
}
