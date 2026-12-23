// @ts-nocheck
// (three's shader language, TSL, is not fully typed; checked in the browser.)
// How the plants are drawn (Look 4, plants.ts): one material for the grown ones, near and simplified, and one for the
// pictures on cards that stand for them far away. Leaves let some of the Sun's light through from behind.
import * as THREE from 'three';
import { MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, PhysicalLightingModel } from 'three/webgpu';
import {
  Fn, asin, atan, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, cross, distance, float, floor, fract, max, min, mix, mod, normalLocal, normalView, normalize, positionGeometry,
  positionWorld, select, sin, smoothstep, step, texture, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { lightUp, sureMix } from './materials';

/** How much of the light on a leaf's back comes out in front, and its colour: yellower and greener. */
const THROUGH = 0.42, THROUGH_TINT = [1.1, 1.12, 0.55];

/** Leaves shine less than their one common direction would have them: at full strength a crown against the Sun turns white. */
const SHINE = 0.3;

/** three's light, and what shines through the leaves (`leafy`: 1 leaves, 0 bark). */
export class LeafLight extends PhysicalLightingModel {
  constructor(private leafy, private paint) { super(); }
  direct(input, builder) {
    super.direct(input, builder);
    const back = normalView.negate().dot(input.lightDirection).add(0.25).div(1.25).clamp();
    input.reflectedLight.directDiffuse.addAssign(input.lightColor.mul(back).mul(this.paint).mul(vec3(...THROUGH_TINT)).mul(this.leafy.mul(THROUGH / Math.PI)));
  }
}

/** A plant's own numbers, for each of them: where its foot is and its size (`spot`), and (`traits`, 0 to 1) the sky's share of
 * light where it stands, its turn, its kind and how sure we are of it (over 255), 4 more if it is in the town. */
const spot = () => attribute('spot', 'vec4'), traits = () => attribute('traits', 'vec4');
const chance = (s) => fract(sin(s.x.mul(12.9898).add(s.z.mul(78.233))).mul(43758.5453));
const TAU = Math.PI * 2;
/** Leaves' colours as grow.ts keeps them. */
const unpack = (c) => c.mul(c).div(3);

/** A leaf's own light and dark, from the picture; between the leaves of the mass inside a crown it is dark; bark has none. */
const shadeOf = (leafy, cut) => select(leafy.lessThan(0.25), 1, mix(0.3, cut.r.mul(1.28), max(cut.a, smoothstep(0.7, 0.8, leafy))));

function light(m, town, time, share, inTown) {
  // Outside the walls nothing throws light back.
  lightUp(m, share, town.bounced(time, false).mul(inTown));
}
/** The sky's share of light up a plant: at its foot the ground's, over the walls and roofs around all of it. */
const upTo = (share, height) => mix(max(share, 0.05), 1, smoothstep(1, 6.5, height));

/** The grown ones. */
export function plantMaterial(leaves, u, town, time) {
  const m = new MeshPhysicalNodeMaterial({ side: THREE.DoubleSide, roughness: 0.78, specularIntensity: SHINE });
  const s = spot(), t = traits(), a = t.y.mul(TAU), ca = cos(a), sa = sin(a);
  const turn = (v) => vec3(v.x.mul(ca).add(v.z.mul(sa)), v.y, v.z.mul(ca).sub(v.x.mul(sa)));
  const tint = attribute('tint', 'vec4'), leaf = attribute('leaf', 'vec4'), c = varying(chance(s)), leafy = varying(tint.w);
  // A light air moves the leaves, each plant in its own time.
  const sway = sin(u.time.mul(1.3).add(s.x.mul(0.35)).add(s.z.mul(0.2)).add(positionGeometry.y.mul(0.5))).add(sin(u.time.mul(3.1).add(positionGeometry.x.mul(4)).add(s.x)).mul(0.35));
  m.positionNode = turn(positionGeometry).mul(s.w).add(s.xyz).add(vec3(0.05, 0.012, 0.032).mul(sway.mul(leaf.w).mul(u.wind)));
  const cut = texture(leaves, varying(leaf.xy)), far = distance(u.eye, positionWorld);
  // Smaller copies of the picture have paler edges: held up with the distance, or far leaves thin out.
  m.maskNode = leafy.lessThan(0.75).or(cut.a.mul(mix(1, 1.9, smoothstep(6, 110, far))).greaterThan(0.45));
  const base = varying(unpack(tint.rgb)), shade = shadeOf(leafy, cut);
  const tone = mix(vec3(0.84, 0.86, 0.84), vec3(1.16, 1.12, 0.98), c);
  const paint = base.mul(shade).mul(tone).toVar();
  m.colorNode = sureMix(paint, varying(mod(floor(t.w.mul(255).add(0.5)), 4)));
  m.roughnessNode = mix(0.92, 0.7, leafy);
  // The crown's own directions, whichever side of a leaf is seen: it is lit as one round thing.
  m.normalNode = normalize(varying(cameraViewMatrix.transformDirection(turn(normalLocal))));
  const share = upTo(varying(t.x.mul(t.x)), positionWorld.y.sub(varying(s.y))).mul(varying(leaf.z));
  light(m, town, time, share, varying(step(3.5 / 255, t.w)));
  // Looked up a little towards the Sun, or the leaves, thin and at every angle, stripe themselves with their own shadows.
  m.receivedShadowPositionNode = positionWorld.add(u.sun.mul(mix(0.03, 0.3, leafy)));
  m.setupLightingModel = () => new LeafLight(leafy, paint);
  return m;
}

/** What the cards' pictures are taken with: a plant's colours and way open, or its directions, as numbers. The first is
 * four times the colour, since leaves are dark. */
export function studioMaterial(leaves, what: 'colour' | 'way') {
  const m = new MeshBasicNodeMaterial({ side: THREE.DoubleSide, blending: THREE.NoBlending }), tint = attribute('tint', 'vec4'), leaf = attribute('leaf', 'vec4'), leafy = varying(tint.w);
  const cut = texture(leaves, varying(leaf.xy));
  m.maskNode = leafy.lessThan(0.75).or(cut.a.greaterThan(0.35));
  m.colorNode = what === 'colour' ? vec4(varying(unpack(tint.rgb)).mul(shadeOf(leafy, cut)).mul(varying(leaf.z)).mul(4), 1)
    : vec4(normalize(varying(cameraViewMatrix.transformDirection(attribute('way', 'vec3')))).mul(0.5).add(0.5), 1);
  return m;
}

/** The pictures' sheet: how many across and down (a kind's heights in one row, each from two sides), and the heights the
 * plants are seen from (degrees). */
export const SHEET = { sides: 2, heights: [6, 30, 55, 82], margin: 0.94 };

/** Plants are drawn whole up to this share of the distance to which they are drawn grown at all. */
export const WHOLE = 0.3;
/** One smaller than usual turns into a card sooner: its share of the distance is its size times this, up to the whole. */
export const SMALL = 1.1;

/** The cards: each turns to whoever looks, the camera or the Sun, and shows the picture nearest to that view. The ones near
 * enough to be drawn grown are folded away (`u.eye`, `u.mid`: where that was last worked out from, and how far). For the Sun,
 * they also stand for the simplified ones, whose own leaves would be drawn again for each part of the shadows. */
export function cardMaterial(sheet, balls, u, town, time) {
  const m = new MeshPhysicalNodeMaterial({ side: THREE.DoubleSide, roughness: 0.9, specularIntensity: SHINE });
  const s = spot(), t = traits(), kind = floor(t.z.mul(255).add(0.5)), rows = balls.length, cols = SHEET.sides * SHEET.heights.length;
  // Each kind's ball: its middle's height, its radius, how far away it is still drawn grown and drawn at all.
  const ball = balls.reduceRight((rest, b, i) => (rest ? select(kind.lessThan(i + 0.5), vec4(...b), rest) : vec4(...b)), null).toVar();
  const middle = s.xyz.add(vec3(0, ball.x.mul(s.w), 0));
  const flat = cameraProjectionMatrix.element(3).w.greaterThan(0.5); // the Sun's camera has no point it looks from
  const back = vec3(cameraViewMatrix.element(0).z, cameraViewMatrix.element(1).z, cameraViewMatrix.element(2).z);
  const to = normalize(select(flat, back, cameraPosition.sub(middle))).toVar();
  const right = normalize(cross(vec3(0, 1, 0), to).add(vec3(1e-5, 0, 0))).toVar(), up = cross(to, right).toVar();
  const c = chance(s), away = distance(u.eye, s.xyz);
  const drawn = away.greaterThan(ball.z.mul(u.mid).mul(min(1, s.w.mul(SMALL))).mul(select(flat, WHOLE, 1))).and(away.lessThan(ball.w));
  const half = ball.y.mul(s.w).mul(select(drawn, 1, 0));
  m.positionNode = middle.add(right.mul(positionGeometry.x.mul(half))).add(up.mul(positionGeometry.y.mul(half)));
  // Which picture: how high the view is (not all plants changing at once), and which side: the back is the front mirrored.
  const high = asin(clamp(to.y, -1, 1)).mul(180 / Math.PI).add(c.sub(0.5).mul(10)), h = SHEET.heights;
  const step1 = (a, b) => select(high.greaterThan((a + b) / 2), 1, 0);
  const tier = step1(h[0], h[1]).add(step1(h[1], h[2])).add(step1(h[2], h[3]));
  const quarter = mod(floor(atan(to.x, to.z).div(TAU).sub(t.y).mul(4).add(8.5)), 4), side = mod(quarter, 2), flip = select(quarter.greaterThan(1.5), -1, 1);
  const x = positionGeometry.x.mul(flip).mul(SHEET.margin * 0.5).add(0.5), y = positionGeometry.y.mul(-SHEET.margin * 0.5).add(0.5);
  const at = varying(vec2(tier.mul(SHEET.sides).add(side).add(x).div(cols), kind.add(y).div(rows)));
  const p = texture(sheet.colour, at).toVar(), w = texture(sheet.way, at);
  m.maskNode = p.a.greaterThan(0.36);
  const tone = varying(mix(vec3(0.84, 0.86, 0.84), vec3(1.16, 1.12, 0.98), c));
  const paint = p.rgb.div(max(p.a, 0.05)).div(4).mul(tone).toVar();
  m.colorNode = sureMix(paint, varying(mod(floor(t.w.mul(255).add(0.5)), 4)));
  const n = w.rgb.div(max(w.a, 0.05)).mul(2).sub(1), vr = varying(cameraViewMatrix.transformDirection(right).mul(flip)), vu = varying(cameraViewMatrix.transformDirection(up)), vt = varying(cameraViewMatrix.transformDirection(to));
  m.normalNode = normalize(vr.mul(n.x).add(vu.mul(n.y)).add(vt.mul(n.z)));
  const share = upTo(varying(t.x.mul(t.x)), positionWorld.y.sub(varying(s.y)));
  light(m, town, time, share, varying(step(3.5 / 255, t.w)));
  // The card that stands in the Sun's light is not the one that is seen: without this the one shades half the other.
  m.receivedShadowPositionNode = positionWorld.add(u.sun.mul(varying(ball.y.mul(s.w)).mul(1.15)));
  m.setupLightingModel = () => new LeafLight(float(1), paint);
  return m;
}
