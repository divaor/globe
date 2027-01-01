// The look of the 3D city. Every surface's paint is worked out in the shader from where it is and what it is
// (scripts/data/city3d/mesh.mjs gives each vertex its texture coordinates, a seed, which face of a wall it is, how sure
// we are of it and one more number): Pompeian red and ochre plaster, painted rooms, striped awnings (colours.ts, first
// ported from the GLSL of v0.82.0-v0.87.0). The paint lies on scanned surfaces, worn and weathered (Look 2: surface.ts,
// scans.ts), and three's physically based material does the light, the shadows and the haze (Look 1,
// docs/pompeii-3d-plan.md).
import * as THREE from 'three';
import { IrradianceNode, MeshStandardNodeMaterial } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { abs, attribute, cameraPosition, clamp, dot, float, fract, frontFacing, int, mix, modelPosition, normalWorldGeometry, positionWorld, pow, select, smoothstep, uniform, uv, varying, vec3 } from 'three/tsl';
import { COLOURS } from './colours';
import type { Scans } from './scans';
import { painted } from './frieze';
import { roofNormal, surface } from './surface';
import type { Time, TownLight } from './townlight';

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
  'basalt', 'cloth', 'basket', 'produce',
  // Phase 4, step 3: the painted room of the Villa of the Mysteries; the villas' floors.
  'frieze', 'mosaic',
  // Phase 5, step 2: the front of the water's house by the Vesuvius Gate.
  'brick',
  // Phase 6, step 3 (Ostia): what stands in an open doorway till the room behind it is there, or while it is far off.
  'dark',
  // Phase 7 (Tenochtitlan): the garden plots in the lake with what grows on them, the houses' yards, walls in lime plaster or bare adobe.
  'milpa', 'patio', 'stucco'] as const;

/** How sure we are, as colours for the "How sure are we?" view: survives, excavated and recorded, like other
 * buildings of the time, imagined. */
export const SURE_COLOURS = ['#5b8fd6', '#4caf7a', '#e8c547', '#e5704f'];

/** The "How sure are we?" switch, and its colours as they are written (sRGB). */
const sureNode = uniform(0);
const sureC = SURE_COLOURS.map((c) => vec3(...([1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as [number, number, number])));
/** One of the four alone, the rest in grey (-1: all four). */
const onlyNode = uniform(-1);
export function setSure(on: boolean, only = -1) {
  sureNode.value = on ? 1 : 0;
  onlyNode.value = on ? only : -1;
}

/** How rough the surfaces without a scan are (0 a mirror, 1 chalk); the others' own maps say it (surface.ts). Bronze
 * alone is a metal. */
const ROUGH: Partial<Record<(typeof MATS)[number], number>> = { water: 0.06, bronze: 0.42, basket: 0.9, produce: 0.6 };

/** How sure's colours in place of the surface's own, by how sure we are (0 to 3), its light and dark kept: in linear light. */
function sureColour(colour: Node<'vec3'>, sure: Node<'float'>): Node<'vec3'> {
  const k = int(sure.add(0.5));
  const s = select(k.equal(0), sureC[0], select(k.equal(1), sureC[1], select(k.equal(2), sureC[2], sureC[3]))) as Node<'vec3'>;
  const l = dot(pow(colour, vec3(1 / 2.2)), vec3(0.3, 0.55, 0.15));
  const shown = select(onlyNode.lessThan(-0.5).or(abs(float(k).sub(onlyNode)).lessThan(0.5)), s, vec3(0.6)) as Node<'vec3'>;
  return pow(clamp(shown.mul(l.mul(0.35).add(0.78)), 0, 1), vec3(2.2)) as Node<'vec3'>;
}

/** A surface's colour, or how sure we are of it when that is asked for. */
export const sureMix = (colour: Node<'vec3'>, sure: Node<'float'>) => mix(colour, sureColour(colour, sure), sureNode) as Node<'vec3'>;

/** Small things and thin ones: the Sun's bounced light is read right where they are, since the place a little way in
 * front of them may be the other side of a wall. */
const SMALL = new Set(['amphora', 'basket', 'produce', 'jar', 'counter', 'oven', 'mill', 'bronze', 'cloth', 'wood', 'tree', 'notice', 'column', 'marble', 'stone']);

/** The town's light on a material (townlight.ts): its share of the sky's light, and the Sun's light thrown back on to
 * it by the walls and the ground around. */
export function lightUp(m: MeshStandardNodeMaterial, share: Node<'float'>, bounced: Node<'vec3'>) {
  m.aoNode = share;
  // three darkens all the light that isn't the Sun's own by the sky's share: the bounced light, which has its own
  // measure already, goes in with that taken out. (Kept on the material as a node, so that three sees it is there.)
  const node = bounced.div(share);
  Object.assign(m, { bounceNode: node, setupLightMap: () => new IrradianceNode(node) });
}

/** Which ground is on top where two lie at the same height (a dug-out garden on the bare ground of the ruins round it):
 * without it now one was in front and now the other, and the place flickered as the camera flew over. */
const ON_TOP: Partial<Record<(typeof MATS)[number], number>> = { sidewalk: 1, patio: 2, milpa: 2, garden: 2, sand: 2, slabs: 3, marble: 4, stone: 5, water: 6 };

/** A roof from below, where a house has no ceiling of its own (the crossroads', and under any eaves): boards on rafters
 * half a metre apart, laid down the slope. */
const underRoof = () => {
  const across = positionWorld.z.mul(roofNormal.x).sub(positionWorld.x.mul(roofNormal.z)).div(roofNormal.xz.length().max(0.05));
  const at = fract(across.div(0.5)), rafter = smoothstep(0.1, 0.13, at).mul(smoothstep(0.34, 0.31, at)), board = fract(across.div(0.25)).sub(0.5).abs();
  return mix(vec3(0.1, 0.062, 0.036), vec3(0.2, 0.125, 0.07), rafter).mul(smoothstep(0.5, 0.46, board).mul(0.4).add(0.6)) as unknown as Node<'vec3'>;
};

/** The material for one of the plan's materials in one layer ('then', 'now' or 'both') as it is lit at one time: its
 * paint (colours.ts) on its scanned surface (surface.ts), physically shaded. How sure's colours are drawn matt. outside:
 * beyond the walls, where the maps of the town's light don't reach: all of its light is in its vertices. */
export function cityNodeMaterial(mat: string, layer: string, time: Time, scans: Scans, town: TownLight, outside = false): MeshStandardNodeMaterial {
  const n = Math.max(0, MATS.indexOf(mat as (typeof MATS)[number]));
  const m = new MeshStandardNodeMaterial({ color: 0xffffff, side: mat === 'jar' || mat === 'water' || mat === 'cloth' || mat === 'roof' ? THREE.DoubleSide : THREE.FrontSide });
  // Surfaces cast shadows by their backs only, which leaves a slit of sunlight along the tops of the walls indoors;
  // the tiles above, casting by both, close it.
  if (mat === 'roof') m.shadowSide = THREE.DoubleSide;
  const top = (ON_TOP[mat as (typeof MATS)[number]] ?? 0) * 2 + (layer === 'both' ? 1 : 0);
  if (top) { m.polygonOffset = true; m.polygonOffsetFactor = -0.05 * top; m.polygonOffsetUnits = -3 * top; }
  const f = COLOURS[n][layer === 'now' ? 'now' : 'then'];
  // In linear light: the rules end with their own srgb().
  const plain = f(attribute('ext', 'vec4'), uv().div(64), positionWorld.sub(vec3(0, modelPosition.y, 0)), mat === 'roof' ? roofNormal : normalWorldGeometry.normalize(), cameraPosition) as Node<'vec3'>;
  const paint = mat === 'frieze' ? painted(plain) : plain;
  const s = surface(mat, layer, paint, float(ROUGH[mat as (typeof MATS)[number]] ?? 0.85), scans);
  const colour = (mat === 'roof' ? select(frontFacing, s.colour, underRoof()) : s.colour).toVar() as unknown as Node<'vec3'>;
  m.colorNode = sureMix(colour, attribute<'vec4'>('ext', 'vec4').z);
  m.roughnessNode = mix(s.rough, float(1), sureNode);
  if (s.normal) m.normalNode = s.normal;
  m.metalnessNode = float(mat === 'bronze' ? 1 : 0).mul(float(1).sub(sureNode));
  const sky = town.onMap(mat) && !outside ? town.groundSky(time) : town.vertexSky(varying(attribute<'vec4'>('light', 'vec4').w));
  // The tiles see the sky; the boards under them, only what comes in below.
  lightUp(m, mat === 'roof' ? select(frontFacing, sky, sky.mul(0.12)) as unknown as Node<'float'> : sky, town.bounced(time, !SMALL.has(mat), mat === 'plaster-in'));
  return m;
}
