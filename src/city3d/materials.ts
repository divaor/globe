// The look of the 3D city (v0.82.0): painted, not photographed. Every surface's colour is worked out in the shader
// from where it is and what it is (scripts/data/city3d/mesh.mjs gives each vertex its texture coordinates, a seed,
// which face of a wall it is, how sure we are of it and one more number), so the town needs no pictures at all:
// Pompeian red and ochre plaster, painted rooms, tiled roofs, basalt paving with the carts' ruts, the ruins' rough
// stonework. The colour rules are in TSL (colours.ts, first ported from the GLSL of v0.82.0–v0.87.0); three's
// physically based material does the light, the shadows and the haze (Look 1, docs/pompeii-3d-plan.md).
import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { abs, attribute, cameraPosition, float, max, mix, normalWorldGeometry, positionWorld, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import { COLOURS, vnoise as vnoise_, voro as voro_, worn as worn_ } from './colours';

/** The materials of the plan's meshes, numbered for the shader. */
export const MATS = ['plaster-out', 'plaster-in', 'ruin', 'roof', 'paving', 'sidewalk', 'kerb', 'floor', 'garden', 'marble', 'ruinfloor',
  'plinth', 'stone', 'amphora', 'counter', 'oven', 'mill', 'fresco', 'jar', 'water', 'column', 'wood',
  // v0.83.0, the whole town: the fields over the buried parts, trees, the town wall's stone, the arena's sand, the forum's slabs.
  'meadow', 'tree', 'ashlar', 'sand', 'slabs',
  // v0.84.0, the street level: the notices painted on the walls.
  'notice',
  // v0.85.0, the houses to walk into: their statues' bronze.
  'bronze',
  // v0.87.0, the crossroads' paving laid stone by stone; street life: awnings and sacks, baskets, what they held.
  'basalt', 'cloth', 'basket', 'produce'] as const;

/** How sure we are, as colours for the "How sure are we?" view: survives, excavated and recorded, like other
 * buildings of the time, imagined. */
export const SURE_COLOURS = ['#5b8fd6', '#4caf7a', '#e8c547', '#e5704f'];

/** The "How sure are we?" switch, and its colours as they are written (sRGB): the colour rules turn their colours to
 * linear light at the end. */
const sureNode = uniform(0);
const sureC = SURE_COLOURS.map((c) => vec3(...([1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as [number, number, number])));
export function setSure(on: boolean) {
  sureNode.value = on ? 1 : 0;
}

/** How rough each surface is, for the photoreal look's shading (0 a mirror, 1 chalk): worn and polished stone and
 * painted plaster catch the light, lime plaster, tuff and earth don't. Bronze alone is a metal. The surfaces' own
 * maps (Look 2) will vary it within each; the streets' paving has rules of its own (streetRoughness). */
const ROUGH: Partial<Record<(typeof MATS)[number], number>> = {
  'plaster-out': 0.92, 'plaster-in': 0.7, ruin: 0.95, roof: 0.72, sidewalk: 0.9, kerb: 0.75, floor: 0.55,
  garden: 0.97, marble: 0.32, ruinfloor: 0.85, plinth: 0.9, stone: 0.85, amphora: 0.7, counter: 0.5, oven: 0.95,
  mill: 0.85, fresco: 0.55, jar: 0.6, water: 0.06, column: 0.8, wood: 0.8, meadow: 1, tree: 0.95, ashlar: 0.85,
  sand: 1, slabs: 0.6, notice: 0.9, bronze: 0.42, cloth: 0.95, basket: 0.9, produce: 0.6,
};

// The colour rules' patterns (colours.ts has no types).
const worn = worn_ as unknown as (a: Node<'float'>) => Node<'float'>;
const vnoise = vnoise_ as unknown as (p: Node<'vec2'>) => Node<'float'>;
const voro = voro_ as unknown as (p: Node<'vec2'>) => Node<'vec2'>;
const smooth = (lo: number, hi: number, x: Node<'float'>) => smoothstep(lo, hi, x) as Node<'float'>;

/** The streets' stones, as the look target has them (scene.py, m_paving and m_basalt): matt lava, each stone its own,
 * polished where feet and wheels wore it, most in the ruts, rough in the joints. With one middling polish for all of
 * them the Sun's glare whitened the whole street towards it. */
function streetRoughness(mat: 'paving' | 'basalt'): Node<'float'> {
  const xz = positionWorld.xz, a = abs(uv().x.div(64)) as Node<'float'>;
  const rut = float(1).sub(smooth(0.04, 0.09, abs(a.sub(0.72)) as Node<'float'>));
  if (mat === 'paving') {
    const v = voro(xz.mul(1.55));
    const gap = float(1).sub(smooth(0.02, 0.06, v.x));
    return float(0.66).add(v.y.mul(0.16)).sub(worn(a).mul(0.14)).sub(rut.mul(0.3)).add(gap.mul(0.2));
  }
  const seed = attribute<'vec4'>('ext', 'vec4').x.div(255);
  const side = float(1).sub(smooth(0.4, 0.8, normalWorldGeometry.y));
  const dust = smooth(1.3, 2.1, a).mul(smooth(0.35, 0.65, vnoise(xz.mul(1.2))));
  return max(float(0.72).add(seed.mul(0.12)).sub(worn(a).mul(0.12)).sub(rut.mul(0.15)), max(side, dust.mul(0.92))) as Node<'float'>;
}

/** Open to the whole sky: roofs, the fields, the arena's sand, the forum's paving, the trees. */
const OPEN = new Set(['roof', 'meadow', 'sand', 'slabs', 'tree']);

/** How much of the sky lights a point, until the sky's light is worked out for each vertex (Look 3): the town is
 * flat, so its height stands in. A street about as wide as its houses are high sees about half the sky from its
 * paving and all of it at the roofs (7 m); today's ruins are lower and open. Roofs and open ground see it all. */
export const streetSky = { then: uniform(0.85), now: uniform(0.9), indoor: uniform(0.3) };
export function skyShare(layer: string) {
  return layer === 'now' ? mix(streetSky.now, float(1), smoothstep(0, 4, positionWorld.y)) : mix(streetSky.then, float(1), smoothstep(0, 7, positionWorld.y));
}
/** The same for the inner faces of walls and the floors, most of which are under a roof (rooms, shops) and see little
 * of the sky: a third of it low down, half higher up. Courtyards' walls are inner faces too, so they come out a little
 * dark in the shade, until Look 3 works the sky's light out for each vertex. */
const INDOOR = new Set(['plaster-in', 'floor', 'fresco']);
function indoorShare() {
  return mix(streetSky.indoor, streetSky.indoor.mul(1.8), smoothstep(0, 6, positionWorld.y));
}

/** The material for one of the plan's materials in one layer ('then', 'now' or 'both'): the colour rules
 * (colours.ts), physically shaded. How sure's colours are drawn matt. */
export function cityNodeMaterial(mat: string, layer: string): MeshStandardNodeMaterial {
  const n = Math.max(0, MATS.indexOf(mat as (typeof MATS)[number]));
  const m = new MeshStandardNodeMaterial({ color: 0xffffff, side: mat === 'jar' || mat === 'water' || mat === 'cloth' ? THREE.DoubleSide : THREE.FrontSide });
  const f = COLOURS[n][layer === 'now' ? 'now' : 'then'];
  // In linear light: the rules end with their own srgb().
  m.colorNode = f(attribute('ext', 'vec4'), uv().div(64), positionWorld, normalWorldGeometry.normalize(), cameraPosition, sureNode, ...sureC);
  const rough = mat === 'paving' || mat === 'basalt' ? streetRoughness(mat) : float(ROUGH[mat as (typeof MATS)[number]] ?? 0.85);
  m.roughnessNode = mix(rough, float(1), sureNode);
  m.metalnessNode = float(mat === 'bronze' ? 1 : 0).mul(float(1).sub(sureNode));
  if (!OPEN.has(mat)) m.aoNode = layer === 'then' && INDOOR.has(mat) ? indoorShare() : skyShare(layer);
  return m;
}
